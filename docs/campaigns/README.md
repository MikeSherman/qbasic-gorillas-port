# Whole-game campaigns: how to reproduce them

Each campaign plays random whole games in the QB64 oracle and the port and compares them frame by frame
(`tools/campaign/run-campaign.ps1`). The move files are deterministic: the same generator arguments
write the same files (`src/tools/gen-matches.ts`, covered by `gen-matches.test.ts`). The run needs
`qb64\qb64.exe` and `evidence\oracle\GORILLA.BAS` (see `tools/oracle/README.md`).

Command shape (Windows PowerShell 5.1): `powershell -File tools\campaign\run-campaign.ps1 -Seed <S> -Count <N> -BanEvery <K> [-Edge] [-Frac]`.
Output goes to `evidence\campaign\<S>\` (gitignored): `moves\`, `summary.jsonl`, `summary.md`.

| campaign | seed | games | -BanEvery | flags | frames compared | result |
|---|---|---|---|---|---|---|
| 1 | 1 | 60 | 2 | | 36,650 | 60 identical after the G9 fix (39 before) |
| 1 | 2 | 60 | 2 | | 36,942 | 60 identical (36 before) |
| 1 | 3 | 100 | 2 | | 60,119 | 100 identical (63 before) |
| 1 | 4 | 100 | 2 | | 60,966 | 100 identical (65 before) |
| 2 | 11 | 36 | 1 | -Edge | 24,973 | 36 identical |
| 2 | 12 | 36 | 3 | -Edge | 28,553 | 36 identical |
| 2 | 13 | 24 | 1 | -Edge | 43,597 | 23 identical; cg13_002 flagged by the `ZmPad$` name wrap, re-run clean after the fix |
| 2 | 14 | 24 | 5 | -Edge | 13,853 | 24 identical |
| 3 | 31 | 12 | 1 | -Edge -Frac | 10,596 | 12 identical |
| 3 | 32 | 12 | 1 | -Edge -Frac | 14,807 | 12 identical |
| 3 | 33 | 12 | 3 | -Edge -Frac | 11,998 | 12 identical |
| 3 | 34 | 10 | 1 | -Edge -Frac | 9,245 | 10 identical |

Stress values: the original cannot produce velocity above 360 (GetNum# rejects it, and has no minus key) or a round seed outside 0..86400 (it only calls RANDOMIZE (TIMER)). The oracle harness bypasses GetNum, so move files may contain them as physics stress; they are not real play. `parseMoveFile` reports them in `stress`, `match-frames` prints "stress, outside the original's input range: ..." and `--strict` rejects them, and `coverage.mjs` tallies them as `STRESS ...`. Campaign 1 (negative and above-86400 seeds), campaign 2 (velocities up to 1000) and campaign 3 (large and negative seeds) include them.

Campaign 1 ran at the default ban-every 2 (`run-campaign.ps1` default; campaigns 2 and 3 used 1 on 60 + 34 games), so odd banana steps were not compared in those 320 games
(the flight-end impact bits and the later frames still were).

## What is committed here

- `summary-before-fix-seed<N>.md` and `summary-after-seed<N>.md`: the per-game tables of campaign 1
  (before and after the G9 x87 cos/sin fix).
- The `summary.jsonl` files of campaigns 2 and 3 were written to `evidence\campaign\<seed>\` in a git
  worktree that was removed afterwards, and no copy survived. The per-game rows cannot be committed.
  What is committed instead is this table (the numbers are copied from the lost `summary.md` files in
  `evidence/compare/whole-game-campaign-2.md` and `campaign-3-leftovers.md`) and the exact arguments above,
  which regenerate the same games. To get the rows back, re-run the commands; each game takes about 20 s.
- `node tools\campaign\coverage.mjs <moves dir>` tallies edge coverage of the regenerated move files
  (fractional seeds, seeds above 2^32 and decimal velocities included).
- The 80 QB64 TIMER readings (two runs, 14522 s and 16772 s, on both sides of 2^14 s) behind `timerSeed()` are committed: `src/sim/__fixtures__/qb64-timer.txt`
  (made by `tools/oracle/timer-readings.bas`, tested in `src/sim/timer-seed.test.ts`).
