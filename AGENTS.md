# AGENTS.md

Instructions for AI coding agents working in this repository. Humans: see [`CONTRIBUTING.md`](CONTRIBUTING.md).

qbasic-gorillas-port is a TypeScript/React port of IBM QBasic **GORILLA.BAS** (1991), checked pixel by
pixel and bit by bit against the running original, so a change that alters one pixel or one banana
position is a bug until the original is shown to differ.

Project state: the open issues and milestones, and the dated history in
[`BUILD_LOG.md`](BUILD_LOG.md) (do not copy that state here). How to start work from a clone:
[git workflow](docs/agents/git-workflow.md#starting-work). Full reference: [`README.md`](README.md).
"The maintainer" below is the repository owner.

## Setup and the gate

- Node 26 or newer (`.nvmrc`) and npm. Install with `npm ci` only (it never rewrites
  `package-lock.json`), then `npm run check`.
- `npm run check` (typecheck, lint, vitest, and so every parity gate) and `npm run build` must pass
  before you open the PR. Run `npm run check` again before the merge.
- Nothing else is needed to work on `src/`. The oracle tools need local files a clone does not have:
  [oracle and DOS tooling](docs/agents/oracle-tooling.md).
- The oracle, DOS and campaign tools are Node scripts (`.mjs`) that run on macOS, Linux and Windows.
  There is no PowerShell in the repo (`tools/no-powershell.test.ts`). On a Windows PowerShell,
  `npm` resolves to `npm.ps1`, which drops the `--`: use `npm.cmd` there when you pass flags after `--`.

## What turns red when a rule is broken

"Ruleset" is the `main` branch ruleset on GitHub, so the merge is refused. A CI job that is not a
required check shows red on the PR but does not block the merge by itself. "Nothing" means no check
catches it: the rule holds only if you follow it.

| rule | what turns red | details |
|---|---|---|
| PR only, never a push to `main`; no force-push or deletion of `main` | ruleset (pull request required, non-fast-forward, deletion) | [git workflow](docs/agents/git-workflow.md) |
| squash merge only (`gh pr merge <n> --squash`), linear history | ruleset (allowed merge method squash, linear history) | [git workflow](docs/agents/git-workflow.md) |
| agents squash-merge routine PRs once the required checks are green; changes to the supported Node version, releases, `LICENSE` and repository settings are merged by the maintainer. An agent merge uses the maintainer's account | ruleset (required checks). Who merges: nothing; the maintainer's account is the only one that can merge | [git workflow](docs/agents/git-workflow.md#who-merges) |
| bring a pushed branch up to date with `gh pr update-branch` (no `--rebase`) or by merging `origin/main` into it; rebase only before the first push | ruleset (required checks must pass on a branch that is up to date with `main`) | [git workflow](docs/agents/git-workflow.md#keeping-a-branch-up-to-date) |
| no force-push and no history rewrite of pushed commits, on any branch | ruleset on `main`; nothing on other branches | [git workflow](docs/agents/git-workflow.md#push) |
| the maintainer and agents on the maintainer's machine sign every commit; never commit unsigned | ruleset (signatures required on `main`). Commits on a feature branch: nothing; the squash merge is signed by GitHub | [git workflow](docs/agents/git-workflow.md#signed-commits) |
| `npm run check` and `npm run build` green | CI job `check`, required | [testing](docs/agents/testing.md) |
| the built page works in a browser | CI job `browser`, required; the Pages build runs it again before the upload | [testing](docs/agents/testing.md#browser-tests) |
| no new CodeQL error or high-severity security alert | ruleset (code scanning) | |
| no committed secret in a PR's commits or a push to `main` | workflow `secrets-scan` (TruffleHog, read-only); a required check once the maintainer adds it to the ruleset | [testing](docs/agents/testing.md#secrets-scan) |
| parity gates at 0 differing pixels and matching hashes; the DOS ratchet never gets worse | the gate tests, in `check` | [parity gates](docs/agents/parity-gates.md) |
| never update a fixture or hash to make a gate pass | workflow `fixture-guard` (label `fixture-change`), required | [parity gates](docs/agents/parity-gates.md#fixture-guard) |
| fix `tools/`, never bend `src/` to fit the oracle tooling; when the port and the oracle disagree, do not change `src/` until the oracle capture is shown correct | nothing | [parity gates](docs/agents/parity-gates.md#when-a-gate-goes-red) |
| `src/sim` and `src/render` deterministic and free of UI, host and Node imports | `npm run lint` and `tools/lint-determinism.test.ts`, in `check` | [TypeScript conventions](docs/agents/typescript-conventions.md#determinism) |
| the page draws only what the original draws, plus Tab | the `src/ui/` tests and the browser smoke | [parity gates](docs/agents/parity-gates.md) |
| Playwright runs on a macOS or Linux host (project-local install) or in the pinned Docker image, never directly on a Windows host | nothing | [testing](docs/agents/testing.md#browser-tests) |
| the Playwright image tag equals `@playwright/test` | `e2e/check-image-pin.mjs` in the `browser` job | [testing](docs/agents/testing.md#browser-tests) |
| no test hooks in the production build | `e2e/check-dist-hooks.mjs` in the `browser` job | [testing](docs/agents/testing.md#browser-tests) |
| lint skips the gitignored local folders | `tools/lint-ignores.test.ts` | |
| never commit `GORILLA.BAS` (or any copy), `QBASIC.EXE` or any `.exe`, `qb64/` or `evidence/` | nothing; `.gitignore` covers all of them, so `git add` skips them | [oracle tooling](docs/agents/oracle-tooling.md#local-material) |
| open or link an issue first; test first | nothing | [git workflow](docs/agents/git-workflow.md), [testing](docs/agents/testing.md) |
| check `README.md` and `BUILD_LOG.md` in the same PR: update each, or note it in the PR as unchanged | nothing | [docs before merge](docs/agents/docs-before-merge.md) |
| `Assisted-by: Kiro:<model-id>` trailer (or `Kiro:auto`) on any commit an AI tool wrote or substantially shaped; it names the model id, or `auto` | nothing | [git workflow](docs/agents/git-workflow.md#commits) |
| do not change `LICENSE` or the repository settings | nothing; the maintainer decides those | [git workflow](docs/agents/git-workflow.md#things-the-maintainer-decides) |

## More instructions, by topic

Read the file for the area you touch before you change it.

- [Git workflow](docs/agents/git-workflow.md): starting work, issue, branch, commit, signing, push, merge, worktrees.
- [Docs before merge](docs/agents/docs-before-merge.md): the two files every PR checks.
- [Testing](docs/agents/testing.md): test first, the test scripts, browser tests, on the host or in Docker.
- [Parity gates](docs/agents/parity-gates.md): the gates, `fixture-guard`, what to do when one goes red.
- [Oracle and DOS tooling](docs/agents/oracle-tooling.md): local material, QB64 on macOS, render targets, running a comparison.
- [TypeScript conventions](docs/agents/typescript-conventions.md): style, layers, determinism.
- [Dependabot run and release skill](.kiro/skills/dependabot-release/SKILL.md): review the Dependabot PRs, merge them in order, prepare a release.
