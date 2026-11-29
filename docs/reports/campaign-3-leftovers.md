# Campaign 3 leftovers: fractional seeds, decimal velocity, ZmPad wrap, p_x87 gate, 46 more games

Base origin/main 22033e3. Clean worktree `gorillas-port-c3` (node_modules junctioned, QB64 from the main checkout). `feat/original-ui` / PR #69 untouched.

## PRs

| PR | Issue | Merge sha | Content |
|---|---|---|---|
| [#86](https://github.com/MikeSherman/gorillas-port-unattended-prototype/pull/86) | #85 | 31ec912 | items 1 to 4 |
| [#88](https://github.com/MikeSherman/gorillas-port-unattended-prototype/pull/88) | #87 | 6bb97ff | item 5 (`gen-matches --frac`, `run-campaign -Frac`) |

| [#90](https://github.com/MikeSherman/gorillas-port-unattended-prototype/pull/90) | #89 | 4c23b87 | docs: match count is 20 (I wrote 21 in #86) |

README, BUILD_LOG, RESUME (and tools/oracle README/FRAMES) updated in each PR; `npm run check` green before each merge (245 and 246 tests).

## 1. Fractional and large seeds

QB64 source (`qb64/internal/c/libqb.cpp`, `sub_randomize`, ~line 12769): RANDOMIZE takes a double; `m` = high 32 bits of the double, `m ^= m >> 16`, `rnd_seed = ((m & 0xffff) << 8) | (rnd_seed & 0xff)`. `QBasicRng.randomize` already did exactly this for any double, so **no RNG change was needed**; only `parseMoveFile` rejected non-integer seeds. Regex now takes `-?\d+(\.\d+)?`. Exponent notation (`1E+308`) is still rejected by the parser (not needed, TIMER seeds are below 86400).

Oracle proof (1 round, `throw 45 50`, ban-every 4; every frame and events identical, 0 px):
43200.57, 0.5, 86399.99, 12345.678, 3000000000, 4294967296.5, 123456789.123, 2147483648, -43200.57, 0.01, 99999999999, 31337.31337, 65535.99 (13 seeds, 13 identical; the 14th, 1.797E+308, is the unsupported notation above). QB64's `VAL` of the decimal text and JS `Number` gave the same level for all of them.

TIMER form (10 more seeds from `timerSeed()`: 7.307692527770996, 10629.06640625, 23400, 43200, 43200.49609375, 56537.14453125, 68744.890625, 86400, 29288.021484375, 76411.4296875): 10 of 10 identical.

`timerSeed()` form. QB64 `func_timer` (no accuracy argument) rounds seconds to a tick of 1/18.2 s with `qbr` (x87 fistp, half even), divides back and stores the result as a **SINGLE**. The old `timerSeed()` (milliseconds as a double) was a different value, and since RANDOMIZE mixes the high word of the double, it would give another level. A real QB64 program printing TIMER 40 times gave values that `fround(cint(sec*18.2)/18.2)` reproduces 40 of 40 (e.g. 10629.06640625, 10629.12109375, ...). `timerSeed()` now returns that. Note: on main, `timerSeed()` is **not used by the live canvas** (the seed box takes any number; round 2+ uses `nextRoundSeed`); I did not wire it.

Gate: `r_frac_seed` (43200.57), `s_big_seed` (4294967296.5), `t_timer_seed` (10629.06640625).

## 2. Decimal velocity

Source: `Velocity = GetNum#(...)` (line 627), a DOUBLE assigned to an INTEGER. QB64 converts with `qbr_double_to_long` = x87 `fistp` (round to nearest, ties to even; libqb.cpp ~line 105). Port: `toIntegerVelocity` (`src/sim/qb-math.ts`, `cint` plus INTEGER overflow check -32768..32767, a guard only: not tested against the oracle, and GetNum# caps input at 360 so the original cannot reach it), used by `parseMoveFile` and `LiveMatch.throwShot`. The canvas velocity box now passes the typed value (step 0.5) instead of JS `Math.round`.

Oracle: match `q_decimal_velocity` (8 rounds, 15 throws: 55.5, 56.5, 0.5, 1.5, 2.5, 3.5, 199.5, 100.49, 100.51, 54.5, 53.5, 20.5, 21.5, 99.5, 98.5): 1277 frames, 0 px, events identical. Negative control: with `Math.round` instead of `cint` the first divergence is `r1-t2-ban-001` and compare reports 265 event mismatches, so the match does discriminate half-even from half-up. In the gate.

## 3. ZmPad

`ZmPad$` now pads to at least `w` digits and never cuts. `cg13_002` (`gen-matches --seed 13 --first 2 --count 1 --edge`) re-captured at ban-every 1: 6102 frames, all 0 px, events identical, no missing frames (campaign 2 had 21 diff and 21 missing).

## 4. Gate p_x87_corners

Fresh oracle capture (841 frames, 0 px, events identical) and `src/demo/__fixtures__/oracle-p_x87_corners.hashes`; the gate now lists 20 matches (the 15 old, `p_x87_corners`, `q_decimal_velocity`, `r_frac_seed`, `s_big_seed`, `t_timer_seed`).

## 5. Campaign 3 games

`gen-matches --edge --frac` (new `--frac` flag, own random stream `fr`; with the flag off the code path draws nothing from it). Byte-for-byte check against the pre-change generator: 36 files (campaign 1 seeds 1, 2; campaign 2 seeds 11 to 14, 6 each) identical. Unit test added.

| Run (edge + frac) | Games | ban-every | Frames | Identical | Event mismatches |
|---|---|---|---|---|---|
| seed 31 | 12 | 1 | 10,596 | 12 | 0 |
| seed 32 | 12 | 1 | 14,807 | 12 | 0 |
| seed 33 | 12 | 3 | 11,998 | 12 | 0 |
| seed 34 | 10 | 1 | 9,245 | 10 | 0 |
| **Total** | **46** | 1 on 34 games | **46,646** | **46** | **0** |

Coverage: 555 throws, 161 with a decimal velocity, 111 fractional round seeds (TIMER form, x.5, 1 to 6 decimals, negative), 17 round seeds above 2^32 with a fraction. Summaries: `evidence/campaign/3{1,2,3,4}/summary.md` in the worktree (removed with it; the numbers above are copied from them).

## Divergences

None. Port and oracle matched on every pixel and event in every capture above.

## Not covered / limits

- Exponent seeds (`1E+308`) rejected by the parser; velocity overflow (> 32767) throws in the port as a guard (move files only; GetNum# clears anything above 360, so the original cannot reach it).
- `timerSeed()` form was verified on 40 readings of QB64's TIMER, not against a DOS QBasic TIMER; the original on DOS also uses 1/18.2 s ticks as SINGLE (not run).
- Frame hashes (gate) instead of frames are committed, as before.
