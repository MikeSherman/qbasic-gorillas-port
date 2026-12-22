# Mid-game frame names and move file (shared contract)

Both the oracle (`tools/oracle`, original GORILLA.BAS under QB64) and the port emit frames under ONE naming scheme, so `npm run compare` can pair them. Do not rename frames or change the move-file format without changing both sides.

Name pattern: `<match>-r<R>-t<T>-<kind>[-<idx>]`, where R = round (1..), T = throw number inside the round (1..), idx = zero-padded counter. Round-level frames have no `t<T>` part (`r<R>-open`, `r<R>-final`).

- The oracle writes `oracle-<match>-<frame>.attr` (640x350 bytes, POINT attribute per pixel, row-major) and `.png`, plus `oracle-<match>-events.json` and `oracle-<match>.pal`.
- The port writes `scene-<match>-<frame>.attr` under `--target qb64` and `scene-qbasic-<match>-<frame>.attr` under qbasic (the default); compare pairs them by the part after the prefix.

Line numbers are 1-based lines of the ORIGINAL GORILLA.BAS before any oracle edit.

| Frame name | Original hook (source line, after the statement) | Note |
|---|---|---|
| `r<R>-open` | after 1747 `DoSun SUNHAPPY` (HUD printed as in make-oracle) | matched at 0 px for round 1. Round 2+ needs explicit per-round seeds |
| `r<R>-t<T>-pose` | after 1865 `PUT ... GorL/GorR, PSET` | before PLAY and Rest .1. The input erase (641-651) is applied: no prompt text in frame |
| `r<R>-t<T>-armsdown` | after 1881 `PUT GorD&, PSET` | |
| `r<R>-t<T>-ban-<S>` | after 2025 `CALL DrawBan(x#, y#, rot, TRUE)` | S = round(t# * 10), zero-padded to 3, drawn steps only. Every k-th step (capture option, default 1) |
| `r<R>-t<T>-top-<S>` | after 2041 `END IF` | only with the `top` option (`capture-match.mjs --top`, `match-frames --top`): an on-screen step with y# <= 0. The erase at the top of the step has run, nothing is drawn: the board without the banana. S = round(t# * 10), every k-th step |
| `r<R>-t<T>-flightend` | after 2051 `LOOP` | state after the final erase and before the explosion |
| `r<R>-t<T>-sun-shock` | after 1999 `DoSun SUNSHOCK` | once per shot |
| `r<R>-t<T>-exp-e<NN>` | after 555 `CIRCLE ... ExplosionColor` | NN = c# * 2 (0..14) |
| `r<R>-t<T>-exp-c<NN>` | after 561 `CIRCLE ... BACKATTR` | NN = c# * 2, counting down 14..0 |
| `r<R>-t<T>-crater` | after 569 `NEXT c#`, back in PlotShot (2057) | final crater |
| `r<R>-t<T>-gx1-<NN>` | after 971 `LINE` (loop of 8 * SclX# = 16) | gorilla explosion phase 1 |
| `r<R>-t<T>-gx2-<NN>` | after 981 `CIRCLE` (loop of 32) | phase 2 |
| `r<R>-t<T>-gx3-<NN>` | after 989 `CIRCLE ... BACKATTR` (loop 48 to 1) | phase 3 (leaves a radius-48 hole) |
| `r<R>-t<T>-gx-end` | after 999 | |
| `r<R>-t<T>-dance-<N><L/R>` | after 2285 and 2291 (4 loops x 2 poses) | PUT GorL/GorR PSET at the WINNER's GorillaX/Y |
| `r<R>-t<T>-sun-reset` | after 1777 (`IF SunHit THEN DoSun SUNHAPPY`) | only if the sun was shocked |
| `r<R>-final` | before 1785 `SLEEP 1` | board at the end of the round (after the dance) |
| `r<R>-gameover` | after 1787 `NEXT i`, before 1791 `SCREEN 0` | only after the last of NumGames rounds. Same board as `r<R>-final`; its event carries `final: {scores: [s1, s2], names: [n1, n2]}` (the GAME OVER screen data) |

## Move file

Plain text, no JSON (QB64 parsing). Read by both sides, one format:

```
match <name>
round seed <number>     # one per round, in order; fractional and above 2^32 are fine (RANDOMIZE takes a double)
throw <angle> <velocity>   # velocity may be decimal: rounded to the INTEGER half-to-even (55.5 -> 56, 56.5 -> 56), as QB64 does
gravity <n>             # optional, > 0, GetInputs' gravity# (default 9.8); one per file
name1 <text>            # optional, GetInputs' Player1$ (LEFT$ 10; absent or empty = "Player 1"); name2 likewise
rounds <n>              # optional, NumGames (default = number of `round seed` lines; n must not exceed them)
```

Angle is the player's entered angle (player 2 is mirrored by DoShot at 631-635, as in the port). Integers only for velocity (the original's `Velocity` is an INTEGER; the oracle uses velocity >= 2 only).

Throws are one global queue in play order; a `round` line starts a new round (the original's `J` turn order carries across rounds, so round 2 opens with the opponent of the last thrower). `#` starts a comment.

## Events JSON

`oracle-<match>-events.json`: per frame `frame`, `round`, `throw`, `player`, `wind`, `gorillas` ([[x,y],[x,y]], PUT top-left), and for `ban-*` frames `step`, `banana` {x, y, rot, xHex, yHex}. `xHex`/`yHex` are the 8 bytes of the QB64 DOUBLE (little-endian hex), for exact comparison. Other indexed frames carry `idx`.

## Notes from building the oracle side

(see `evidence/compare/r1a-oracle-match.md`, local only, for the run; corrections to the table are listed here as they are found)

- `ban-<S>` frames are skipped while the banana is inside the sun (ShotInSun), so S can jump (e.g. ban-021 then ban-103).
- `ban-<S>` S counts from t = 0: `ban-000` is the first drawn banana, at (gorilla x [+25 for player 2], gorilla y - 7).
- `flightend` events also carry `impact` {x, y, xHex, yHex}: the last computed banana position (the one that hit, or left the screen).
- `r<R>-open` for round 2+ is NOT the scene a fresh run of the same seed gives: RANDOMIZE keeps RNG state from the previous round (c_hit_round2: seed 7 as round 2 differs from seed 7 as round 1).
- The oracle sets `gravity# = 9.8` itself (GetInputs, which sets it, is skipped).
- `gx1/gx2/gx3` indices are the loop counter `i` (1..16, 1..32, 48..1); `dance-<N>` is the loop counter (1..4).
- Scoring (j_selfhit_2rounds): after a self-hit the OPPONENT scores. DoShot's `PlayerNum = 3 - PlayerNum` (667) writes through to the caller's `Tosser` (by reference), so `UpdateScores(TotalWins(), Tosser, Hit)` (1781) credits the dancer. `r2-open` shows `0>Score<1` after a P1 self-hit.
- Gravity and edge inputs (l_gravity5, m_gravity20, n_vel01_decimal): `gravity <n>` is set after GetInputs' default; velocity 0 and 1 and decimal angles (e.g. 33.333, 71.5; P2 mirrors to 180 - angle) are valid in a move file. The port matched the oracle on all three with no physics change.
- Names, rounds and game over (o_names_rounds): 'Alexandria the Great' is cut to 'Alexandria'; with `rounds 2` the third `round seed` is never played and `r2-gameover` ends the run with scores [1,1]. Every capture made before this addition lacks the `r<R>-gameover` frame; re-capture it.

Stress values: velocity > 360 and round seeds < 0 or >= 86400 are impossible in the original (GetNum# rejects > 360; RANDOMIZE (TIMER) is 0..86400). The oracle takes them, so a move file may use them as physics stress; parseMoveFile lists them in stress, match-frames prints a "stress" line and --strict rejects them.
