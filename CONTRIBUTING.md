# Contributing

Thanks for looking. This project is a pixel-parity port of IBM QBasic **GORILLA.BAS** (1991),
built as a showcase of test-driven, agent-assisted development. Changes are welcome, but
the bar is "still identical to the original", so read the parity section first.

AI coding agents: read [`AGENTS.md`](AGENTS.md) too. Project state and how to resume work:
[`RESUME.md`](RESUME.md). History: [`BUILD_LOG.md`](BUILD_LOG.md).

## Setup

You need Node 22.12 or newer and npm.

```bash
npm ci
npm run check      # typecheck + lint + tests, the gate for every PR (CI also runs npm run build)
npm run dev        # the game at http://127.0.0.1:5173
```

That is enough to work on everything in `src/` and to run the committed tests. On Windows
PowerShell use `npm.cmd` when you pass flags after `--`.

## Running tests

- `npm test` runs vitest. `npm run test:watch` watches.
- `npm run check` also runs `tsc --noEmit` and ESLint. It must pass before you open a PR.
- `npm run test:runner` runs Pester tests of the campaign runner. Windows PowerShell 5.1 only;
  run it if you change `tools/campaign/run-campaign.ps1`.

## How the oracle comparisons work

The original is the oracle: the port is checked against it pixel by pixel. The port is a
faithful translation of GORILLA.BAS (parts were ported from its source, see `NOTICE`), not an
independent rewrite. The original `GORILLA.BAS` is Microsoft's and is **not** in this repository
(`*.BAS` is gitignored). Please never commit it, a patched copy or a compiled exe. The project's own probe and harness `.bas` files under `tools/` are force-added and belong in the repository.

1. The original is compiled with QB64 V2.1 (`tools/oracle/`) or run in real QBasic 1.1 under
   DOSBox-X (`tools/dos/`). A scripted match (a move file in `tools/oracle/matches/`) is
   played and every named frame is saved as a raw 640x350 EGA pixel dump (`.attr`) with an
   events JSON (banana positions, impact points).
2. `npm run match-frames` (or `npm run ui-frames`, which goes through the page's own code)
   plays the same move file in the port and writes the same frames.
3. `npm run compare-match -- <match> --target qb64|qbasic` pairs the frames and reports
   differing pixels per frame, plus an events diff. The expected result is 0 differing pixels.
4. The 20 scripted matches are frozen as frame hashes and exact banana bits in committed
   tests (`src/demo/midgame-oracle-gate.test.ts`, `src/render/oracle-frame-gate.test.ts`), so
   `npm run check` guards parity without the oracle installed.

The oracle outputs live in `evidence/` (gitignored) and need QB64, DOSBox-X and QBASIC.EXE on
your machine. Without them you can still run every committed test. If your change needs a
new oracle capture, say so in the PR and attach the report; a maintainer can run it.

Two render targets exist, `qbasic` (default) and `qb64`. They differ in font, LINE and CIRCLE
rasterisation and in sound waveform. See the README sections "Render target" and
"Comparing against the QB64 oracle".

## Branches and pull requests

- Open an issue first (or link one). Work on a feature branch; do not push to `main`.
- Name branches by intent: `feat/...`, `fix/...`, `docs/...`, `test/...`, `chore/...`.
- Open a PR against `main`. It is **squash-merged**; the PR title becomes the commit.
- Update `README.md`, `BUILD_LOG.md` and `RESUME.md` in the same PR if anything they say
  changes (counts, scripts, state, links). Review them even when you think nothing changed.
- Do not change a parity gate (hash, fixture, tolerance) to make it pass. If you believe the
  original differs from the gate, open an issue with the evidence.
- Keep a PR to one change. New logic comes with a test; a bug fix comes with a test that
  fails without it.

## Commit style

The history uses a Conventional-Commits-like subject with the issue and PR numbers:

```text
feat(ui): original-style canvas UI (#69)
fix(sim): bound flights above the screen (#149) (#150)
test(campaign): Pester test for the runner wait-for-memory path (#143) (#144)
docs(dos): re-measure intro tunes 1319/1331 in real QBasic, add PLAY queue probes (#137) (#138)
```

Types in use: `feat`, `fix`, `test`, `docs`, `chore`. Scopes: `sim`, `ui`, `audio`, `dos`,
`campaign`, `live`, `render`. The subject is imperative and lower-case. The body says what
was measured, not only what changed. Older subjects have no type (for example "Whole-game campaign under the qbasic target (#133)"). Commits are signed locally with Mike's GPG key and GitHub signs the squash merges; a commit made unsigned will not match the rest of `main`. No force-push or history rewrite (Mike's one-off re-sign of 2026-11-29 excepted).

## Code style

TypeScript, 2-space indent, LF. `.editorconfig` has the details; ESLint (`npm run lint`) is
authoritative. `src/sim/` stays pure and deterministic (no DOM, no clock).

## Conduct, security and licence

- Be kind: [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
- Security reports go through GitHub private reporting: [`SECURITY.md`](SECURITY.md).
- The port's code is MIT-licensed ([`LICENSE`](LICENSE)); GORILLA.BAS is Microsoft's and is not covered. By contributing you agree your changes are released under the same licence. See the README "Credits and licence" note.
