# Banana off the top of the screen (issue #131)

## Bug
Dev game, seed 2024, round 2, angle 83, velocity 95, player 1: when the banana leaves through the top, the last banana drawn stays at the top edge until the banana returns.

## Cause
`PlotShot` (GORILLA.BAS 1937-2051) erases the old banana at the top of each loop step (`IF NeedErase`, 1947), then plots only when `OnScreen AND y# > 0`. On the first step with `y# <= 0` the original erases and draws nothing, so the top is empty while the banana is above the screen.

The port did the erase too (`src/sim/play-shot.ts`), but frame hooks fired only on plot steps. The live game replays a throw frame by frame (`LiveMatch` journal markers), so the erase sat in the journal with no marker after it. The display kept the previous frame, banana included, until the next plotted banana or `flightend`. The oracle captures (QB64 and real QBasic) also record only plot steps, so every 0 px frame test passed.

## What the original shows
QB64 oracle, new `top` option (`make-match-oracle.ps1`, dump after source 2041 `END IF` when `OnScreen AND y# <= 0`), match `offtop_probe` (seed 2024, P1 83/95, 70/60, 66/62): 314 frames, 163 of them `top-<S>`. The first throw's last banana is `ban-014`, then `top-015` to `top-177` are the board without the banana. The port, run with `--top`, equals all 314 frames byte for byte. Real QBasic was not captured for this (QB64 only); its source is the same code.

## Fix
`plotShot` emits `top-<S>` on every on-screen step with `y <= 0`, after that step's erase. Rest waits are untouched, so each step still takes its time. `match-frames` drops them unless `--top`, so the 20 committed hash gates and DOS gates keep their frame lists. Tests: `src/render/off-top.test.ts` (live throw 83/95 shows an empty top after the last banana, was red on the old code; port equals the oracle `offtop_probe` hashes with 163 top frames; default frame list unchanged), `live-match.test.ts` reference now includes top frames.

## Pictures
`evidence/compare/off-top-banana/`: `before-live-top-edge-banana-stuck.png` (what the old live game showed through the whole off-top time), `after-live-first-off-top-step.png`, `after-live-last-off-top-step.png`, `after-live-reentry.png`, and the original's `qb64-original-ban-014.png`, `qb64-original-top-015.png`, `qb64-original-top-177.png`.
