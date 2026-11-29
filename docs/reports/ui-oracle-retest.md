# UI oracle retest of PR #69 at 77e309f

> **Snapshot, superseded by the merged state.** Written before PR #69 (original-style UI) was merged on 2026-11-28 (squash `55abfa0`). Where this report calls #69 a draft or unmerged, or names `GorillaCanvas.tsx`, `loop.ts`, `clampGetNum` or head commits that are not on main, that was true on its date. The current state is in `RESUME.md` and `BUILD_LOG.md`. Paths under `evidence/` are local to the author's machine (gitignored).

Tester (no code changes, nothing committed or pushed to feat/original-ui). Head from gh at start: `77e309f21fd87c2c11ce29379694ed67a844197b` (draft, open), matches the head named in the brief. Own temporary worktree (only node_modules, evidence/oracle, evidence/dos junctioned), removed at the end. Browser: Docker `playwright-attach` only, dist copied in and served on 127.0.0.1:8098 inside the container; container stopped at the end. Fix notes read: `evidence/compare/ui-test-fixes.md`.

## Summary

| # | Check | Result |
|---|---|---|
| 1 | D1: qb64 triangle, default and qbasic square | PASS |
| 2 | D3: no pre-key autoplay warning, no burst after the key, intro/View Intro timing unchanged | PASS (default and qbasic); qb64 View Intro timing differs from default, see notes |
| 3a | 19 matches x 2 targets, pixels | PASS: 0 differing px in every frame (38 runs, `all frames identical`) |
| 3b | qbasic events real comparison | 39 mismatches in 9 matches, 38 are exactly 1 ULP in y; 1 is 4 ULP in y (see table) |
| 4 | Typed 2-round game under ?target=qb64 | PARTIAL: round 1 typed hit, round 2 reached, no second hit (ran out of budget) |

## 1. D1 (oscillator types, my AudioContext/oscillator hook)

Hook: AudioContext subclass with an AnalyserNode in front of the destination, `createOscillator().start` wrapped to record type and scheduled time. Fresh tab per run. Scripts: `evidence/compare/ui-retest/b.js, c.js, e.js`.

| URL | oscillators after 3 s idle + key + View Intro | types | pass |
|---|---|---|---|
| (default) | 116 | square 116 | yes |
| ?target=qbasic | 116 | square 116 | yes |
| ?target=qb64 | 116 | triangle 116 | yes |

Also during a typed throw and the dance under qb64: 67 oscillators, all triangle, analyser peak 0.499 (the triangle gain; square target peaks at 0.288 as before).

## 2. D3 (stale tune burst)

Per target (default, qb64, qbasic), page idle 3 s, then the first key, then 2.5 s:

| | before key | after key |
|---|---|---|
| AudioContext state | suspended | running |
| oscillators created | 0 | 0 |
| console warnings/errors | 0 (all 3 runs; Chrome's "not allowed to start" notice no longer appears) | 0 |
| notes started late (start time before currentTime by more than 50 ms) | 0 | 0 |

Before this fix the same test gave 9 warnings and 9 oscillators on the first key (my earlier run). So the intro tune is now simply silent when it starts before any key; that follows the fix notes' design, and nothing plays late. I cannot hear it, so I cannot say whether Mike would expect to hear the first tune.

View Intro (V at the choice screen), cumulative oscillators every 2 s:

| target | 2s | 4s | 6s | 8s | 10s | 12s | 14s | 16s | 18s |
|---|---|---|---|---|---|---|---|---|---|
| default / qbasic | 30 | 30 | 45 | 60 | 67 | 74 | 109 | 116 | 116 |
| qb64 | 60 | 116 | 116 | 116 | 116 | 116 | 116 | 116 | 116 |

Default matches the old head exactly (old run: 30, 30, 45, 60, 67, 74, 109, 116 by the same 2 s steps), so timing is unchanged there. qb64 queues the whole tune in the first 2-4 s (background PLAY, `MB`, per the QB64 reading in the notes); I did not measure qb64 on the old head, so I cannot say if that changed. Total oscillator count is the same 116.

## 3. Frames and events (`npm run ui-frames` then `compare-match`, all 19 runnable matches, both targets)

Commands as before (via `cmd /c`); logs in `evidence/compare/ui-retest/logs/<m>-<target>-cmp.log`. `p_x87_corners` is refused by ui-frames (velocities 400, 500, 1000 above GetNum's 360, `GORILLA.BAS:1135`) and `offtop_probe` has no oracle; neither counted.

| match | qb64 frames | qb64 diff px | qb64 events | qbasic frames | qbasic diff px | qbasic events |
|---|---|---|---|---|---|---|
| a_crater | 374 | 0 | events: identical | 374 | 0 | events: identical |
| b_sun | 327 | 0 | events: identical | 327 | 0 | events: identical |
| c_hit_round2 | 364 | 0 | events: identical | 364 | 0 | events: 1 mismatches, |
| d_selfhit | 141 | 0 | events: identical | 141 | 0 | events: identical |
| e_offscreen | 427 | 0 | events: identical | 427 | 0 | events: 3 mismatches, |
| f_floor | 2143 | 0 | events: identical | 2143 | 0 | events: 20 mismatches, |
| g_negwind_3rounds | 644 | 0 | events: identical | 644 | 0 | events: 4 mismatches, |
| h_p2_sun_lob | 424 | 0 | events: identical | 424 | 0 | events: 4 mismatches, |
| i_extremes | 124 | 0 | events: identical | 124 | 0 | events: identical |
| j_selfhit_2rounds | 297 | 0 | events: identical | 297 | 0 | events: 1 mismatches, |
| k_top_return | 438 | 0 | events: identical | 438 | 0 | events: 2 mismatches, |
| l_gravity5 | 663 | 0 | events: identical | 663 | 0 | events: 1 mismatches, |
| m_gravity20 | 383 | 0 | events: identical | 383 | 0 | events: identical |
| n_vel01_decimal | 480 | 0 | events: identical | 478 | 0 | events: 2 mismatches, |
| o_names_rounds | 364 | 0 | events: identical | 364 | 0 | events: 1 mismatches, |
| q_decimal_velocity | 1277 | 0 | events: identical | 1276 | 0 | events: identical |
| r_frac_seed | 126 | 0 | events: identical | 126 | 0 | events: identical |
| s_big_seed | 86 | 0 | events: identical | 86 | 0 | events: identical |
| t_timer_seed | 99 | 0 | events: identical | 99 | 0 | events: identical |

(The compare tool prints only the first mismatch; I parsed the full `match-qbasic-<m>.json` for every mismatch with `ui-retest/ana.cjs`: same `field` = banana, same `xHex`, same `rot`, `yHex` as a 64-bit integer compared.)

Mismatch classification, qbasic: 39 in total, a subset of the 42 in `qbasic-banana-precision.md` (its 42 includes 3 from the refused p_x87_corners).

| match | mismatches | exactly 1 ULP in y only | other |
|---|---|---|---|
| c_hit_round2 | 1 | 1 | |
| e_offscreen | 3 | 3 | |
| f_floor | 20 | 20 | |
| g_negwind_3rounds | 4 | 4 | |
| h_p2_sun_lob | 4 | 3 | r1-t4-ban-179: yHex oracle `F48D8D389401CA3F` vs port `F08D8D389401CA3F`, 4 ULP in y (y = 0.2031731868874967 vs ...66), x identical |
| j_selfhit_2rounds | 1 | 1 | |
| k_top_return | 2 | 2 | |
| l_gravity5 | 1 | 1 | |
| n_vel01_decimal | 2 | 2 | |
| o_names_rounds | 1 | 1 | |
| total | 39 | 38 | 1 |

The one outlier is in y only (x, rot identical), at a late step (y near 0.2, a small difference of large cancelling terms), which fits the cancellation cause in the precision doc; but that doc says all remainders are 1 ULP, and this one is 4 ULP of the result, so its wording is slightly off. Nine matches (a_crater, b_sun, d_selfhit, i_extremes, m_gravity20, q_decimal_velocity, r_frac_seed, s_big_seed, t_timer_seed) are identical under qbasic, as the fix notes say for a_crater and q_decimal_velocity plus those. The notes' table lists g_negwind_3rounds with 4 mismatches, which I also got; the other matches in the notes were "not re-run", which I did.

## 4. Typed game under ?target=qb64

None of the move files hit with a seed the page can reach (they use raw seeds like 2024; the page seeds from the clock, `timerSeed`), so I froze the page's `Date` at 02:57:09.066 (seed 10629.06640625, the `t_timer_seed` value) and found a hit for that city with ui-frames: `65 65` (`gx1` gorilla-explosion frames appear; `t_timer_seed`'s own 45/50 only craters). Typed in the browser: names Ann/Bob, points 2, gravity 9.8, `p`, angle 65 velocity 65: round 1 hit (Ann scores, 67 triangle oscillators, explosion and dance seen), round 2 opened with score `1>Score<0` and Ann's prompt. The round-2 city is a different one (the clock is re-read, `RANDOMIZE (TIMER)` each round, but not the same city as round 1 because the first round's seed use advanced/changed the state), so the 65/65 hit did not repeat, and my follow-up keystrokes were typed too early in the animation. I did not reach GAME OVER for this typed game, and play-again was not exercised under qb64 (done earlier on the default target at fba17a6). Screenshots: `evidence/compare/ui-retest/r-qb64-01..12*.png` (note 09-gameover is a misnomer: it shows round 2 with the prompt).

## Differences found
No new difference in the pixels. Open items: (a) one 4-ULP banana y at `h_p2_sun_lob r1-t4-ban-179`, not 1 ULP as `qbasic-banana-precision.md` states; (b) qb64 View Intro tune is queued all at once in the first 2-4 s (as designed per notes, unverified against QB64 timing).

## Skipped / not checked
- Typed 2-round game under qb64 not completed (budget 75 min); GAME OVER and play-again under qb64 not retested.
- Audio not heard; only the analyser peak and oscillator types.
- No old-head qb64 View Intro baseline.
- Text-screen test, mute, full screen and Tab not rerun (not in the retest brief); they pass at fba17a6 and the changed files are the audio player and the page audio wrapper only, but I did not retest them.
- Risk: the frozen `Date` made the page's seeds constant, so that run is not a clock-seed test.

