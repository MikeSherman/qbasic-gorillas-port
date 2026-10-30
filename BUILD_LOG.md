# Build Log — gorillas-port

Chronological record of the unattended agentic build, for analysis later.
This run is a **credit-soak prototype + research base** for a later guided v2.

- Repo: https://github.com/MikeSherman/gorillas-port-unattended-prototype
- Local: `C:\Users\email\code\gorillas-port`
- Branch model: feature branch → PR (linked to a tracking issue) → merge to `main`
- Commits: **unsigned** for this repo only (local `commit.gpgsign=false`)
- Convention: TDD, `main` stays green (typecheck + vitest).

---

## Settled decisions (S0)

| Decision | Choice |
| --- | --- |
| Target mode | EGA `SCREEN 9`, 640×350, 64-colour 6-bit RGB palette |
| Fidelity tier | Tier 1 (port-internal determinism) + QB64 as visual oracle |
| Speed model | Fixed `Δt = 0.1` pure sim + named display cadence constant |
| Aspect ratio | Square buffer for v1.0 (optional 4:3 display stretch later) |
| Licensing | Clean-room reimplementation; original `.BAS` never committed |

**QB64 oracle scope (clarified):** QB64 is **review-only** for this run — a runnable
original for human comparison. An **agent-controlled, seed-locked QB64 oracle** (edit the
original to a fixed seed for deterministic side-by-side pixel diffing) is a
**future-version item, explicitly out of scope now**. See `gorilla-research-findings` artifact.

---

## Timeline

### 2026-10-30 — S1 scaffold
- Vite + React + TS + Vitest, strict tsconfig, flat ESLint.
- Deterministic sim core foundation committed on `main`:
  - `src/sim/qb-math.ts` — `cint` (banker's rounding), `idiv` (truncating).
  - `src/sim/rng.ts` — QuickBASIC LCG `(214013*seed + 2531011) mod 2^24`, `FnRan`.
  - `src/sim/trajectory.ts` — verbatim `PlotShot` physics, fixed `dt=0.1`.
- Root commit `2645f46`. 24 tests green.

### 2026-10-30 — S2.1 skyline + gorilla generator
- `src/sim/cityscape.ts` — pure seed-deterministic `MakeCityScape` port: buildings,
  lit-window grid, two gorillas. RNG draw order matches the original (slope →
  per-building width/height/windows) so **same seed → same scene**.
- Issue: https://github.com/MikeSherman/gorillas-port-unattended-prototype/issues/1
- PR: https://github.com/MikeSherman/gorillas-port-unattended-prototype/pull/2 (merged `f06eaa7`)
- 33 tests green overall (9 new). Typecheck clean.

---

## Next

- S2.2 pixel-buffer collision (`POINT` colour model).
- S2.3 game state + reducer with `step(move)` turn API seam.
- S3 React canvas renderer (sprite blit + primitive draw) + EGA palette decode.
