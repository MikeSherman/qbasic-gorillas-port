# Whole-game campaign 2 (edge values): QB64 oracle vs port

Issue [#83](https://github.com/MikeSherman/gorillas-port-unattended-prototype/issues/83), PR [#84](https://github.com/MikeSherman/gorillas-port-unattended-prototype/pull/84). Base: origin/main e93a714 (rebased on 9116a41 for the PR). Run in clean worktrees; two runners in parallel (two checkouts, because `gorilla_match.exe` is shared inside one checkout); free memory stayed above 3 GB.

## Result

| Run | Games | ban-every | Frames | Identical | Event mismatches |
|---|---|---|---|---|---|
| seed 11 | 36 | 1 | 24,973 | 36 | 0 |
| seed 12 | 36 | 3 | 28,553 | 36 | 0 |
| seed 13 | 24 | 1 | 43,597 | 23 | 63 (1 game, harness artifact, see D1) |
| seed 14 | 24 | 5 | 13,853 | 24 | 0 |
| `p_x87_corners` (hand-written) | 1 | 1 | 841 | 1 | 0 |
| **Total** | **121** | 1 (61 games), 3, 5 | **111,817** | **120 + D1 explained** | |

Ban-every 1 on 61 games (required: 20). The port itself had **no divergence**: every pixel and event that could be paired matched.

## Divergences

**D1. cg13_002, first frame `r5-t1-ban-000`: oracle frame-name wrap, not a port difference.**
Gravity 0.5, round 5 throw 1 (P2, 61.75 deg, velocity 30) flies for more than 100 s of game time, so banana steps reach 1000 and above. The oracle names frames with `ZmPad$(step, 3)` = `RIGHT$("000" + n, 3)` (`tools/oracle/make-match-oracle.ps1:109-111`), so step 1000 is written as `ban-000`, overwriting step 0, and so on up to the last step. The port names them `ban-1000`.. so compare reports 21 `diff` frames (ban-000..020, oracle holding the step 1000..1020 pixels) and 21 `missing-oracle` frames. 6,060 of 6,102 frames matched.
Check: re-ran the same game with ban-every 7 (no step collides modulo 1000). The only differences were the names for steps >= 1000; I then compared the oracle's `ban-001/008/015` (= steps 1001/1008/1015) byte for byte with the port's `ban-1001/1008/1015`: 0 differing pixels in all three. Likely fix (not done, outside my files): pad to `MAX(w, LEN)` in `ZmPad$` so the oracle also writes `ban-1000`.
Evidence kept: `evidence/compare/campaign2-cg13_002.compare.json`; the move file is reproducible with `gen-matches --seed 13 --first 2 --count 1 --edge`.

No other divergence. No sim or render code was changed (only an optional `gravity` in `LiveMatch` options, used by the generator).

## Coverage against the review's list (120 generated games, 1,494 throws)

| Review item | Covered | Count |
|---|---|---|
| Gravity <1 | yes | 12 games (0.5) |
| Gravity 1..9.8, decimal | yes | 38 games, 59 games with a decimal gravity (1.62, 3.7, 4.9, 6.25, 12.5, 15.5) |
| Gravity high | yes | 36 games (>9.8..20: 16, >20 up to 100: 20) |
| Custom names, longer than 10 chars cut | yes | 114 name lines, 41 over 10 chars |
| Rounds 1 | yes | 36 games |
| Rounds >4 | yes | 5: 16, 6: 12, 8: 15 (and 2: 23, 3: 18) |
| Velocity 0 / 1 | yes | 25 / 21 throws |
| Velocity >200 | yes | 194 throws (201..1000) |
| Decimal angles .25 / .5 / .75 | yes | 359 throws |
| Decimal angles .333 etc. | yes | 132 throws |
| Angles 0, 90, 180, 270 | yes, few | 6, 13, 16, 5 throws (360: 18) |
| Angles >180 | yes | 46 throws |
| Angles 90..180 | yes | 45 throws |
| Odd banana steps | yes | ban-every 1, 3, 5 (and 7 in the D1 check) |
| x87 cos/sin at 0/90/180/270 with high velocity | yes | `p_x87_corners` (0/90/180/270/360 and 89.9, 90.1, 269.9, 270.1, 0.25, 359.667 at velocity 200..1000; 841 frames, 0 px, events identical) plus the generator's extreme throws |
| Seeds: 0, negative, large | yes | 0: 58, negative: 150, >32767 up to 2,147,483,646: 79 |
| **Fractional seeds (RANDOMIZE TIMER like 43200.57)** | **no** | port move-file parser takes integers only (`/^round(?:\s+seed)?\s+(-?\d+)$/`) |
| **Decimal velocity (CINT path, e.g. 55.5)** | **no** | port parser rejects non-integers; the oracle would round via INTEGER assignment |
| Seeds above 2^31 | no | not generated; the original's RANDOMIZE takes a double, untested |

Not covered by design (listed in the task): fractional seeds and decimal velocity are rejected by `parseMoveFile` (`src/demo/match-frames.ts`); I did not widen it.

## Files

- `src/tools/gen-matches.ts` (`--edge`, off = campaign-1 files byte for byte, tested), `src/tools/gen-matches.test.ts`
- `tools/campaign/run-campaign.ps1` (`-Edge`, `banEvery` in each summary row), `tools/campaign/coverage.mjs` (new)
- `tools/oracle/matches/p_x87_corners.txt` (new; not added to the drift-gate test, which another chat owns)
- `src/render/live-match.ts` (optional `gravity` option, 4 lines)
- README campaign note, BUILD_LOG entry.

Reproduce: `powershell -File tools\campaign\run-campaign.ps1 -Seed 11 -Count 36 -BanEvery 1 -Edge` (seeds 12, 13, 14 as in the table; 12 with `-BanEvery 3`, 14 with `-BanEvery 5`, 13 and 14 `-Count 24`).
