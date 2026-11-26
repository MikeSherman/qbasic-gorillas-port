# gorillas-port

A pixel-perfect **JS/TS/React** port of IBM QBasic **GORILLA.BAS** (1991), built as a
career-portfolio showcase of **agentic, test-driven development**.

> **Attribution:** inspired by QBasic Gorillas (IBM, 1991). This is a *clean-room*
> TypeScript reimplementation built from documented behaviour and verified
> constants — the original `.BAS` source is **not** included in this repository.

## Project goals

- **Pixel-perfect fidelity** to the EGA `SCREEN 9` (640×350) build of the original.
- **Deterministic, test-driven core** — the simulation is a pure, DOM-free
  `state + reducer` with a seedable PRNG and a fixed physics timestep, so every
  rule is a unit test and scenes are reproducible for visual regression.
- **Forward-compatible agentic build** — orchestrated on the Kiro Crew default
  surface (sub-agents + workflows + ledger + artifacts).

## Fidelity decisions (settled)

| Decision | Choice |
| --- | --- |
| Target mode | EGA `SCREEN 9`, 640×350, 64-colour 6-bit RGB palette |
| Fidelity tier | Tier 1 (port-internal determinism) + QB64 as visual oracle |
| Speed model | Fixed `Δt = 0.1` pure sim + named display cadence constant |
| Aspect ratio | Square buffer for v1.0 (optional 4:3 display stretch later) |
| Licensing | Clean-room reimplementation; original `.BAS` never committed |

## Architecture

- `src/sim/` — pure, deterministic simulation core (no DOM):
  - `qb-math.ts` — QuickBASIC numeric helpers (`cint` banker's rounding, `idiv`)
  - `rng.ts` — QuickBASIC-compatible seeded PRNG (LCG, `FnRan`)
  - `get-num.ts` - pure port of `GetNum#` (keystroke reducer, echo string, beep flag; angle/velocity conversion)
  - `trajectory.ts` — verbatim `PlotShot` projectile physics, fixed timestep
  - (upcoming) skyline/gorilla generation, pixel-buffer collision
- `src/render/` — React canvas renderer (upcoming): sprite blit + primitive draw
- Turn API seam (`step(move)`) designed in from the start to allow a later
  agent-vs-agent extension.

## Conventions

- **TDD, tests must pass** — `main` stays green.
- Branch-per-feature → **PR to `main`**.
- Semantic versioning from `v0.1.0`.
- Portable: Node + npm, no OS-specific build steps.

## Scripts

```bash
npm install
npm test          # vitest run
npm run check     # typecheck + lint + test
npm run dev       # vite dev server
```
