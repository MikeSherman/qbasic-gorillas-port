# Overnight review: PRs #61-#80 and draft #69 (reviewer only)

> **Snapshot, superseded by the merged state.** Written before PR #69 (original-style UI) was merged on 2026-11-28 (squash `55abfa0`). Where this report calls #69 a draft or unmerged, or names `GorillaCanvas.tsx`, `loop.ts`, `clampGetNum` or head commits that are not on main, that was true on its date. The current state is in `RESUME.md` and `BUILD_LOG.md`. Paths under `evidence/` are local to the author's machine (gitignored).

Base: origin/main e93a714 (#80). Clean detached worktree off origin/main (node_modules junctioned, removed afterwards). No commits, pushes, PR comments or repo edits. Main checkout branch untouched (still feat/hud-glyph-parity).
`npm run check` on e93a714: typecheck + lint + 28 test files, **234 tests passed** (40 s).
Coverage numbers below come from the 320 move files in `evidence/compare/whole-game-campaign/moves-*` replayed through `runMatch` (my own scripts in %TEMP%, deleted).

## Summary

| # | Sev | Finding |
|---|---|---|
| 1 | HIGH | `RESUME.md` is stale and wrong in places (says origin/main 17152a4, `feat/original-ui` "local, not on origin", 9 matches). The cold-start doc is the one thing a recovery after an interrupted session relies on. (Wording changed on 2026-11-29, issue #183; the original said "credit-out recovery".) |
| 2 | HIGH | PR #69 is no longer mergeable: GitHub says `CONFLICTING/DIRTY` against main e93a714. Only `BUILD_LOG.md` conflicts (trial merge), so it is cheap, but `ui-wiring.md` says "rebased on fcf42d2" and main moved with #80. |
| 3 | MED | The campaign never exercises gravity, names, rounds, velocity 0/1, decimal angles other than `.5`, angle 0/90/180, or velocity 200+. Those are only covered by the 15 hand-written matches (one throw set each). |
| 4 | MED | x87 `cosSin` is a model (correctly rounded cos to 64 bits, then 53), tuned and validated on ~2500 throws, but it is not proven to be what the CPU does, and the angle values that would discriminate (90, 180) are not discriminated by any capture. |
| 5 | MED | 4 of the 15 committed matches (a_crater, d_selfhit, e_offscreen, f_floor) are not in the drift gate; README/oracle README counts are inconsistent. |
| 6 | MED | Several "oracle parity" claims rest on source reading only: HUD P2 column 66, GetNum, GAME OVER text, all UI screens. |
| 7 | LOW | Gate and live-match tests compare the port with itself for part of their claim (see 1). |
| 8 | LOW | Campaign ran with `--ban-every 2`: odd banana steps never pixel-compared. |

## 1. Tests that compare the port with itself

Genuine oracle comparisons (fixtures derived from QB64 output): `midgame-oracle-gate.test.ts` (per-frame SHA of oracle attr frames plus banana x/y hex), `oracle-frame-gate.test.ts`, `cityscape.test.ts` (qb64-levels.json), gorilla/sun/font8x14 masks, `play-shot.test.ts:19-21` (oracle y# bits), `long-double.test.ts:5-10` (one oracle x value).

Self-comparisons or weaker than they read:
- `src/render/live-match.test.ts:15-60` ("live path == match-frames"): compares `LiveMatch` against `runMatch` of the same move file. Port vs port. It is oracle-backed only transitively, and only for b_sun and c_hit_round2 (both are in the gate). The live path is not compared against the oracle for gravity, names or rounds (LiveMatch on main has no gravity option at all; only the UI branch passes it). Not wrong, but the name suggests more than is checked. LOW.
- `src/sim/long-double.test.ts:11-19`: "stays within 1 ULP of Math.cos/sin". It compares cosSin with Math.cos, so it only checks the series is sane. The real evidence is the single 55 deg case. LOW.
- `src/render/hud.test.ts` (PR #78): pins `col 66`. Correct per source (GORILLA.BAS:601-603, I read it), but no oracle frame shows the prompt (hook fires after the erase, per sim-gaps.md). Source-only claim; fine but not "parity". MED/LOW.
- `src/sim/get-num.test.ts` (PR #64): tests written against the author's reading of lines 1097-1175; no oracle run of GetNum# (the oracle skips the INPUT screens). Not claimed as parity, but nothing proves it. Velocity: original assigns the double from GetNum# to an INTEGER (CINT rounding); the move-file parser rejects decimal velocity (`match-frames.ts:63-65`), so the CINT path is untested against the oracle.
- Gate weakness: `midgame-oracle-gate.test.ts:31` hashes only `ev.banana` hex, not `flightend` impact hex. Impact x/y bits are checked only by `compare-match` in the campaign, not in `npm run check`. LOW/MED (drift in impact rounding would still be caught by the following explosion frame in most cases).
- Gate coverage: the list at `midgame-oracle-gate.test.ts:23` has 11 matches. a_crater, d_selfhit, e_offscreen, f_floor are committed in `tools/oracle/matches/` but not gated (a_crater's one banana is checked in `play-shot.test.ts:21`). e_offscreen (no explosion off-screen) and f_floor (BanEvery 4) therefore have no regression gate. MED.
- `src/tools/gen-matches.test.ts`: checks determinism and that a game completes. Port-only, makes no parity claim. OK.

## 2. Campaign coverage (320 games, 2507 throws)

How it chooses throws: `gen-matches.ts` plays candidates through the port's `doShot` and keeps the first one with the wanted outcome. So outcomes are labelled by the port, then verified by the oracle (fine for finding divergences, but a shot class the port mis-classifies would not be generated on purpose). Hit/self/sun/offscreen are "wanted" styles; counts below are what the port actually did.

Seen (replay of the 320 files):
- Rounds per game: 2 (92 games), 3 (112), 4 (116). All 320 reach GAME OVER. Final scores include ties (83 games, e.g. 1-1, 2-2).
- Outcomes (generator comments): miss 1523, building crater 828, sun shock 461, hit 643, self-hit 341.
- Wind: zero in 59 rounds, negative 417, positive 508, max |wind| 15.
- Round seeds: 0 (146), negative (350), positive/large (488). 
- Angles: 160 distinct values; 51 of those decimal, but 88 throws total; only `.5` (from `gen-matches.ts` `randomMove`). P2 mirrors (180 - a) cover the 91..179 range, so every integer 1..179 trig argument is effectively exercised.
- Velocity 2..200 (355 throws above 150, 71 below 5).
- Bananas leaving through the top and returning: the oracle events do not mark it. By heuristic (gap > 4 in `ban-NNN` step numbers outside the sun's x range) about 445 throws. So G7 is well covered by chance.
- Throws per round: 1 (380), 2 (234), 3 (140), 4 (79), 5 (51), 6 (35), 7 (63), 8 (1), 9 (1). The 63 at 7 is the generator forcing hits (`FORCE_HIT_AFTER = 6`, `gen-matches.ts`), so long rounds are an artefact, not a spread.

Never hit by the 320 games (confirmed on the move files: no `gravity`, `name1/2`, `rounds` lines; vmin 2; no angle 0 or 180):
1. Gravity other than 9.8 (only l_gravity5, m_gravity20, 1 throw set each). No decimal gravity, no very low (<1) or high gravity.
2. Velocity 0 and 1 (self-hit path at source 1925): only n_vel01_decimal, 2 throws.
3. Decimal angles other than x.5; only n_vel01_decimal (30.25, 12.75, 33.333, 71.5, 44.4, 45.5).
4. Angles 0, 90, 180, >180 (the parser accepts 0..360), negative angles. Only i_extremes has 0 and 90, with velocity 2.
5. Velocity above 200 (the original allows up to 360, GetNum# clears more), decimal velocity.
6. Custom names and more than 4 rounds / `NumGames` 1; the game-over text screen; points 1.
7. A rounds game where the same player is hit/self-hit across rounds in specific score patterns was only hit by chance (self-hits exist, 341, but not controlled).
8. Real `RANDOMIZE (TIMER)` seeds (explicit seeds only, as the report admits), including seeds with a fractional part or beyond 2^31.
9. Two throws that end in the same frame name (e.g. sun shock then crater in one flight) are covered, but sun-then-top-leave is not tracked.
10. Odd banana steps (ban-every 2 used).
The campaign report's "Not covered" section lists some of these (names/rounds/gravity "not used yet"); no follow-up campaign using the new move-file lines has been run. Recommended: extend `gen-matches` to emit `gravity`, `name1/2`, `rounds`, velocities 0/1, angles in {0, 90, 180, .25, .333}, then rerun 60 games.

## 3. x87 cos/sin (PR #70)

What it does (`src/sim/long-double.ts:75-107`): evaluates cos/sin of the double argument with a 300-bit Taylor series, rounds to a 64-bit mantissa, then to double.

Evidence it is right: 2507 campaign throws + 15 matches bit-exact (events hex) after the change, versus 117 of 320 games with ULP mismatches before. The failing set was broad (116 games, all wind signs, all rounds), and the change removed all of them. It was not tuned to one fixture: the author first nudged one velocity to find which ULP was needed, then picked a model that reproduces it, and the 320-game campaign was run on the same code before and after (a held-out set relative to the 6 fixtures that motivated it). That is a reasonable validation. Also all integer angles 1..179 are exercised, via P1 and mirrored P2.

Why it is only "probably principled":
- The build is x86_64 mingw-w64 gcc 12.1 (`qb64/internal/c/c_compiler`, `-dumpmachine` x86_64-w64-mingw32) and PlotShot compiles to `cos(angle)` on a double (`qb64/internal/temp/main.txt:3432`). So the result comes from the C runtime's `cos(double)`. The code comment says "MinGW x87 libm"; I did not verify which implementation is linked (msvcrt.dll vs libmingwex `fcos`). A correctly rounded double result of a 64-bit value is also what a high-quality libm returns in many cases. The model happens to match; the mechanism is a hypothesis.
- If the real routine is x87 `fcos`, results near multiples of pi/2 are less accurate than the model (66-bit pi in range reduction): angles 0, 90, 180, 270, 360 may differ in the last bits of cos/sin (relative error up to ~1e-4 near pi/2 for fcos). i_extremes does contain angle 90 and 0, but at velocity 2: initXVel is about 1e-16 times 2, far below one ULP of x (about 1e-13), so the capture cannot tell the models apart. For angle 180 (P2 typing 0) with velocity 200, sin(pi) ~ 1.2e-16 gives a y offset of about 1e-16 * 200 * t, up to ~2e-13 at t = 10, which is above the ULP of y near 300. This is a tiny corner case but is not tested.
- Double rounding (64 then 53): matches x87 behaviour only if the library really rounds to 64 bits first; the model cannot be distinguished from "correctly rounded to 53" on most angles, because both agree except in rare ties. Not harmful.
- Documented limit: `|x| < 2^-200` inexact, and nothing tested outside 0..360 deg; fine for the game (parser rejects other angles).
- Performance: 300-bit BigInt series per throw, negligible.

Risk on other inputs: low for integer and .5 angles from 1..179 (empirically all agree). Unproven: angles exactly 0/90/180/270/360, and non-.5 decimals with large velocities. Suggest a 10-line oracle match: `throw 90 200`, `throw 0 200` for P2 (mirror gives 180), and one with angle 270.

## 4. Gameplay regressions in the live game

- `npm run check` green: 28 files, 234 tests (README and RESUME say 234; `sim-gaps.md` says 232, stale).
- Code read: `finishThrow` now opens the next round for the opponent of the thrower (was "reset current to 1"), which matches source 1753 (`J = 1 - J`) and is checked by `live-match.test.ts:59-66`. `LiveMatch` and `doShot` use `startRound`; `LiveMatch` rejects fractional velocity (original INTEGER) with a clear error.
- On main the live canvas (`src/App.tsx`, `GorillaCanvas.tsx`) still uses a fixed seed 2024 and `nextRoundSeed` (deterministic scenes, 3 rounds, gravity 9.8, default names). That is by design (README "RANDOMIZE (TIMER)" note) but the real game must be passed `roundSeed: () => timerSeed()`; only the UI branch does this. Nothing is wired for names, rounds or gravity on main.
- No browser run was done by any PR (README admits this). rAF pacing, keyboard and buttons remain unverified. I also did not open a browser (Docker closed).
- Nothing in the diffs e36b4a2..e93a714 touched pixels outside the gated paths except `hud.ts` (col 66, source only).
- No regression found.

## 5. Docs vs main (e93a714)

- **RESUME.md (HIGH)**: header "State (as of origin/main 17152a4, PR #65, 2026-11-26)" (main is e93a714, 16 PRs later); says "4960 frames over 9 matches ... plus j_selfhit_2rounds" (README says 15 matches); says text UI is "local branch `feat/original-ui`, a local worktree, not on origin" (it is on origin: PR #69 draft, head 5147780; the worktree list also still has the UI worktree at 39718b2, an older head); mentions `feature-gap-audit.md` as the to-do list though G1-G9 are done; no mention of G9/cosSin, GetNum, startRound or the campaign beyond one line. `npm run check` count (234) is right.
- **README.md**: line 20-21 "15 scripted matches ... 5256 frames ... (9 matches and 4960 frames by an independent run, plus j_selfhit_2rounds ...)". 5256 = 4960 + 296 is the count of 10 matches, not 15; the sentence mixes two bases. Line 35: UI branch "lives on the local branch" (it is pushed). Counts of tests (234) correct. Campaign section present and correct.
- **BUILD_LOG.md**: entries for #61..#80 exist with links; the "Correction" paragraph says "9 mid-game matches" (older base). The #70 entry says angle "125 deg (P2 mirror) / 55 deg"; fine. No entry for PR #64 (GetNum) found in the tail I read; check the earlier part.
- **tools/oracle/README.md**: "State on 2026-11-26: 9 matches, 4960 frames, 0 px. Only the 7 move files ... are committed" but 15 are committed.
- **evidence/compare/sim-gaps.md**: says drift gate has 13 matches (gate lists 11) and 232 tests.
- The docs rule (README/BUILD_LOG/RESUME updated in every PR) was met in form but RESUME was not kept in step after #65.

## 6. UI branch #69 (must stay unmerged)

- Head 5147780, 3 commits over fcf42d2 (main is now e93a714). `gh pr view 69`: `mergeable: CONFLICTING`, `mergeStateStatus: DIRTY`, draft. Trial merge in the review worktree (`git merge --no-commit`, aborted): only `BUILD_LOG.md` conflicts; `README.md`, `package.json` auto-merge. Code merges clean (#79/#80 touched tools/ and src/tools only).
- Duplicated sim logic: none found. `flow.ts` imports `DEFAULT_CONFIG, finalScores, normalizeName, parseRounds, timerSeed` (line 10), `P2_PROMPT_COL`, `runGetNum` etc. from `src/sim/get-num.ts`, and `LiveMatch` for play (line 472); no local copy of gravity/rounds/names rules. Only the VAL parse (`src/ui/qb-val.ts`, 4 lines) is local, which is fine.
- Hard-to-merge items: (a) it deletes `src/render/GorillaCanvas.tsx` and replaces App.tsx; main's GorillaCanvas.tsx was modified by #61 before the branch point so no conflict, but anything landing on GorillaCanvas.tsx before the merge will conflict. (b) `src/render/live-match.ts` is edited on both sides (auto-merged now; it is the file most likely to conflict). (c) It adds `font8x16.ts` generated by `tools/font/gen-font8x16.mjs` and eslint.config.js changes; check the lint rule changes do not loosen rules for src/sim.
- UI check evidence is only headless PNGs (ui-wiring.md "Not checked": browser, full screen, canvas scaling, keyboard; no oracle text dump; gravity and rounds UI path not oracle-compared).
- Test count on the branch: 248 (per ui-wiring.md; I did not re-run it).
- The local UI worktree is at 39718b2 (pre-rebase); the origin head differs. Not a risk if nobody pushes from it, but a stale push would need `--force-with-lease` again.

## Not checked

- Did not re-run the oracle (QB64) or any campaign game; all oracle claims are from the committed fixtures and reports.
- Did not run `npm run check` on the UI branch, did not open a browser.
- Did not read PRs #61-#78 diffs line by line; read the final code on main for play-shot, long-double, gen-matches, match-frames, hud, live-match, game (partly) and the tests listed above. `game.ts` startRound/finishThrow were checked by test results, not an audit.
- The "445 top exits" figure is a heuristic from step gaps, not an oracle flag.
