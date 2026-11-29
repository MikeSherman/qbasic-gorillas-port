# Whole-game campaign

PR: https://github.com/MikeSherman/gorillas-port-unattended-prototype/pull/80 (squash-merged, sha e93a7147cf9ca767103a1c93263c274187c09a8d), issue #79.

## Result in one paragraph
320 random whole games (4 campaign seeds, 984 rounds, 2507 throws, about 194,000 compared frames per pass) were played in the QB64 oracle and the port and compared frame by frame.
- **Before the G9 fix** (tree at e36b4a2): 203 identical, 117 with event mismatches, 1 with pixel differences.
- **On current main** (fcf42d2, includes G9 PR #70): all 320 identical (about 194,000 frames at 0 px, 0 event mismatches, 0 oracle errors after one retry in the first pass).
No open divergence remains from this campaign.

## How to run
```
powershell -File tools\campaign\run-campaign.ps1 -Seed 1 -Count 60 [-BanEvery 2] [-MinFreeMB 1024] [-RetryErrors]
node tools/campaign/analyze.mjs evidence/campaign/1 evidence/campaign/2   # classify event mismatches of diverged games
```
Needs qb64\qb64.exe and evidence\oracle\GORILLA.BAS. Output in evidence\campaign\<seed>\ (moves\, summary.jsonl, summary.md). Resumable, one match at a time per runner; two runners with different -Seed side by side worked at about 4 GB free (each game takes about 20 s: oracle 5 to 8 s, png conversion, compare). Frames of identical games are deleted after the compare; diverged games keep frames, diff PNGs and <match>.compare.json.
Generator: 
pm run gen-matches -- --seed S --count N --out dir (same seed and index give the same file).

## Summary tables
Per-seed tables are next to this file: summary-before-fix-seed<N>.md (all 320 games, before) and summary-after-seed<N>.md (all 320, after).

| pass | seed | games | identical | frames compared | frames at 0 px |
|---|---|---|---|---|---|
| before | 1 | 60 | 39 | 36590 | 36590 |
| before | 2 | 60 | 36 | 36882 | 36876 |
| before | 3 | 100 | 63 | 60019 | 60019 |
| before | 4 | 100 | 65 | 60866 | 60866 |
| after | 1 | 60 | 60 | 36650 | 36650 |
| after | 2 | 60 | 60 | 36942 | 36942 |
| after | 3 | 100 | 100 | 60119 | 60119 |
| after | 4 | 100 | 100 | 60966 | 60966 |

## Divergences before the G9 fix (tree e36b4a2)
Classes (117 games):
1. **Banana x/y off by ULPs, pixels identical: 116 games.** Max ULP distance: <=1 in 39, 2 to 4 in 42, 5 to 64 in 20, over 64 in 16 (error grows along the flight to about 1e-13, up to 1024 ULP). Not tied to wind sign (neg 48, pos 64, zero 5 for the first mismatching throw), round (1: 52, 2: 29, 3: 24, 4: 12) or player (P1 71, P2 46). One throw per game usually mismatches, so it depends on (angle, velocity, wind) values, not on game state. This is what G9 (PR #70, x87-style cos/sin) fixed: the same 320 games are 0 mismatches after it. Best guess for cause (confirmed by the fix): QB64 COS/SIN of the angle in x87 extended precision vs the port's double math.
2. **lightend impact point differs: 9 games** (cg2_018, cg3_012, cg3_033, cg3_034, cg3_097, cg4_040, cg4_041, cg4_066, cg4_097). The impact reads the last banana position, so it is the same ULP cause on a shot that ends in a hit or a leave.
3. **Pixel difference: 1 game, cg2_019** (seed 2087617318, throw 1: 39 25, wind -1, P1). First diverging frame 1-t1-exp-e09; frames exp-e09, e11, e13, c13, c11, c09 each differ by 2 px in region "other" (explosion circle edge). The banana already differs by 1 to 4 ULP from 1-t1-ban-006, so the explosion centre/radius rounding landed on the other side of a pixel. Same root cause as class 1; passes on current main.

| match | first mismatch frame | event mismatches | max ULP | wind | thrower | frames with pixel diffs |
|---|---|---|---|---|---|---|
| cg1_001 | r1-t2-ban-008 | 36 | 16 | -1 | P2 | 0 |
| cg1_002 | r3-t1-ban-008 | 19 | 256 | -5 | P1 | 0 |
| cg1_006 | r4-t5-ban-006 | 4 | 1 | 4 | P2 | 0 |
| cg1_007 | r2-t3-ban-028 | 19 | 2 | 4 | P2 | 0 |
| cg1_012 | r3-t1-ban-018 | 3 | 256 | -1 | P2 | 0 |
| cg1_015 | r1-t2-ban-006 | 19 | 1 | 6 | P2 | 0 |
| cg1_019 | r3-t1-ban-012 | 2 | 1 | 9 | P1 | 0 |
| cg1_024 | r1-t7-ban-006 | 18 | 64 | -8 | P1 | 0 |
| cg1_025 | r4-t3-ban-022 | 18 | 1 | 5 | P2 | 0 |
| cg1_026 | r3-t1-ban-002 | 33 | 2 | 4 | P1 | 0 |
| cg1_027 | r2-t3-ban-014 | 12 | 8 | -9 | P2 | 0 |
| cg1_036 | r1-t2-ban-014 | 4 | 1 | 7 | P2 | 0 |
| cg1_037 | r3-t2-ban-008 | 38 | 16 | -3 | P2 | 0 |
| cg1_040 | r1-t1-ban-008 | 1 | 4 | 6 | P1 | 0 |
| cg1_041 | r4-t5-ban-010 | 34 | 2 | -2 | P1 | 0 |
| cg1_044 | r1-t1-ban-002 | 9 | 2 | -3 | P1 | 0 |
| cg1_046 | r2-t1-ban-022 | 70 | 2 | 7 | P2 | 0 |
| cg1_049 | r3-t2-ban-004 | 42 | 2 | 5 | P1 | 0 |
| cg1_050 | r1-t1-ban-006 | 33 | 2 | 5 | P1 | 0 |
| cg1_051 | r1-t1-ban-014 | 8 | 1 | -9 | P1 | 0 |
| cg1_060 | r1-t1-ban-010 | 4 | 1 | 1 | P1 | 0 |
| cg2_001 | r3-t6-ban-010 | 2 | 1 | -4 | P1 | 0 |
| cg2_002 | r2-t1-ban-012 | 23 | 8 | -1 | P2 | 0 |
| cg2_003 | r2-t2-ban-012 | 42 | 256 | -6 | P1 | 0 |
| cg2_006 | r1-t1-ban-008 | 35 | 2 | 5 | P1 | 0 |
| cg2_007 | r4-t1-ban-006 | 16 | 16 | 4 | P1 | 0 |
| cg2_010 | r3-t4-ban-006 | 28 | 2 | -2 | P1 | 0 |
| cg2_012 | r1-t5-ban-010 | 46 | 2 | -2 | P1 | 0 |
| cg2_018 | r3-t5-flightend | 5 | 1 | 2 | P2 | 0 |
| cg2_019 | r1-t1-ban-006 | 22 | 4 | -1 | P1 | 6 |
| cg2_022 | r2-t1-ban-010 | 1 | 1 | 7 | P1 | 0 |
| cg2_031 | r1-t1-ban-014 | 1 | 1 | -3 | P1 | 0 |
| cg2_032 | r1-t2-ban-024 | 9 | 1 | 2 | P2 | 0 |
| cg2_036 | r2-t1-ban-006 | 6 | 2 | 5 | P1 | 0 |
| cg2_038 | r3-t2-ban-002 | 22 | 128 | -2 | P1 | 0 |
| cg2_041 | r1-t1-ban-014 | 2 | 1 | 3 | P1 | 0 |
| cg2_043 | r1-t2-ban-010 | 14 | 2 | 0 | P2 | 0 |
| cg2_044 | r1-t1-ban-010 | 13 | 1 | -3 | P1 | 0 |
| cg2_045 | r1-t1-ban-010 | 70 | 32 | 0 | P1 | 0 |
| cg2_047 | r2-t6-ban-004 | 7 | 2 | 0 | P1 | 0 |
| cg2_051 | r1-t5-ban-004 | 4 | 1 | 5 | P1 | 0 |
| cg2_052 | r1-t1-ban-002 | 25 | 2 | 3 | P1 | 0 |
| cg2_053 | r4-t7-ban-006 | 35 | 2 | -10 | P1 | 0 |
| cg2_055 | r1-t1-ban-014 | 6 | 1 | 3 | P1 | 0 |
| cg2_060 | r4-t4-ban-004 | 42 | 8 | -2 | P2 | 0 |
| cg3_004 | r1-t4-ban-006 | 7 | 32 | 7 | P2 | 0 |
| cg3_006 | r1-t1-ban-010 | 47 | 8 | -3 | P1 | 0 |
| cg3_008 | r3-t1-ban-008 | 50 | 1024 | -4 | P2 | 0 |
| cg3_011 | r2-t1-ban-004 | 28 | 8 | 4 | P2 | 0 |
| cg3_012 | r1-t2-flightend | 1 | 256 | 2 | P2 | 0 |
| cg3_013 | r1-t1-ban-008 | 8 | 1 | 3 | P1 | 0 |
| cg3_014 | r1-t1-ban-006 | 1 | 1 | -3 | P1 | 0 |
| cg3_025 | r2-t6-ban-012 | 1 | 1 | 1 | P2 | 0 |
| cg3_026 | r3-t1-ban-004 | 8 | 16 | 2 | P1 | 0 |
| cg3_029 | r2-t2-ban-008 | 19 | 2 | 5 | P2 | 0 |
| cg3_033 | r1-t1-flightend | 1 | 1 | -5 | P1 | 0 |
| cg3_034 | r2-t5-flightend | 1 | 512 | -3 | P2 | 0 |
| cg3_038 | r1-t1-ban-008 | 7 | 1 | 3 | P1 | 0 |
| cg3_039 | r1-t1-ban-004 | 26 | 2 | 3 | P1 | 0 |
| cg3_042 | r1-t5-ban-004 | 65 | 1024 | 0 | P1 | 0 |
| cg3_045 | r4-t1-ban-006 | 1 | 1 | 2 | P2 | 0 |
| cg3_046 | r4-t1-ban-010 | 31 | 2 | 5 | P1 | 0 |
| cg3_047 | r1-t1-ban-006 | 5 | 1 | 1 | P1 | 0 |
| cg3_048 | r1-t2-ban-024 | 10 | 1 | -10 | P2 | 0 |
| cg3_051 | r4-t3-ban-034 | 7 | 1 | 2 | P2 | 0 |
| cg3_058 | r2-t6-ban-006 | 2 | 1 | -3 | P1 | 0 |
| cg3_059 | r1-t1-ban-010 | 38 | 4 | -7 | P1 | 0 |
| cg3_061 | r4-t2-ban-006 | 8 | 1 | 2 | P1 | 0 |
| cg3_064 | r1-t1-ban-008 | 37 | 128 | 5 | P1 | 0 |
| cg3_065 | r3-t2-ban-010 | 40 | 4 | -4 | P2 | 0 |
| cg3_066 | r1-t4-ban-010 | 14 | 1 | -1 | P2 | 0 |
| cg3_068 | r1-t1-ban-012 | 49 | 4 | 1 | P1 | 0 |
| cg3_071 | r4-t3-ban-002 | 30 | 4096 | -2 | P2 | 0 |
| cg3_078 | r1-t1-ban-010 | 31 | 8 | 5 | P1 | 0 |
| cg3_079 | r1-t1-ban-016 | 25 | 2 | 3 | P1 | 0 |
| cg3_081 | r4-t1-ban-012 | 16 | 1 | -2 | P1 | 0 |
| cg3_088 | r1-t1-ban-002 | 8 | 2 | 4 | P1 | 0 |
| cg3_091 | r1-t1-ban-016 | 15 | 2 | 1 | P1 | 0 |
| cg3_093 | r2-t2-ban-004 | 7 | 32 | 5 | P1 | 0 |
| cg3_097 | r1-t1-flightend | 11 | 1 | 10 | P1 | 0 |
| cg3_098 | r3-t3-ban-106 | 14 | 1 | 11 | P2 | 0 |
| cg3_100 | r2-t3-ban-012 | 18 | 8 | 3 | P2 | 0 |
| cg4_002 | r1-t2-ban-008 | 46 | 2 | 4 | P2 | 0 |
| cg4_004 | r2-t2-ban-018 | 35 | 4 | -5 | P2 | 0 |
| cg4_008 | r1-t3-ban-002 | 40 | 2 | -8 | P1 | 0 |
| cg4_011 | r1-t2-ban-002 | 27 | 16 | 1 | P2 | 0 |
| cg4_012 | r3-t2-ban-018 | 39 | 4 | 11 | P1 | 0 |
| cg4_015 | r2-t1-ban-012 | 17 | 1 | 2 | P2 | 0 |
| cg4_017 | r3-t1-ban-006 | 36 | 4 | -5 | P1 | 0 |
| cg4_020 | r3-t4-ban-012 | 1 | 1 | -8 | P2 | 0 |
| cg4_021 | r1-t3-ban-008 | 24 | 1 | 1 | P1 | 0 |
| cg4_024 | r1-t5-ban-006 | 36 | 2 | -8 | P1 | 0 |
| cg4_031 | r2-t1-ban-002 | 37 | 4 | 9 | P2 | 0 |
| cg4_032 | r1-t2-ban-098 | 16 | 2 | 5 | P2 | 0 |
| cg4_035 | r2-t3-ban-010 | 5 | 1 | -8 | P1 | 0 |
| cg4_040 | r3-t1-flightend | 1 | 1024 | -1 | P2 | 0 |
| cg4_041 | r2-t2-flightend | 3 | 256 | -3 | P2 | 0 |
| cg4_046 | r3-t1-ban-008 | 1 | 1 | 5 | P1 | 0 |
| cg4_054 | r3-t2-ban-122 | 10 | 2 | 11 | P2 | 0 |
| cg4_055 | r2-t7-ban-010 | 21 | 2 | -1 | P1 | 0 |
| cg4_061 | r2-t1-ban-016 | 2 | 1 | 1 | P1 | 0 |
| cg4_066 | r1-t1-flightend | 1 | 1 | -3 | P1 | 0 |
| cg4_067 | r3-t1-ban-002 | 15 | 2 | 13 | P1 | 0 |
| cg4_068 | r2-t4-ban-002 | 4 | 64 | -2 | P1 | 0 |
| cg4_072 | r2-t1-ban-018 | 4 | 256 | -9 | P2 | 0 |
| cg4_075 | r3-t1-ban-012 | 40 | 32 | -9 | P1 | 0 |
| cg4_076 | r2-t2-ban-002 | 38 | 2 | 4 | P1 | 0 |
| cg4_080 | r2-t1-ban-008 | 47 | 32 | 2 | P1 | 0 |
| cg4_084 | r3-t2-ban-012 | 23 | 1024 | 0 | P2 | 0 |
| cg4_085 | r2-t2-ban-012 | 31 | 2 | 3 | P1 | 0 |
| cg4_088 | r2-t3-ban-004 | 25 | 4 | -2 | P2 | 0 |
| cg4_091 | r1-t1-ban-006 | 4 | 16 | -6 | P1 | 0 |
| cg4_092 | r1-t7-ban-004 | 28 | 2 | 3 | P1 | 0 |
| cg4_093 | r3-t4-ban-012 | 33 | 1024 | 12 | P2 | 0 |
| cg4_097 | r2-t1-flightend | 1 | 128 | -13 | P2 | 0 |
| cg4_099 | r1-t2-ban-036 | 18 | 2 | 12 | P2 | 0 |
| cg4_100 | r1-t3-ban-008 | 2 | 1 | 3 | P1 | 0 |

Repro move files for every game of the first pass are in moves-<seed>\ (same names). nalysis-before-fix.jsonl has the classification data.

## One oracle failure
cg1_045: oracle-error (the oracle exe produced no output and hit capture-match's 15 min timeout, cost 15 min). Retrying it passed (468 frames, 0 px), and running its exact move file by hand twice (banevery 2 and 4) also passed, so it is not reproducible. It happened while a second runner was active. Not diagnosed; use -RetryErrors.

## Not covered
- Only what the oracle supports at the time of the run: default names, integer velocity >= 2 (the oracle chat has since added velocity 0/1, decimal angles, gravity 5 and 20, names and rounds; the generator does not use them yet), explicit per-round seeds (the original uses TIMER).
- Style mix is fixed weights; "off-screen" is a requested style, not a counted result (the throws count 'offscreen-style' 269 requested). No coverage-driven generation, so rare cases (a banana leaving the top and returning, self-hit in round 2+ with specific scores, a game that ends on a 4th round tie) are only hit by chance. Match length is 2 to 4 rounds, never NumGames 5+.
- --ban-every 2 was used, so odd banana steps were not frame-compared (the events JSON still carries every second step and the impact point, and explosions and craters are compared in full).
- Oracle is QB64 only; real QBasic under DOSBox not compared. Text screens (intro, name prompts, game over) and sound not covered.
- Port is compared as a whole match-frames replay, not through the browser's LiveMatch path (it is covered by live-match.test.ts).
- Oracle features that would help: a hook per throw-input frame (the prompt typing), a text-mode game-over screen hook, and a TIMER-seed mode; none needed for this campaign.
