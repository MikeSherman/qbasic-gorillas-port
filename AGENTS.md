# AGENTS.md

Instructions for AI coding agents working in this repository. Humans: see `CONTRIBUTING.md`.

qbasic-gorillas-port is a TypeScript/React port of IBM QBasic **GORILLA.BAS** (1991), checked pixel by
pixel against the original. The project state and how to resume a cold session are in
[`RESUME.md`](RESUME.md); do not copy that state here. Dated history is in
[`BUILD_LOG.md`](BUILD_LOG.md); the full reference is [`README.md`](README.md).

## Setup

- Node 26 or newer and npm. `npm ci` (or `npm install`), then `npm run check`.
- No other tool is needed to play, run the unit tests or work on `src/`.
- The development host is Windows with **Windows PowerShell 5.1**. The oracle and DOS
  scripts (`tools/oracle`, `tools/dos`, `tools/campaign`) are `.ps1` files.

## npm scripts

`package.json` is the source of truth; `README.md` has the full table. The ones you need:

| script | use |
|---|---|
| `npm run check` | typecheck + lint + vitest. The gate before every merge. |
| `npm test` / `npm run test:watch` | vitest only |
| `npm run test:runner` | Pester tests of `tools/campaign/run-campaign.ps1` (Windows only, about 20 s, not part of `check`; run it after changing the runner) |
| `npm run test:coverage` | vitest with V8 coverage of `src/` into `coverage/`; report only (no threshold), not part of `check`; CI job `coverage` publishes it |
| `npm run test:browser` | Playwright browser tests (`e2e/*.pw.ts`) against `vite preview` of `dist/`. Linux only (CI job `browser`, Pages build); never on the Windows host |
| `npm run test:browser:local` | every browser-test mode, the negative controls and (with `evidence/`, read-only) the oracle mode, in one container of the pinned Playwright image, Node from `.nvmrc`; summary in `e2e-out/local/summary.md`. Needs Docker Desktop; run nothing heavy beside it. Flags: `npm.cmd run test:browser:local -- -Out <folder> -Evidence <folder>` |
| `npm run dev` | Vite dev server, the original-style canvas game (`?target=qb64\|qbasic`) |
| `npm run snapshot -- <seed> [--target t]` | headless opening scene into `evidence/` |
| `npm run compare -- <seed> [--target t]` | pixel diff of an opening frame against the oracle |
| `npm run match-frames -- <move-file> [--target t]` | the port's frames for a scripted match |
| `npm run ui-frames -- <move-file> [--target t]` | the same frames, produced by the page's own `Flow` |
| `npm run compare-match -- <match> [--target t]` | per-frame diff against oracle frames; exit 1 on any difference |

On Windows PowerShell, use `npm.cmd` when you pass flags after `--` (`npm.ps1` drops the `--`).

## Local, gitignored material (never commit)

| path | what | why it is not in git |
|---|---|---|
| `GORILLA.BAS`, any `*.BAS` copy | the original source, Microsoft's | Microsoft's source is never committed; `*.BAS` and `*.bas` are in `.gitignore`. The project's own probe and harness `.bas` files under `tools/` are force-added and stay |
| `QBASIC.EXE` | real QBasic 1.1, supplied by the owner | not redistributable |
| `qb64/` | QB64 V2.1 checkout used to compile the oracle | review-only tooling |
| `evidence/` | oracle frames, snapshots, reports, DOS captures | generated and large |
| DOSBox-X | installed outside the repo | settings are recorded in `docs/dos/` |

A fresh clone or worktree has none of these. Tests that need them are gated on the
committed fixtures instead (see "Parity gates"). To run an oracle comparison you need the
local files; copy the needed `evidence/oracle/oracle-<seed>.*` files from the main checkout
into the worktree's `evidence/oracle/`, run `npm run snapshot -- <seed>`, then
`npm run compare -- <seed>`. The copied `oracle-<seed>.*` files are QB64 captures, so add `--target qb64` to both commands (the default target is qbasic, which compares with `evidence/dos/frames`). Do not commit them. If the files or tools are missing, say so in
the PR; do not substitute your own data.

## Oracle and DOS tooling

- `tools/oracle/`: QB64 oracle. `make-match-oracle.ps1`, `capture-match.ps1`, move files in
  `tools/oracle/matches/`, frame naming in `tools/oracle/FRAMES.md`. The oracle uses an
  `ON ERROR` handler that writes an error file and exits nonzero, with a kill timeout, so a
  run never blocks on a dialog. Keep it that way.
- `tools/dos/`: real QBasic under DOSBox-X (`make-dos-oracle.ps1`, `run-dos-oracle.ps1`,
  `make-text-oracle.ps1`, probes in `tools/dos/probes/`). See `tools/dos/README.md`.
- `tools/campaign/`: whole-game campaigns (`run-campaign.ps1`, `gen-matches`). Run arguments
  and results: `docs/campaigns/README.md`.
- Committed copies of the reports a resumer needs are in `docs/reports/`.

## Render targets

The port reproduces two originals, chosen once per match and recorded with each game
(`src/sim/target.ts`):

- `qbasic` (default): real QBasic 1.1 under DOSBox-X (EGA 8x14 font, QBasic LINE and CIRCLE
  rules, square-wave sound).
- `qb64`: QB64 V2.1, the first oracle (triangle-wave sound). The QB64 gates pin it explicitly.

CLI: `--target qb64|qbasic`. Page: `?target=qb64|qbasic` in the URL only, with no on-screen
control. The target changes gameplay, not only pixels (collision reads drawn pixels), so it
belongs in every replay and campaign key.

## Parity gates that must stay green

A change that turns one of these red is wrong until proven otherwise. Do not update a
fixture or hash to make a gate pass; find the cause. If the original really differs, say so
in an issue and change the gate in its own reviewed PR.

- `src/render/oracle-frame-gate.test.ts`: opening frames at 0 differing pixels.
- `src/demo/midgame-oracle-gate.test.ts`: frame hashes and banana and flight-end impact bits
  of the 20 scripted matches.
- `src/sim/qbasic-banana.test.ts`, `src/sim/timer-seed-edges.test.ts` and
  `src/sim/timer-seed-qb64-edges.test.ts`: real-QBasic and QB64 numeric fixtures.
- `src/ui/` tests: the page draws only what the original draws, plus Tab for AI vs AI.
  Full screen (F, Alt+Enter, double-click) and M (mute) draw nothing.
- Property to preserve: **do not touch `src/` to fix the oracle**. Report a mismatch; the
  oracle decides.

`npm run check` runs all of these. Run it before you open the PR and again before the merge.

A PR that changes a gate fixture (`src/**/__fixtures__/**`, `tools/dos/fixtures/**`) or one of
the gate test files above (or `src/demo/dos-gate.test.ts`) fails the `fixture-guard` check
unless it has the label `fixture-change`. Add the label only to the PR whose purpose is that
gate change, and say in it why the original differs.

## What turns red when a rule is broken

"Ruleset" is the `main` branch ruleset on GitHub, so the merge is refused. A CI job that is
not a required check shows red on the PR but does not block the merge by itself.

| rule | what turns red |
|---|---|
| PR only, never a push to `main`; no force-push or deletion of `main` | ruleset (pull request required, non-fast-forward, deletion) |
| squash merge only, linear history | ruleset (allowed merge method squash, linear history) |
| rebase on `origin/main` before the merge | ruleset (required checks must pass on a branch that is up to date with `main`) |
| signed commits | ruleset (signatures required on `main`). Commits on a feature branch: nothing; the squash merge is signed by GitHub |
| `npm run check` green (typecheck, lint, vitest, so every parity gate) | CI job `check`, required |
| the built page works in a browser | CI job `browser`, required; the Pages build runs it again before the upload |
| no new CodeQL error or high-severity security alert | ruleset (code scanning) |
| parity gates at 0 differing pixels and matching hashes | the gate tests listed above, in `check` |
| do not update a fixture or hash to make a gate pass | workflow `fixture-guard` (`tools/check-fixture-change.mjs`, tested by `tools/check-fixture-change.test.ts`); not a required check |
| `src/sim` and `src/render` deterministic: no clock, randomness, DOM or host API, no import of `src/ui`, `src/audio`, `src/demo`, `src/tools`, `node:*` or React | `npm run lint` (`no-restricted-globals`, `no-restricted-properties`, `no-restricted-imports` in `eslint.config.js`; the one exception is `Date` in `src/sim/game.ts` for the `timerSeed` default) and `tools/lint-determinism.test.ts`, both in `check`. Test files are exempt |
| the page draws only what the original draws, plus Tab | the `src/ui/` tests and the browser smoke |
| the Playwright image tag equals `@playwright/test` | `e2e/check-image-pin.mjs` in the `browser` job |
| no test hooks in the production build | `e2e/check-dist-hooks.mjs` in the `browser` job |
| lint skips the gitignored local folders | `tools/lint-ignores.test.ts` |
| GORILLA.BAS and `QBASIC.EXE` never committed | nothing; `.gitignore` keeps `git add` from picking them up |
| do not touch `src/` to fix the oracle | nothing; review only |
| issue first; test first | nothing; review only |
| update `README.md`, `BUILD_LOG.md`, `RESUME.md` in the same PR | nothing; review only |
| `Assisted-by:` trailer on agent commits | nothing; review only |

## Rules

- **Feature branch, then PR, then squash merge.** Open or link an issue first. Merge with
  `gh pr merge <n> --squash` only. Never push to `main`, not even for docs; the host blocks it.
- **Update `README.md`, `BUILD_LOG.md` and `RESUME.md` before every merge**, in the same PR,
  even if the answer is "nothing changed" (check the counts, links and "state" lines). This rule is for maintainers and agents; outside contributors are exempt (see `CONTRIBUTING.md`).
- Put an `Assisted-by:` trailer on every commit an AI agent writes, naming the tool (for example `Assisted-by: Kiro Crew (agent session)`). Do not rewrite old commits to add it.
- Rebase on `origin/main` just before the merge; other sessions edit the docs too.
- Commit with `git commit -F <file>` (write the message to a file first). Do not chain a
  commit and a push in one command.
- Push with the remote and branch named: `git push origin <branch>`. Never a bare `git push`.
- Commits are signed locally with Mike's GPG key (global `commit.gpgsign=true`; there is no repo-local override), and GitHub signs the squash merges. Never commit unsigned. If signing fails because the passphrase prompt cannot show (unattended session), stop and ask Mike to run `echo test | gpg --clearsign` in a real terminal.
- No force-push and no history rewrite of pushed commits (Mike made one exception, the re-sign of main on 2026-11-29; old-to-new hashes in `docs/reports/resign-sha-map.tsv`).
- When the main checkout is dirty or on another branch, work in a clean worktree:
  `git worktree add ..\<name> -b <branch> origin/main`, junction `node_modules` from the main
  checkout, and remove the worktree after the merge.
- Test first. New logic gets a test; a bug fix gets a test that fails without the fix.
- Do not change the LICENSE or repository settings; the owner decides those. The code is MIT; GORILLA.BAS is Microsoft's and must never be committed.

## PowerShell 5.1 quirks

- `&&` and `||` are not statement separators in 5.1. Use `;`, separate commands, or `if`.
- Inline `powershell -Command "..."` loses `$` variables. Write a `.ps1` and run it with `-File`.
- `-File` cannot take a multi-value array from the shell tool; elements arrive comma-joined.
  Pass one string and split it in the script.
- Never put a backtick inside a double-quoted string. Keep scripts ASCII-only (no em dashes
  or smart quotes) and check with
  `[System.Management.Automation.Language.Parser]::ParseFile(...)` before running.
- Use `npm.cmd` when passing flags after `--`.
- Do not run Playwright directly on the Windows host; use the Docker container
  (`npm run test:browser:local`, one container at a time, `--memory=2g`).
- A bump of `@playwright/test` must change the image tag and digest in `ci.yml`, `pages.yml`
  and `e2e/run-local.ps1` in the same PR (`e2e/check-image-pin.mjs` fails otherwise).

## Style

TypeScript, 2-space indent, LF in source files (`.editorconfig`). ESLint config is in
`eslint.config.js`; `npm run lint` must pass. `src/sim/` is deterministic (no DOM, no clock; lint enforces it there and in `src/render/`) but imports pure helpers from `src/render/`;
UI code lives in `src/ui/`, audio in `src/audio/`, drawing in `src/render/`. See "Project
layout" in `README.md`.
