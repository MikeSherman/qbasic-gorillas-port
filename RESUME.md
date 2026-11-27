# RESUME - cold-start recovery for gorillas-port

**Purpose:** lets a fresh session (no conversation memory) pick up this build if it
was interrupted, for example when credits ran out. Treat this file, the repo git state
and the Kiro Crew session ledger as authoritative, not any chat recollection.

## What this project is
A JS/TS/React port of IBM QBasic **GORILLA.BAS** (1991), compared pixel by pixel with
the original compiled by QB64. Clean-room reimplementation; the original `.BAS` is never
committed. This run is a credit-soak prototype and research base for a later guided v2.

## State (as of origin/main d378d6d plus the campaign-3 leftovers PRs, 2026-11-27)
- Opening screen: 0 differing pixels on 6 seeds. Mid-game: 20 scripted matches (all move
  files committed) at 0 px with identical events, all 20 in the drift gate
  (`src/demo/midgame-oracle-gate.test.ts`, frame hashes plus banana and flight-end impact bits).
  The live canvas plays through the verified `doShot` path.
- Feature-gap items G1 to G9 are done (gravity, self-hit scoring, names, rounds, game over,
  top-return, x87 cos/sin ULP fix, P2 prompt column 66). Whole-game campaign (PR #80): 320 random
  games, all identical to the oracle after the G9 fix (report `evidence/compare/whole-game-campaign.md`).
- `npm run check`: 28 files, 246 tests green. `gen-matches --edge --frac` covers fractional seeds and decimal velocities (46 games, all identical). Move files accept fractional seeds and decimal velocities (rounded half to even).
- Not done: **sound** (deferred, do it last), the original-style canvas UI (branch
  `feat/original-ui`, **draft PR #69 on origin**, rebased onto main after this PR, **never
  merge it or mark it ready**; Mike reviews it), real QBasic under DOSBox, browser-level check
  of the live canvas (no browser run was done; headless PNGs only), and the open items in
  `evidence/compare/feature-gap-audit.md`.
- Details and links: `README.md` (what works, scripts, oracle how-to), `BUILD_LOG.md`
  (dated entries with issue and PR links), `evidence/compare/*.md` (local reports).
- Whole-game campaign (random full matches vs the oracle): `tools/campaign/run-campaign.ps1`, see README; the report is `evidence/compare/whole-game-campaign.md`.

## Rules (do not violate)
- **Write access: this repo only**, `git@github.com:MikeSherman/gorillas-port-unattended-prototype.git`.
  Everything else is read-only.
- **Feature branch + issue + PR + squash-merge (`gh pr merge`) only.** Never push to
  `main`, not even docs. Push with an explicit remote and branch name
  (`git push origin <branch>`); a bare `git push` is blocked.
- **Rebase on `origin/main` just before you merge.** Other sessions edit the docs too.
- **Docs rule (Mike, 2026-11-26):** before any PR is merged, its author reviews
  `README.md`, `BUILD_LOG.md` and `RESUME.md` and updates them in that PR.
- **Use a clean worktree off `origin/main`** (`git worktree add ..\<name> -b <branch> origin/main`)
  when the main checkout is dirty or on another branch. Junction `node_modules` from the main
  checkout, copy needed gitignored `evidence/oracle/oracle-*` files in, remove the worktree after merge.
- **Never commit `qb64/`, `GORILLA.BAS`, patched `.BAS` copies, compiled exes or
  `evidence/`.** All are gitignored. The original lives at
  `evidence\oracle\GORILLA.BAS` (local copy) and in the Kiro uploads folder.
- **Sound is deferred** until after every visual item. Stop for review at the sound stage.
- **Do not merge `feat/original-ui`** (draft PR #69). The only allowed push there is a rebase with
  `git push --force-with-lease=feat/original-ui:<old sha> origin feat/original-ui`.
- **Tests green:** `npm run check` before merging. No CI is configured, so the local run is the gate.
- Commits are unsigned for this repo (local `commit.gpgsign=false`). Do not re-enable.
- No force-push, no history rewrite of pushed commits (sole exception: rebasing `feat/original-ui`, above).
- Unattended runs must never block on a modal dialog: the QB64 oracle uses an `ON ERROR`
  handler that writes a file and exits nonzero, with a kill timeout.

## How a cold session resumes
1. `cd C:\Users\email\code\gorillas-port` and `git fetch origin`. Do not trust the checkout's
   branch; check `git status -sb` and `git worktree list`. If it is dirty or on an old branch,
   work in a new worktree off `origin/main`.
2. `git log origin/main --oneline -15` and `gh pr list --state open`: see what has landed
   and what is in flight. Read `BUILD_LOG.md` (newest entries last) and the session ledger
   (`session_ledger_read`, its `next` field).
3. `npm install` if `node_modules` is missing, then `npm run check`.
4. To use the oracle you need `qb64\qb64.exe` and `evidence\oracle\GORILLA.BAS`; see
   `tools/oracle/README.md`. Re-capture instead of trusting old `.attr` files (check mtimes).
5. Pick the next item (README "Not done"), open an issue, branch, work, update the three
   docs, PR, rebase, squash-merge.
6. If a shell command hangs for more than 30 s, stop and say so; do not re-fire it.

## Durable records outside the repo
- Kiro Crew session ledger (phase, next, tried).
- Artifacts (unpinned ones can be pruned; the user must star them): `gorilla-research-findings`,
  `kiro-orchestration-methodology`, `gorillas-port-workflow-skeleton`.
