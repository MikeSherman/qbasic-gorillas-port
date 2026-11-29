# Feature-gap audit: GORILLA.BAS vs gorillas-port (sound excluded)

> **Snapshot of 2026-11-26, superseded by `BUILD_LOG.md` and `RESUME.md`.** Most rows marked missing here (names, rounds, game over, in-canvas input, the intro screens) are done: gaps G1 to G9 closed and the original-style UI is merged (PR #69). Read it as the gap list at that date, not as the current state.

Date 2026-11-26. Read-only audit. Port read from `origin/main` e09a646 (`git show`), original from a local copy of GORILLA.BAS (not committed). Line numbers are lines of that file as uploaded (it has blank lines between statements; they match FRAMES.md). Docs read: RESUME.md, BUILD_LOG.md, tools/oracle/FRAMES.md, midgame-compare.md, r2-midgame-fixes.md. The `GorillaCanvas.tsx` / `App.tsx` / `player.ts` switch to `playShot` is in flight elsewhere and is not listed as a gap.

Status words: **done-verified** = a committed oracle gate or fixture compares it at 0 px / bit-exact; **done-unverified** = implemented from source, no oracle frame or event covers it; **partial**; **missing**. Class: SIM (belongs on main, headless) or UI (text screens and input, for the UI branch).

## Findings first

1. **Probable scoring bug (SIM, high).** `PlayGame` 1781 calls `UpdateScores(TotalWins(), Tosser, Hit)` with `Hit = TRUE` (-1). `UpdateScores` 2257 tests `Results = HITSELF` (HITSELF = 1), which is never true for -1, so the **thrower always gets the point, even after a self-hit**. The `DoShot` flip (667) only changes who dances. The port gives a self-hit point to the opponent: `game.ts` `finishThrow` (`scorer = victim === thrower ? opponent : thrower`) and `play-shot.ts` `doShot` (`winner = 3 - playerHit`), which `match-frames.ts` line 156 uses for the score. No oracle frame shows it: `d_selfhit` has one round and the score only appears at the next loop's line 1763 print. Needs a 2-round self-hit match (G2).
2. **Round count semantics.** Original plays exactly `NumGames` rounds (`FOR i = 1 TO NumGames`, 1735), not first-to-N. `game.ts` has `rounds` (default 3) and `over`, so the logic exists, but there is no input for it, and no game-over screen.
3. **RNG per round.** The original calls `RANDOMIZE (TIMER)` each round (1741), so seeds are unreproducible and the RNG low byte carries. The port's `nextRoundSeed()` (game.ts) is a made-up derivation. The oracle/`match-frames` path takes explicit per-round seeds and carries state (verified, `c_hit_round2`, `g_negwind_3rounds`). A real game needs a TIMER-like seed source; that is a policy choice, not a parity gap.
4. Open from midgame-compare: `g_negwind_3rounds` round 2 differs by 1 ULP in banana x (61 event mismatches, 0 px). Cause not investigated (likely arithmetic order with the carried wind, or QB64 `Wind / 5` with a negative or changed wind value). SIM, item G9.
5. **P2 prompt column.** Original P2 prompt is at column 66 (603: `LocateCol = 66`; "Angle:" at 66, value at 73; "Velocity:" value at 76). `hud.ts` uses `TEXT_COLS - 13` = 67. Probably off by one. UI, item U3.

## 1. Feature table

| # | Feature | Source lines | Port status | Port location | Oracle-verified |
|---|---|---|---|---|---|
| 1 | Startup: NumLock POKE, DEF SEG | 177-189, 233-238 | n/a (DOS hardware) | none needed | n/a |
| 2 | InitVars: mode probe (SCREEN 9, PALETTE 4,0 check, fallback CGA) | 281-332 | EGA only, hardcoded 640x350 | `src/render/scene.ts`, `play-shot.ts` consts | n/a. CGA (Mode 1, 320x200, Scl scaling, CGABanana, MachSpeed*1.3) is out of scope |
| 3 | Banana sprites (EGABanana data) | 255-277, 303-317 | done-verified | `src/render/banana.ts` (`BANANAS`, `decodeGetArray`) | yes: every ban-* frame, 9 matches |
| 4 | CalcDelay / MachSpeed / Rest | 489-505, 2079 | replaced by `STEP_HZ=50` | `src/render/loop.ts` | n/a (timing, by design). Fixed delays are not modelled (see 31) |
| 5 | Center / text helpers, 80x25 text | 521 | done-unverified | `src/render/hud.ts` `centerCol`, `stampText` (8x14 font) | partly: HUD at 0 px in opening frames |
| 6 | Intro screen: SCREEN 0, title, copyright, 5 text lines, "Press any key" | 1355-1395 | **missing** | none | no hook. See U1 |
| 7 | Intro music | 1391 | sound, excluded | | |
| 8 | SparklePause: red `*` border animation until a key, flushes keys first | 2181-2239 | **missing** | none | no hook. Frame-by-frame animation, see U1 |
| 9 | GetInputs: name 1, name 2 (LINE INPUT, default, LEFT$ 10) | 1015-1051 | **missing**. Names hardcoded 'Player 1/2' in `hudFor` (GorillaCanvas.tsx), `match-frames.ts` | none | no hook. See U2 / G3 |
| 10 | GetInputs: "Play to how many total points" (INPUT, VAL(LEFT$ 2), loop until valid, default 3) | 1055-1067 | partial: `GameConfig.rounds` default 3 | `src/sim/game.ts` | logic untested vs oracle. Input missing (U2) |
| 11 | GetInputs: gravity (INPUT, >0, default 9.8) | 1071-1083 | partial: `GameConfig.gravity`, `DEFAULT_GRAVITY`; `bananaAt` takes `gravity`. `step()` uses it. Not exposed in `match-frames`/move file | `trajectory.ts`, `game.ts`, `play-shot.ts` | no: oracle forces `gravity# = 9.8` (FRAMES.md note). See G1 |
| 12 | GorillaIntro: V/P menu text (rows 16-21), key wait | 1191-1207 | **missing** | none | see U4 |
| 13 | GorillaIntro: SCREEN Mode, SetScreen palette | 1227-1229, 2133-2173 | done-verified (palette) | `src/render/ega-palette.ts` | yes (opening frames, .pal) |
| 14 | GorillaIntro: draws the three gorilla sprites off-screen into GorD/GorL/GorR | 1245-1255 | done-verified (as masks) | `src/render/gorilla-sprite.ts` `gorillaMask` | yes: arms-down 0 px (PR #45); LEFTUP/RIGHTUP via pose/dance frames at 0 px |
| 15 | GorillaIntro "V = View Intro" animation: title, "STARRING: P1 AND P2", two gorillas, 4 pose changes with Rest 1/.3, then 4x dance loop | 1265-1345 | **missing** | none | see U4. Positions: x=278,y=175 (mode 9), left gorilla at x-13, right at x+47 |
| 16 | "P = Play Game" (skip intro); any other key also skips | 1265 (`UCASE$(Char$) = "V"` only) | n/a in port (no menu) | | |
| 17 | Mode choice screen | none in the file (auto-detect only) | n/a | | |
| 18 | PlayGame: round loop `FOR i = 1 TO NumGames`, CLS, `RANDOMIZE (TIMER)` | 1735-1741 | partial: logic in `createGame`/`finishThrow` (`rounds`, `over`); oracle-path loop in `match-frames.ts` `runMatch` | `src/sim/game.ts`, `src/demo/match-frames.ts` | opening frames + RNG carry verified (c_hit_round2, g_negwind). Round-count end not captured |
| 19 | MakeCityScape: skyline, windows, wind (FnRan(10)-5, 1/3 chance extra), arrow | 1411-1647 | done-verified | `src/sim/cityscape.ts`, `src/render/scene.ts` `stampWindArrow` | yes: 11 seeds level-equal, r1-open 0 px in 9 matches (wind from -12 to 12; arrow at `WindLine=Wind*3*2`) |
| 20 | PlaceGorillas | 1665-1709 | done-verified | `src/sim/cityscape.ts` | yes (same) |
| 21 | DoSun SUNHAPPY | 689-769 | done-verified | `src/render/sun.ts` `drawSun` | yes (r-open) |
| 22 | DoSun SUNSHOCK mouth, `sun-shock` frame | 689-769, 1999 | done-verified for b_sun and h_p2_sun_lob | `sun.ts`, `play-shot.ts` | yes (sun-shock frames 0 px). sun.ts header still says "not checked": stale comment |
| 23 | Sun reset after shot (`IF SunHit THEN DoSun SUNHAPPY`) | 1777 | done-verified | `play-shot.ts` `doShot` | yes `sun-reset` |
| 24 | Names and score line printed each turn (names row 1, `n>Score<m` row 23) | 1755-1763 | done-verified (printing); score values depend on item 1 | `hud.ts`, `match-frames.ts` stampText | yes in HUD frames. Score value after a hit: round 2 `r2-open` score line, only for normal hits |
| 25 | Turn order: `J = 1 - J` carried over rounds; Tosser = J+1 | 1731, 1753, 1765 | done-verified | `match-frames.ts` (`j`), `game.ts` `step` | yes (c_hit_round2, g_negwind). In `game.ts` the next-round `current` is not carried; used by live/AI path only |
| 26 | DoShot prompts: "Angle:" row 2, "Velocity:" row 3, at col 1 (P1) or 66 (P2) | 595-627 | partial | `hud.ts` `hudTexts` (col 67 for P2, "Angle: n" form) | no: frames hook after the erase, so prompts are never captured. See U3 |
| 27 | GetNum#: digits, one `.`, backspace, Enter, > 360 clears, BEEP on other keys, cursor `_`, flush buffer first | 1097-1175 | **missing** (the canvas uses HTML `<input type=number>`, min/max not enforced) | none | no hook. See U3 |
| 28 | Typed-value echo: `Result$; "_"; 4 spaces` at (Row, Col), final `Result$; " "` | 1111-1169 | **missing** | none | see U3 |
| 29 | Angle/velocity handling: angle is DOUBLE (decimals allowed), velocity is INTEGER (`Velocity = GetNum#` rounds via CINT), P2 angle = 180 - angle | 619, 627, 631-633 | done-verified for P2 mirror and integers; decimals not covered | `play-shot.ts` `doShot`; `match-frames.ts` parse (integers only) | yes (i_extremes angles 0,1,5,20,70,89,90; integer velocity 2..199). Not: decimal angle, velocity 0/1, angle > 180 |
| 30 | Erase input (`SPACE$` rows 1-4, cols 1 and 50) | 641-651 | done-verified | `play-shot.ts` `eraseInput` | yes (pose frames) |
| 31 | Delays: `Rest .1` after toss, `Rest .02` per step, `Rest` in explosions, dance `Rest .2`, `SLEEP 1` between rounds (1785), `SLEEP`-less game over | 1875, 1941, 2289, 1785 | by design replaced by the display cadence; the live game has none of the pauses between phases | `loop.ts` | n/a (timing) |
| 32 | PlotShot: toss pose (GorL/GorR), `PLAY`, `Rest`, GorD | 1859-1881 | done-verified | `play-shot.ts` `plotShot` | yes `pose`, `armsdown` |
| 33 | PlotShot: flight math, start offset, xedge, direction, LookX/LookY two-point check | 1885-2051 | done-verified | `play-shot.ts` `bananaAt`, `plotShot` | yes: 4960 frames, bit-exact xHex/yHex (one 1-ULP exception, finding 4) |
| 34 | Banana rotation `rot = (t*10) MOD 4`, draw and erase (`DrawBan`) | 787-813, 2023-2037 | done-verified | `play-shot.ts` `drawBan`, `banana.ts` | yes |
| 35 | Off-screen ends: `x >= ScrWidth - Scl(10)`, `x <= 3`, `y >= ScrHeight - 3`; `y <= 0` (above top) keeps flying | 1963, 1973 | done-verified for sides and bottom (e_offscreen); top-exit not explicitly | `play-shot.ts` | yes e_offscreen, f_floor, h_p2_sun_lob. Banana above top: i_extremes (angle 89, v 199) |
| 36 | Shot in sun (`ShotInSun`), sun shock during flight | 1991-2003 | done-verified | `play-shot.ts` | yes (b_sun, h_p2_sun_lob) |
| 37 | Velocity < 2 -> self-hit path (`pointval = OBJECTCOLOR`) | 1925-1933 | done-unverified | `play-shot.ts` (`if (velocity < 2)`) | **no**: oracle uses velocity >= 2. See G4 |
| 38 | Building hit -> DoExplosion; crater persists | 543-571 | done-verified | `play-shot.ts` `doExplosion` | yes `exp-e`, `exp-c`, `crater` |
| 39 | Gorilla hit -> ExplodeGorilla (3 phases) | 951-1001 | done-verified | `play-shot.ts` `explodeGorilla` | yes `gx1`, `gx2`, `gx3`, `gx-end` |
| 40 | Self-hit: opponent dances | 667-669 | done-verified (d_selfhit) | `doShot` | yes |
| 41 | VictoryDance | 2279-2299 | done-verified | `play-shot.ts` `victoryDance` | yes `dance-*` |
| 42 | UpdateScores (see finding 1) | 2255-2267 | **wrong for self-hit** (per source reading) | `game.ts` `finishThrow`; `play-shot.ts` `doShot`; `match-frames.ts` | no. See G2 |
| 43 | Score display at the next turn / round | 1763 | done-verified for normal hits | `match-frames.ts` | yes (c_hit_round2 r2-open) |
| 44 | Round restart: CLS, new scene, RNG carry, J carry, `SLEEP 1` | 1739-1785 | done-verified (frames, RNG, J). SLEEP is a timing item | `match-frames.ts` | yes (c_hit_round2, g_negwind 3 rounds) |
| 45 | After last round: GAME OVER screen: SCREEN 0, "GAME OVER!", "Score:", two name/score rows (`TAB(50)`), "Press any key", SparklePause | 1791-1817 | **missing**. `GorillaCanvas` shows a status string only | none | no hook. See G5 + U5 |
| 46 | "Stats" | none | the original has no stats beyond the final two scores | n/a | n/a |
| 47 | Play again? ("Would you like to play again?", y/n, CLS, GOTO spam to GetInputs) | 202-224 | **missing** | none | see U6 |
| 48 | Return to intro/menu | `spam:` restarts at GetInputs; Intro only once | **missing** | none | see U6 |
| 49 | Restore NumLock, END | 226-230 | n/a | | |
| 50 | CGA mode (Mode 1) | 332-367, Scl | out of scope | | |
| 51 | Edge: velocity 0/1 | 1925 | see 37 | | |
| 52 | Edge: angle > 360 rejected at input; 0..360 accepted, decimals accepted | 1135 | **missing** at the input boundary (HTML input has min 0 max 360 but no enforcement); `step()` treats out-of-range as invalid | `game.ts` comment | no hook. U3. **Later:** the 360 check is implemented in `src/sim/get-num.ts` (used by the UI); this report is historical. |
| 53 | Edge: banana off the sides/bottom | 1963 | done-verified | see 35 | yes |
| 54 | Edge: banana off the top | 1973 | done-verified (flies on until it comes back or leaves) | `play-shot.ts` | yes (i_extremes, partly; no frame shows a return from above) |
| 55 | Edge: invalid intermediate (x in sun box, shot passes through the sun) | 1993 | done-verified | | yes |
| 56 | Edge: `GorillaX`/`LocateCol` for P2 col 66 | 603 | see 26 | | |

Note on 6-16 and 45: these are SCREEN 0 (text) screens, so they have 80x25 8x16-ish text cells (the oracle's GetInputs/Intro run under QB64's text mode, a different cell size from SCREEN 9's 8x14). The port's `font8x14.ts` only covers SCREEN 9 text. A UI pass needs the SCREEN 0 font (QB64 8x16 VGA text, 720x400) or an agreed approximation; this is a decision point (U0).

## 2. Gaps split

### SIM / LOGIC (on main)

| ID | Gap | Rows |
|---|---|---|
| G1 | Gravity as a setting end to end (move file `gravity <n>`, `match-frames`, oracle). Port already supports `gravity` in `bananaAt` and `GameConfig`. | 11 |
| G2 | Score rule: thrower gets the point, even on self-hit (finding 1). Fix `finishThrow`, `doShot.winner` (separate `dancer` from `scorer`), `match-frames`. | 40, 42, 43 |
| G3 | Names (max 10 chars, defaults) and rounds-to-play as pure config used by HUD/score/GAME OVER; round count honoured, `over` flag and final scores. | 9, 10, 18, 24 |
| G4 | Velocity 0/1 and decimal angle behaviour against the oracle (needs oracle move file extended: velocity < 2, angle with decimals). | 37, 29, 51 |
| G5 | Game-over data: final scores per player, `over` after `NumGames` rounds even without a hit in the last round? (no: a round only ends on a hit; the loop is endless otherwise, same as original). | 45, 46 |
| G6 | Round restart sequence as one headless function (`startRound`: CLS, new scene, RNG carry, J carry), used by both `match-frames` and the live game, replacing `nextRoundSeed` with a TIMER-like seed source (injectable). | 18, 44, finding 3 |
| G7 | Banana off the top and return, decimal-angle flight (bananaAt with non-integer angle works; no frame). | 35, 54 |
| G8 | Input-validation function `parseNum(keys)`: pure port of GetNum# (digits, one `.`, backspace, Enter, >360 clears, BEEP flag), returning the echo string per keystroke. Belongs in sim so the UI is thin. | 27, 28, 52 |
| G9 | Investigate the 1-ULP x difference in `g_negwind_3rounds` round 2 (finding 4). | 33 |

### UI (unmerged UI branch)

| ID | Gap | Rows |
|---|---|---|
| U0 | SCREEN 0 text-mode canvas (80x25, 8x16 font, 16-colour text attrs). Decision, not code. | note under table |
| U1 | Intro screen + SparklePause | 6, 8 |
| U2 | GetInputs screen (names, rounds, gravity) with `LINE INPUT` / `INPUT` echo | 9, 10, 11 |
| U3 | In-canvas Angle/Velocity entry using G8, prompt columns 1 / 66, `_` cursor + 4 spaces echo, BEEP flag (no sound needed, a visual no-op) | 26-28, 52 |
| U4 | GorillaIntro menu (V/P) and the "view intro" animation | 12, 15 |
| U5 | GAME OVER screen | 45 |
| U6 | "Would you like to play again?" and return to GetInputs | 47, 48 |
| U7 | Pauses between phases (Rest values, SLEEP 1) as named constants, replacing instant transitions in the live game | 31 |

## 3. Smallest PR per gap, files, oracle hook

| ID | Smallest PR | Files | Oracle test hook |
|---|---|---|---|
| G1 | Add `gravity <n>` to the move-file format, read it in `match-frames` and `make-match-oracle.ps1` (it sets `gravity# = 9.8` itself today), update FRAMES.md. One match at gravity 5 and one at 20. | `src/demo/match-frames.ts`, `tools/oracle/make-match-oracle.ps1`, `FRAMES.md`, a new matches file | Existing banana frames and events (`ban-*`, xHex/yHex); no new hook |
| G2 | Separate `scorer` from `dancer`; the thrower scores. Update `game.ts` `finishThrow`, `doShot` return, `match-frames`. Update `game.test.ts` (it asserts the opponent gets the point). | `src/sim/game.ts`, `src/sim/play-shot.ts`, `src/demo/match-frames.ts`, tests | New match `j_selfhit_2rounds` (self-hit in round 1, a throw in round 2); compare the `r2-open` frame, whose row-23 score line prints `1>Score<0` or `0>Score<1`. Hook exists (`r2-open`); no new hook needed. Optional: add `score` to events JSON |
| G3 | `GameConfig` gets `player1Name`, `player2Name` (trim to 10, default), used by HUD and GAME OVER. | `src/sim/game.ts`, `src/render/hud.ts`, `match-frames.ts` | Oracle: names prints at row 1; add `names` line to move file, make-match-oracle sets Player1$/2$ (frame `r1-open` shows them). Hook: `r<R>-open` |
| G4 | Extend the move-file parser to velocity 0, 1 and decimal angles; capture with oracle. Fix port only if frames differ. | `match-frames.ts` (parse), `make-match-oracle.ps1`, a new matches file | `pose`, `flightend`, and `exp-*` / `gx-*` frames; velocity 0 and 1 end in a self-hit: `gx1`..`gx-end`, `dance-*` |
| G5 | `isGameOver(state)` + `finalScores` exported from sim; `runMatch` returns them (already does). | `src/sim/game.ts` | Event: add `final` event `{scores}` printed after the last round: oracle hook "before 1791 `SCREEN 0`". Text frame of GAME OVER is U5 |
| G6 | `startRound(config, rngState, j)` pure helper reused by `match-frames` and the live game; `nextRoundSeed` removed or marked demo-only. Seed source injectable (`() => number`). | `src/sim/game.ts`, `src/demo/match-frames.ts`, `src/render/GorillaCanvas.tsx` (UI branch owns this) | `r<R>-open` for rounds 2 and 3 (c_hit_round2, g_negwind already) |
| G7 | Move file for a lob that goes off the top and comes back (angle 80-89, velocity 150-200, wind). | a matches file only | `ban-*`, `flightend` (impact) |
| G8 | New `src/sim/get-num.ts`: reducer `(state, key) -> {state, echo, beep, done, value}`. Tests transcribe GetNum# cases (digit, `.`, second `.`, backspace on empty, Enter at 361, flush). | `src/sim/get-num.ts` + test | Text-mode capture (U3 hook) once available; until then verified by reading the source only |
| G9 | Reproduce g_negwind round 2 in a unit test (events from `evidence/oracle/`), find the differing operation in `bananaAt` (wind sign or `Wind / 5` rounding), fix. | `src/sim/play-shot.ts`, `src/sim/long-double.ts`, test | `ban-*` event `xHex`: compare-match events table |
| U0 | Decide font and cell size for SCREEN 0 (QB64 text mode is 8x16 in a 640x400 box, SCREEN 9 text is 8x14 in 640x350). Add `font8x16.ts`. | `src/render/font8x16.ts`, test | `tools/oracle` text-mode dump: see below |
| U1 | `renderIntro()` pure -> text grid, and sparkle frame function `sparkle(a)` returning the border for step `a` (1..5). Canvas component for text screens. | `src/render/text-screen.ts`, `src/render/intro.ts`, tests | **New hook** needed: a text-screen dump (80x25 chars + attrs via QB64 `SCREEN(row, col, 0/1)` into JSON) after `Center 24` (1387) and after 5 sparkle iterations (2235). Existing BMP SaveImage reads graphics pages; SCREEN 0 coverage is unverified |
| U2 | GetInputs as a text-screen state machine: names, rounds, gravity, including the re-prompt loops and "erase 25 spaces" line. | `src/render/get-inputs.ts`, tests | Text dump after 1051, 1067 and 1083; scripted keys: oracle needs a key-injection mechanism (QB64 `_KEYHIT`/`INKEY$` replaced by a file reader in the oracle copy). **New hook: scripted INKEY$ / LINE INPUT** |
| U3 | In-canvas Angle/Velocity entry using G8, prompt drawn at (2, col) and (3, col) with the `_` cursor; fix P2 column to 66 (item 5). | `src/render/hud.ts`, `src/render/GorillaCanvas.tsx` (UI branch) | **New hook**: frame inside DoShot after 619 and after 627 with a typed prefix (needs scripted keys); the existing `pose` frame is after the erase |
| U4 | GorillaIntro menu + view-intro animation (the pose timeline: 1 s, then .3 s x 4 poses, then 8 x .1 s). | `src/render/gorilla-intro.ts`, tests | Frames `gi-menu` (after 1199), `gi-0`..`gi-n` after each `PUT` pair (1277-1341). Needs GorD/GorL/GorR positions (x=278, y=175; left x-13, right x+47); `gorilla-sprite.ts` already has the masks |
| U5 | GAME OVER screen: `renderGameOver(names, scores)` -> text grid with `TAB(50)`. | `src/render/game-over.ts`, tests | Text dump after 1811 (before `SparklePause`) |
| U6 | y/n prompt screen (row 11 col 24, magenta text) and the restart flow to GetInputs. | `src/App.tsx` (UI branch), `src/render/play-again.ts` | Text dump after 214 (`COLOR 7`) and key-driven (scripted INKEY$ hook from U2) |
| U7 | Named constants for the Rest and SLEEP values and use them in the live game between phases. | `src/render/loop.ts`, `GorillaCanvas.tsx` | none (timing); unit test on constants |

## 4. Suggested order and parallelism

Wave 1 (SIM, one PR each, mostly disjoint files; can run in parallel):
- G2 (score rule): touches `game.ts`, `play-shot.ts`, `match-frames.ts`, `game.test.ts`. Do first because a wrong score rule would otherwise be baked into G3/G5.
- G8 (`get-num.ts`): new file, no conflict.
- G9 (1-ULP): `play-shot.ts`/`long-double.ts` only. Conflicts with G2 only through `play-shot.ts`: serialise G9 after G2, or rebase.
- G7 (matches file only): no code, runs any time.

Wave 2 (SIM, after G2 lands, because they touch `game.ts` / `match-frames.ts`):
- G1 (gravity) and G4 (velocity 0/1, decimal angle) both change the move-file parser in `match-frames.ts` and `make-match-oracle.ps1`: do one PR for both, or G1 then G4.
- G3 (names, rounds) + G5 (game-over data) + G6 (`startRound`): all in `game.ts`; one PR or serial.

Wave 3 (UI branch, after U0, depends on G3, G5, G8):
- U0 first (font, text-screen module).
- Then U1, U2, U4, U5, U6 in parallel: each is a new file under `src/render/` (shared files `text-screen.ts` from U0 stay read-only). U3 and U6 also touch `GorillaCanvas.tsx` / `App.tsx`, so U3, U6, U7 must serialise (or go through one integrator PR).
- Oracle: U1..U6 need the text-screen dump hook and a scripted-keys hook in `tools/oracle` (a separate oracle item, `tools/oracle/make-match-oracle.ps1` and `FRAMES.md`); until then they can only be verified against the source and the reference screenshots (`evidence/reference/`).

## Not checked

- Did not run the oracle or the port; claims about the port come from reading `origin/main` e09a646 source and the existing reports. Finding 1 (scoring) is from reading the original source only; it should be proved with the oracle (G2 match) before changing the port.
- Whether QB64's SCREEN 0 can be dumped by the existing `SaveImage` SUB is unknown.
- `ai-match.ts`, `match.ts`, `ai` player behaviour are port-only, not in the original.
