# Whole-game campaign under the qbasic target (real QBasic 1.1 in DOSBox-X vs the port)

Date 2026-11-27. Issue #133. Tools: `tools/campaign/run-campaign.ps1 -Target qbasic`, `tools/dos/run-dos-oracle.ps1 -MoveFile`, `tools/campaign/analyze-events.mjs`. Report only: no port code was changed.

## Result

| | |
|---|---|
| games played to GAME OVER | 159 (11 runs, seeds 101, 111 to 118, 121, 122) |
| frames compared pixel by pixel | 119,282 |
| frames at 0 differing pixels | **119,282** (100%) |
| frames that differ, or exist on one side only | 0 / 0 / 0 |
| games with identical events | 0 of 159 (every game has banana and flight-end impact bits that differ, see below) |
| event mismatches | 42,349: 40,969 banana x/y and 1,380 flight-end impact x/y, no other field (round, throw, player, wind, gorillas, rot, score, end) |
| largest coordinate difference | 1.7e-4 px (banana), 2.3e-4 px (impact) |
| pixel consequences of those differences | none: no banana, impact, explosion or gorilla pixel differs in any frame |

The original side is real QBasic 1.1 (`evidence/dos/QBASIC.EXE`, MS-DOS 6.22 under DOSBox-X 2026.10.01, `docs/dos/dosbox-x.pinned.conf`), patched by `tools/dos/make-dos-oracle.ps1` (frames dumped as bit planes). The port side is `match-frames --target qbasic`. `summary.md` calls every game `diverged` because the runner marks a game that has any event mismatch that way; all 159 are pixel-identical.

## Every difference and its cause

All differences are in the exact bits of the banana path (`xHex`/`yHex` of `ban-*` and `flightend` events). One family, three layers, all in how QBasic evaluates floating-point:

1. **`t# = t# + .1` uses a SINGLE constant in QBasic.** The port (and QB64) add the double 0.1. This is the probe finding of issue #108 (`qbasic-dos-probes.md`, 3.3 finding 1). Throwaway test in a scratch copy (not committed): `t += Math.fround(0.1)` in `src/sim/play-shot.ts` made banana x bit-identical on cg101_003 (first mismatch moved from `r1-t1-ban-001` to later steps).
2. **The literal `9.8` (`IF gravity# = 0 THEN gravity# = 9.8`) is SINGLE in QBasic**, so the default gravity is 9.80000019... in the original. Same scratch test with `a.gravity ?? Math.fround(9.8)` made banana y of `ban-001` and `ban-002` bit-identical. Games with typed gravity (VAL, a double) do not have this part.
3. **1-ULP differences from the x87 extended-precision intermediates** (probe finding 4: `m#/180*pi#` keeps 80 bits in QBasic's emulated x87; the port follows QB64's rounding). After 1 and 2 were patched in the scratch copy, cg101_003 still had 277 mismatches of 1 ULP (largest 3.1e-13 px, first at `r1-t1-ban-003`), against 397 mismatches up to 8.5e-5 px before. Not fixed.

Why no pixel moves: the shot plots at the nearest pixel, and the differences are at most 2.3e-4 px. A pixel would flip only if a coordinate lay within that distance of a .5 boundary; in 42,349 differing positions none did. A flip is possible in principle (a coordinate within 2.3e-4 px of a .5 boundary) and was not seen in 42,349 differing positions.

Fixed in the capture tooling (not port code), found in the pilot: the DOS events file carried an internal `file` key (every event mismatched) and QBasic prints a DOUBLE differently from QB64 in the last digit (15-digit fallback), so `tools/dos/dos-frames-to-attr.mjs` now drops `file` and writes `x`,`y` from the exact `xHex`,`yHex` with the port's `num16` rule. The 159 games were re-compared after that fix.

## Coverage (159 games, from `tools/campaign/coverage.mjs`, `docs/campaigns/qbasic/coverage.txt`)

| dimension | count |
|---|---|
| games with gravity 1..9.8 / <1 / >9.8..20 / >20 / decimal | 30 / 2 / 16 / 30 / 43 |
| games with 1 / 2 / 3 / 5 / 6 / 8 / default rounds | 34 / 10 / 16 / 19 / 15 / 14 / 51 |
| custom names / names longer than 10 | 108 / 38 |
| round seeds 0 / 1..32767 / above 32767 / negative / fractional / above 2^32 | 68 / 164 / 175 / 139 / 143 / 19 |
| throws | 1,390 |
| angle 0 / 90 / 180 / 270 / 360 | 7 / 6 / 6 / 3 / 4 |
| angle .25/.5/.75 decimals / other decimals / 90..180 / above 180 | 264 / 89 / 43 / 26 |
| velocity 0 / 1 / above 200 / decimal | 15 / 18 / 128 / 187 |
| runs at ban-every 1 / 2 / 3 | 6 / 4 / 1 (seed 101 is 3 games, seed 122 is 12) |
| stress values outside the original's input range (seed outside 0..86400, velocity above 360) | 129 games contain them (244 seeds, 49 throws) |

Run settings are in the table in `docs/campaigns/README.md` and the per-game rows in `docs/campaigns/qbasic/seed<N>.summary.jsonl`.

## Not covered

- The 486-game scale of the QB64 campaigns (320 + 120 + 46) (159 here; the queue was stopped at the time budget, the last run has 12 of 16 games).
- Typed input handling and the front screens (the harness feeds throws from a move file).
- Anything with sound or timing; the browser UI.
- Stress values (velocity above 360, seeds outside 0..86400) are physics stress, not real play, as in the QB64 campaigns.
- Repeatability of a second DOS capture of the same game (two scripted matches were byte-identical in issue #111).
- The scratch experiment in cause 1 to 3 was run on one game (cg101_003), not on all 159.

PR: see the PR for issue #133.

