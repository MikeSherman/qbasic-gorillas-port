# RESUME — cold-start recovery for gorillas-port

**Purpose:** this file lets a *fresh* agent session (no conversation memory) pick up
this unattended build if it was interrupted — e.g. credits ran out mid-run. It is
intentionally self-contained. Treat it, the repo git state, and the Kiro Crew
session ledger as the authoritative sources — not any chat recollection.

## What this project is
Pixel-perfect JS/TS/React port of IBM QBasic **GORILLA.BAS** (1991). This run is a
**credit-soak prototype + research base** for a later *guided* v2. Clean-room
reimplementation — the original `.BAS` is **never committed** (gitignored).

## Hard rules (do not violate)
- **Scope of write access: THIS repo only.** `git@github.com:MikeSherman/gorillas-port-unattended-prototype.git`.
  Commit / push / merge are authorised **only** here. Every other repo is read-only /
  hand-to-user. Never push to a protected branch with a bare `git push`; always name
  remote + branch.
- **Commits are UNSIGNED for this repo** (local `commit.gpgsign=false`). Do not re-enable.
- **Default branch `main`.** Feature branch → PR (linked to a tracking **issue**) →
  merge to `main`. Trivial docs/log commits may go straight to `main`.
- **TDD, `main` stays green:** `npm run check` (typecheck + lint + test) must pass
  before merging a module PR.
- **No irreversible/remote-mutating actions beyond this repo.** No force-push, no
  history rewrite of pushed commits, no deleting anything you cannot restore.
- Original source, authoritative reference (read-only, never commit):
  `C:\Users\email\.kiro\crew\uploads\b4636480b88a4008ad2a5f4627c815fb_GORILLA.BAS.txt`

## Settled decisions (S0)
- Target: EGA SCREEN 9, 640×350, 64-colour 6-bit RGB palette.
- Fidelity: Tier 1 (port-internal determinism) + QB64 as **review-only** oracle this
  run (agent-controlled seed-locked oracle = future version, out of scope now).
- Speed: fixed `Δt=0.1` pure sim + named display cadence constant.
- Aspect ratio: square buffer for v1.0 (optional 4:3 stretch later).
- Licensing: clean-room; credit "inspired by QBasic Gorillas (1991)".

## How to recover
1. `cd C:\Users\email\code\gorillas-port`
2. `git fetch origin && git status -sb` — reconcile local vs `origin/main`.
3. Read `BUILD_LOG.md` (what's done + issue/PR links) and the Kiro Crew session
   ledger (`session_ledger_read`) — the ledger's `next` field is the concrete step.
4. Read the `gorilla-research-findings` artifact (slug; currently v3) for all verified
   constants. Do NOT re-derive — it's cited and complete.
5. `npm install` if `node_modules` absent, then `npm run check` to confirm green.
6. Continue the module order below, one PR per module, updating `BUILD_LOG.md`.

## Progress snapshot (update as you go — see BUILD_LOG.md for the live list)
- [x] S1 scaffold (`2645f46`)
- [x] S2.1 skyline + gorilla generator (issue #1, PR #2, merged `f06eaa7`)
- [ ] S2.2 pixel-buffer collision (`POINT` colour model)
- [ ] S2.3 game state + reducer with `step(move)` turn API seam
- [ ] S3 React canvas renderer (sprite blit + primitive draw) + EGA palette decode
- [ ] S4 fidelity/comparison harness (QB64 review-only this run)

## Durable records (outside the repo)
- Kiro Crew session ledger — phase/next/tried, authoritative after compaction.
- Artifacts (UNPINNED — user must star to avoid pruning): `gorilla-research-findings`
  (v3), `kiro-orchestration-methodology`, `gorillas-port-workflow-skeleton`.
