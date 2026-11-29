# Mid-game independent compare (R3)

Run 2026-11-26, 21:30 to 22:40 GMT. Checked by a session that wrote none of the port or oracle code.
Source: origin/main e09a646 (PR #59), clean detached worktree `C:\Users\email\code\gp-midgame-r3` (node_modules junctioned, `evidence/oracle/GORILLA.BAS` copied in, never committed). The worktree has been removed. No changes to src/ or tools/, no commits, no pushes.

## Result

All 9 matches, 4960 frames: **0 differing pixels in every frame**, by `compare-match` and by a separate raw byte compare of every `.attr` pair (node, `Buffer.equals`, 640x350 = 224000 bytes each; 0 differing, 0 missing port files).

One non-pixel difference: in new match `g_negwind_3rounds`, `compare-match` reports `events: 61 mismatches`. The banana x coordinate differs by 1 ULP (max |dx| 2e-13, dy 0) in all 60 banana frames of round 2 throw 1 plus the `r2-t1-flightend` impact. First: `r2-t1-ban-006`, oracle xHex `18727AD413085840`, port `17727AD413085840` (x 96.12621032674394 vs ...393). Pixels are identical because positions are rounded to the nearest pixel. This match has wind -12 in round 1, wind 1 in round 2 and wind 2 in round 3. Cause not investigated (I did not read src/sim). Likely an arithmetic-order difference in the round 2 flight with that wind. Risk: a different round 2 throw could land the rounding on a pixel edge and produce a real pixel difference. The 6 existing matches have no such mismatch (events identical).

## Per match

Oracle captured fresh in this run (events.json timestamps below; the oracle exe was rebuilt in the new worktree, no earlier oracle frames reused). All captures: dump mode `memimage`, end `complete` except h_p2_sun_lob (`moves exhausted`, intended: no hit, so the round never ends). Frames at k=1 (every banana step); f_floor was run at k=1, not the k=4 its comment suggests.

| match | frames | frames at 0 px | first diverging frame | events | oracle events.json time |
|---|---|---|---|---|---|
| a_crater | 373 | 373 | none | identical | 21:30:46 |
| b_sun | 326 | 326 | none | identical | 21:30:58 |
| c_hit_round2 | 363 | 363 | none | identical | 21:31:09 |
| d_selfhit | 140 | 140 | none | identical | 21:31:20 |
| e_offscreen | 426 | 426 | none | identical | 21:31:29 |
| f_floor | 2142 | 2142 | none | identical | 21:31:45 |
| g_negwind_3rounds (new) | 643 | 643 | none (pixels) | 61 mismatches, 1 ULP in x, see above | 22:23:29 |
| h_p2_sun_lob (new) | 424 | 424 | none | identical | 22:23:43 |
| i_extremes (new) | 123 | 123 | none | identical | 22:23:56 |

Differing pixel groups: none, so there are no causes to list.

Total for the 6 existing matches is 3770 frames, not 2533: the other chat likely used a banana step interval above 1 for f_floor.

## New matches (move files in `evidence/compare/midgame-newmatches/`, not in tools/)

- `g_negwind_3rounds`: seeds 5 (wind -12), 123, 2468. Round 1: P1 misses (45 40), P2 hits P1 (35 90). Rounds 2 and 3: P1 hits P2 (55 70, then 65 80), so it covers hit, dance, round 2 and round 3 with strong negative wind. Hit throws were found by searching with the port, then confirmed by the oracle, which reached `end complete` with 3 rounds.
- `h_p2_sun_lob`: seed 9001, wind 5. P2 lobs through the sun (80 120, sun-shock frames present, impact at 321,89), then 35 150 (clips a building wall at about x 241), 80 100, 45 120 (flies off the right edge), 70 50. No hit by design: my search for a P1 hit found none in the time available.
- `i_extremes`: seed -77. Angles 0, 90, 89, 1, 20, 70, 5; velocities 2, 2, 150, 199, 100, 35, 60. Ends with `complete` (a self-hit or hit occurred; score 0>Score<1).
- Not covered: a shot that grazes a building edge by design (the 35 150 shot only incidentally clips a wall), and round 1 P2-hits-P1 followed by three rounds with a self-hit.

## Check beyond compare-match

1. Raw byte compare of all 4960 `.attr` pairs: 0 differences (script `report/chk.cjs`, worktree report folder, removed with the worktree).
2. Frames are not trivial (a_crater r1-t1): 55 banana frames, 55 distinct hashes, each differing from the armsdown frame by 19 to 25 pixels (so a banana is drawn in every one). `exp-e` has 15 frames with 13 distinct, `exp-c` 15 frames with 12 distinct, so explosion frames differ from each other. The `pose`, `armsdown`, `flightend` and `crater` frames are single frames.
3. Oracle-vs-port independence: the oracle `.attr` files come from the QB64 screen image via the original GORILLA.BAS; the port files come from `npm run match-frames`. Both were regenerated in this run.

## Side-by-side images (oracle left, port right, white line between)

- `evidence/compare/midgame-sbs-banana-flight.png` (a_crater r1-t1-ban-027, identical)
- `evidence/compare/midgame-sbs-explosion.png` (a_crater r1-t1-exp-e10, identical)
- `evidence/compare/midgame-sbs-dance.png` (c_hit_round2 r1-t1-dance-2L, identical)

Palette is the oracle `.pal` (post-PALETTE remap) for both halves.

## Commands

```
$env:QB64_EXE="C:\Users\email\code\gorillas-port\qb64\qb64.exe"
powershell -NoProfile -File tools\oracle\capture-match.ps1 -Match <m>          # existing six
powershell -NoProfile -File tools\oracle\capture-match.ps1 -MoveFile <file>   # new three
npm.cmd run match-frames -- <move-file>
npm.cmd run compare-match -- <match>
node report\chk.cjs ; node report\sbs.cjs
```

Logs: `evidence/compare/midgame-run6.log` (six existing matches, full compare tables) and `midgame-run3.log` (three new).

## Not checked

- Why round 2 of g_negwind differs by 1 ULP (src/sim not read).
- Sound, and any screens beyond the frame hooks in FRAMES.md.
- Only one oracle build (QB64 V2.1); the hook set is the one the other chat defined, so a frame the hooks do not capture is not covered.
- A P1/P2 hit in a match with positive strong wind (seed 31337, wind 12) was probed but not captured.
