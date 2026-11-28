# Throws that leave the screen and never come back (issue #149)

Mike's question: what happens when a throw leaves the screen and would never be redrawn?

## What the source says (checked against GORILLA.BAS, PlotShot 1893-2051)

- The loop is `DO WHILE (NOT Impact) AND OnScreen` (1937). `OnScreen` becomes FALSE only for `x# >= ScrWidth - Scl(10)`, `x# <= 3` or `y# >= ScrHeight - 3` (1963). There is no top exit.
- At `y# <= 0` (line 1973 is skipped) nothing is drawn or checked; the previous banana was erased at the top of the step; `t#` grows by .1 and `Rest .02` runs (one 55 ms tick) every step.
- GetInputs forces gravity > 0 (1081), so a shot always comes down, but with gravity 0.0001 and v 360 that is 72 million steps (46 days at one tick per step). Gravity 1E-300 is accepted and never returns.
- `rot = (t# * 10) MOD 4` (2023) runs only when the banana is on screen with y > 0. MOD converts to LONG: real QBasic gives Overflow (error 6) from 2147483647.5 up (probe below). That needs a flight that returns after more than 2.1 billion steps (gravity under 3.4e-7 with v 360 is "never" in practice, 3.4 years at one tick per step).

## Cases and results

Move files in `tools/oracle/matches/`. "port qb64" is compared with the QB64 oracle by `compare-match`, "port qbasic" with real QBasic by `tools/dos/compare-frames.mjs` (all frames byte-equal). Ban/top dump every 100 steps.

| case | file | what happens | port qb64 vs QB64 | port qbasic vs real QBasic |
|---|---|---|---|---|
| 1 off the top, then out of a side while above the top (P1 right, P2 left after 60 steps above the top), then the next player throws | `ofs1_top_side` | no impact, no crater, flightend then next turn; port shows the empty top and the next prompt | 48 frames 0 px, events identical (incl. top idx) | 48 of 48 frames 0 px |
| 2a long finite flight, wind 0 (seed 17, gravity 0.5, 90/360), 14,300 steps above the top, lands on the thrower | `ofs2_long_wind0` | self-hit, opponent scores | 185 frames 0 px, events identical | 113 of 113 non-top frames 0 px (QBasic's step count differs from QB64's: SINGLE .1) |
| 2b long flight, wind -3 (seed 2, gravity 5) | `ofs2_long_wind` | leaves the top, drifts, comes back | 80 frames 0 px, events identical | 77 of 77 frames 0 px |
| 3 endless (gravity 0.0001, 90/360, seed 17; return after about 72 million steps) | `ofs3_endless` | see below | | |

Real-QBasic frames carry no `top-` frames (the DOS patch has no `top` option), so they compare on the 77/113/48 frames that exist.

### Case 3, per side

| side | result |
|---|---|
| QB64 oracle | finishes: 72.0 million steps in 17 to 20 s (about 4 M steps/s), flight ends in a self-hit at x 140.000000158709, y 207.9616951267235; no error, 85 MB (`tools/oracle/run-endless.ps1`). QB64's MOD is 64-bit, no Overflow (probe: 2147483648 and 3e10 give 0). |
| real QBasic (DOSBox-X, pinned cycles) | about 800 steps/s (probe `tools/dos/probes/offtop.bas`: 9,500 steps in 12 s, g 0.0001 and 1E-300 alike), so 72 M steps would take about 25 hours. A 90 s run of `ofs3_endless` was killed at the limit, no error, no process left. MOD probe: `2147483646.4 MOD 4` = 2, `2147483647.4` = 3, `2147483647.6`, `2147483648`, `3e9`, `3e10` all Overflow (error 6). The end-to-end Overflow at the return step was not run (2.1 billion steps = about 31 days emulated). |
| port before the fix (qbasic, seed 17, 90/360) | g 0.5: 14.5k frames, 0.3 s. g 0.01: 720k frames, 5.6 s, 260 MB. g 0.001: 7.2 M frames, 60 s, 1.7 GB heap. g 0.0001: about 72 M frames (about 16 GB) and about 8 minutes of CPU at 6.8 us per step: the tab would hang or die. |
| port after the fix | g 0.0001: 0.9 s, 2,044 frames (qb64: 2,119, the self-hit), about 3,600 s of waiting, 113 MB. g 1e-300: 2.9 s, 2,008 frames, ends with no impact and the next turn (cap `OFFTOP_MAX_STEPS`). |

Port x at the 72 M step landing differs from QB64 by 5e-12 (`COS(90 deg) * 360 * t` amplifies one ULP of the cosine); y is bit-identical, so the step count is identical.

## Fix (PR #150, squash-merged): `src/sim/play-shot.ts`, `src/render/live-match.ts`, `src/demo/match-frames.ts`

The port already matched the source (no top exit, same waits, same frames for flights up to 14,300 steps). The problem was cost. With `fastTop` (set by `LiveMatch` and by `match-frames` without `--top`):

- `OFFTOP_FASTFORWARD_AFTER = 2000`: after 2000 steps above the screen the loop skips the exact long-double math while plain-double arithmetic proves, with a margin of 1 px plus 1e-9 of the largest term, that the step is still above the top and on screen; `t#` is accumulated step by step as before. No more `top-<S>` frames (they are the same image).
- `OFFTOP_WAIT_STEPS_CAP = 65536`: at most that many `Rest` ticks (about an hour) are reported for one flight above the screen. The outcome is the original's; only the waiting is cut.
- `OFFTOP_MAX_STEPS = 250,000,000` (about 5 months at the original pace): then the shot ends like one that left a side, with no impact and the next player's turn. Deliberate deviation. The original would run on (QB64) or die with Overflow when it came back after 2147483647 steps (QBasic).
- Nothing changes for flights under 2000 steps. `match-frames --top` is exact and unbounded. Existing tests, oracle gates and saved fixtures are unchanged (503 tests green).

Visible to a player: during a very long flight the screen shows the empty top, as in the original; flights of more than about an hour end sooner than the original would.

Tests (`src/render/off-top.test.ts`): fast-forward lands exactly where the exact loop lands (gravity 0.05, both targets); gravity 0.0001 lands on the QB64 oracle's y bit pattern in under 30 s; gravity 1e-300 ends within 5,000 frames, about an hour of waiting, no impact, and the next player can throw. On the old code the last test cannot finish (it would build billions of frames).

Harness changes: ban/top step names and the MOD-by-BanEvery check use `CLNG` instead of `CINT` in `make-match-oracle.ps1` and `make-dos-oracle.ps1` (CINT raised Overflow at step 32768); `match-frames` now gives `top-<S>` events the same `idx` as the oracle; `tools/oracle/run-endless.ps1` runs QB64 under a wall-clock limit. Note: GORILLA.BAS is `DEFINT A-Z`, so `banevery=` is an INTEGER and wraps above 65535 in QB64; use values below 32768.

## Not checked

- Real QBasic returning after more than 2147483647 steps (the Overflow itself is shown by the MOD probe, not by the game).
- Real QBasic at 72 M steps (about 25 h); only 90 s of it ran.
- A real browser tab (the cost was measured in node: 0.9 s and 113 MB for gravity 0.0001, 2.9 s for 1e-300; the main thread is blocked that long).
- Sound while waiting (ignored per Mike).
- Flights above the screen that never go near a side with a wind that is exactly 0 and a P2 mirror were not separately run for gravity 0.0001.
