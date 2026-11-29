# Timing parity: the live game paces itself like the original

> **Snapshot, superseded by the merged state.** Written before PR #69 (original-style UI) was merged on 2026-11-28 (squash `55abfa0`). Where this report calls #69 a draft or unmerged, or names `GorillaCanvas.tsx`, `loop.ts`, `clampGetNum` or head commits that are not on main, that was true on its date. The current state is in `RESUME.md` and `BUILD_LOG.md`. Paths under `evidence/` are local to the author's machine (gitignored).

Branch `feat/original-timing`. Frames are untouched (the drift gate, `live-match.test.ts` and
compare-match are unchanged and green); only when each frame is shown changed.

## Model (`src/sim/timing.ts`)

| Item | Source (GORILLA.BAS) | Value used |
|---|---|---|
| `SUB Rest (t#)` waits until `TIMER - s# > MachSpeed * t# / SPEEDCONST` | 2079-2089 | strict `>` |
| `SPEEDCONST` | 123 | 500 |
| `MachSpeed = CalcDelay` (loop count in 0.5 s, machine dependent) | 339, 485-501 | assumed = `SPEEDCONST`, so Rest t waits t s before quantising (`MACH_SPEED`) |
| `MachSpeed * 1.3` | 437 | not applied: it sits in the CGA branch (mode 1), not SCREEN 9 |
| DOS TIMER advances on the BIOS PIT tick | n/a | 65536 / 1193182 = 54.925 ms (`TICK_SECONDS`); Rest waits the smallest whole tick count above its limit |
| PLAY without `MB` blocks for the music length; with `MB` it returns | QBasic | `parsePlay`, `playWaitSeconds` |
| `SLEEP 1` after each finished round | 1785 | `ROUND_END_SLEEP = 1` s |

One tunable: `PLAYBACK_SPEED` (default 1, `src/sim/timing.ts`) divides every wait at playback.

Wait points (a `Pace` passed through `PlotShotArgs.pace`; with no `pace` the code is exactly as before):

| Point | Source | Wait |
|---|---|---|
| gorilla throw pose, then `Rest .1` | 1873-1875 (PLAY is `MB`) | 2 ticks = 109.85 ms before `armsdown` |
| every banana loop iteration `Rest .02` | 1941 | 1 tick = 54.93 ms before the next banana frame |
| explosion contract step `Rest .005` (the `FOR 1 TO 100` spin at 563 is microseconds) | 559-567 | 1 tick per `exp-c*` step; expansion has none |
| `PLAY "MBO0L32EFGEFDC"` in DoExplosion | 547 | background, 0 |
| ExplodeGorilla `PLAY "MBO0L16EFGEFDC"` | 963 | background, 0; the SUB has no Rest |
| VictoryDance, 8 times: `PLAY "MFO0L32EFGEFDC"` then `Rest .2` | 2283-2297 | 0.4375 s + 4 ticks (0.2197 s) = 0.6572 s per pose |

PLAY parser (`src/sim/play-music.ts`, used by `parsePlay` in `timing.ts` and so by the audio layer):
`parsePlayEvents(music, state?)` returns `{ kind: 'note' | 'rest', frequency (Hz, 0 = rest), seconds (full
length), soundSeconds (MN 7/8, ML full, MS 3/4), volume (V/100), foreground }[]`. It follows QB64's
`sub_play` (`qb64/internal/c/parts/audio/out/audio.cpp`): T (outside 32-255 becomes 120), O0-6, `<` `>`
clamped, L1-64, notes with `#` `+` `-`, length 0-64 (0 = current L) and dots (1.5x, 1.75x), N0-84 (n = number - 33),
P1-64, V0-100, MN/ML/MS/MB/MF. Error-5 cases and the unsupported polyphony comma / `X` / `=` throw
`RangeError`. Frequency = 440 * 2^(n/12), n = semitone + (O-2)*12 - 9. One `PlayState` carries octave, tempo, L,
articulation, MB/MF and V between statements (QB64's statics). `foreground` is per event: events before the last
MB (or all when the statement ends in MF) block, the rest do not. No audio here.

Deviations and unverified: N0 is a rest (QBasic) while QB64 plays a ~60 Hz note; QB64's octave numbering may be
one octave off real DOS QBasic (not checked against DOS); `parsePlay`'s `background` is the end-of-statement MB
state, so a mid-string MB (not used by GORILLA.BAS) is only visible through `foreground` on the events.

## Wiring

- `live-match.ts`: `Playback.frames[i].waitBefore` (seconds between the previous frame and frame i)
  and `Playback.tailWait`; `frameTimes(pb, speed)` gives each frame's time. The tail of a round-ending
  hit is the `SLEEP 1`.
- `GorillaCanvas.tsx` replays on those times (requestAnimationFrame, a late display skips
  intermediate frames, the end state is the same).
- Retired: `src/render/loop.ts` and `loop.test.ts` (STEP_HZ = 50 fixed cadence, 20 ms per frame). Nothing else used them.
- `npm run timing -- <move-file>` prints per-throw wall time without a browser.

## Before and after (`npm run timing`, headless, from the schedule)

Before = one frame per 1/50 s (the old canvas), after = this model.

| Case | Before | After |
|---|---|---|
| one banana step | 20 ms | 54.9 ms |
| miss with crater (a_crater throw 1, 89 frames) | 1.78 s | 4.01 s |
| hit with explosion and dance (c_hit_round2 throw 1, 206 frames) | 4.12 s | 11.75 s (dance 8 x 0.657 = 5.26 s, SLEEP 1 s) |
| c_hit_round2 whole match (2 throws) | 7.22 s | 26.25 s |

(The old pace was the 50 Hz step, but a frame drawn per step that was also quantised to display
refresh could look faster in a browser; the figures above are the nominal schedule.)

## Tests

`src/sim/timing.test.ts` (Rest ticks 54.9/109.9/219.7 ms, exact-multiple rounding, PLAY 0.4375 s,
MB = 0, tempo/dots/N0/P, bad input) and `src/render/live-timing.test.ts` (waits on a real match:
pose/armsdown/ban-000, explosion steps, dance 0.4375 + 0.2197, SLEEP, and speed x4 changes only the
times while the journal and frame list stay identical).

## Ports research (`evidence/compare/ports-speed-research.md`, read after the merge)

It reaches the same banana step (one DOS tick, 54.9 ms) and the same dance estimate (about 0.66 s per pose). Differences:
- gorillapy and BrowserGORILLAS step the banana every 20 ms (the `Rest` argument, not the real wait). That is the sensible "fast" option; here it is `PLAYBACK_SPEED = 2.75` (54.9 / 20) in `src/sim/timing.ts`, which scales every wait, not only the banana's.
- It counts 8 notes in `EFGEFDC` and about 0.5 s wall time per PLAY; the string has 7 notes, and with the default MN articulation the 7/8 sounding plus 1/8 gap sum to 0.4375 s, which is what `parsePlay` returns.
- It notes that `MachSpeed = SPEEDCONST` is a modelling choice (CalcDelay is a per-machine loop count) and that real slow machines were compute-bound. Already listed below.
- The 20 ms alternative is the named constant `FAST_PLAYBACK_SPEED` (= `TICK_SECONDS / 0.02`, tested); set `PLAYBACK_SPEED` to it.

## Intro dance: blocking or not (decided from the source)

The intro PLAY strings (1289-1341) carry no MB/MF, so it depends on whether the mode carries over:
- QB64 `sub_play` (`qb64/internal/c/parts/audio/out/audio.cpp`, line 898 `static double mb = 0;`) keeps `mb` in a static. It is set by `MB` (line ~1195) and cleared only by `MF`; it is not reset at the start of a statement. So the mode of the last PLAY that named one persists into the next statement. Tempo, octave, L and articulation persist the same way.
- Execution order in GORILLA.BAS: `Intro` runs first (call at 229) and its only PLAY is line 1391 `PLAY "MBT160O1L8CDEDCDL4ECC"` (MB), then `GorillaIntro` (235) runs 1289-1341. No PLAY with MF runs in between (the only MF strings are the VictoryDance at 2287/2293, in the game).
- So under QB64 semantics the intro tunes at 1289, 1299, 1309, 1319, 1331 and 1339 are background and do not block: the intro waits are only the `Rest` values (1 s, 0.3 s x4, 0.1 s x8 rounded to ticks). `timing.test.ts` pins this with one shared `PlayState`.
- Unverified: real DOS QBasic's behaviour (the manual wording for MB/MF persistence was not read), and the intro is not in the live game scheduler (PR #69's UI holds its own nominal intro constants).

### Measured in QB64 (not DOS)

Mike expects the intro dance to wait for its tunes, so the source reading was tested by running QB64 (`qb64/qb64.exe`, compiled headless, run with a timeout, on this Windows host with a working audio device). Program: `evidence/oracle/play-block-probe.bas` plus `run-play-probe.ps1` (gitignored with the other oracle files; reproduced here in short). It issues the game's PLAY strings in game order with no `Rest`, and logs `TIMER(.001)` right before and after each call:

```basic
ON ERROR GOTO CatchAll            ' writes err/line/msg to the log, SYSTEM 3
SUB Timed (label$, music$)
  a = TIMER(.001): PLAY music$: b = TIMER(.001)
  PRINT #lf, label$; " | PLAY "; music$; " | gap="; b - a
END SUB
' mode A: Timed "line 1391 Intro", "MBT160O1L8CDEDCDL4ECC"   (the game's order: Intro first)
' mode B: no MB beforehand (fresh state)       mode C: an explicit "MF" first
' then 1289, 1299, 1309, 1319, then 4 x (1331, 1339), then controls "MFO0L32EFGEFDC" and "MBO0L32EFGEFDC"
```

| Call | A: MB at 1391 first (as the game runs) | B: fresh state | C: explicit MF first |
|---|---|---|---|
| 1289 (about 30 notes) | 0.005 s | 2.54 s | 2.53 s |
| 1299 | 0 | 2.97 s | 2.95 s |
| 1309 | 0 | 2.95 s | 2.92 s |
| 1319 | 0 | 2.90 s | 2.93 s |
| 1331 / 1339 (7 notes, T160, 8 calls) | 0 to 0.005 s | 0.27 to 0.44 s each | 0.27 to 0.45 s each |
| control `MF...` (VictoryDance string) | 15.5 s (it waits for everything queued) | 0.30 s | 0.30 s |
| control `MB...` (DoExplosion string) | 0 | 0 | 0 |

Conclusions (QB64 only):
- With the game's real order (mode A) none of the intro-dance PLAYs block: the MB from line 1391 persists, exactly as the source reading says. The tunes are queued and play one after another while the dance `Rest`s run, so the sound lags the pictures; the first foreground PLAY after them (the control) waited 15.5 s for the queue to drain.
- Without a prior MB (B, C) they block for the tune length: 1331/1339 about 0.3 s (the computed 0.328 s at T160; QB64 returned about 8% early, not explained), 1289-1319 about 2.5 to 3 s each.
- So whether the intro dance "waits for its tunes" depends only on the MB at line 1391. Mike's expectation fits the foreground case. If real DOS QBasic does not carry MB across statements (or its 32-note background buffer makes a long MB PLAY wait), the original would block; this measurement cannot show that.
- Tempo persisted too: the MF control ran at T160 (0.30 s, not the 0.4375 s of T120), as `PlayState` models.
- Decision: the live game is unaffected (it has no intro, and its strings carry explicit MB/MF). For PR #69's intro the faithful QB64 reading is background (A); to make the dance wait for its tunes, play them with a foreground state. Not verified on DOS.

## Oracle captures are unaffected

`tools/oracle/make-match-oracle.ps1` patches the oracle copy: every `PLAY` is removed (line 53), `MachSpeed = CalcDelay` becomes `MachSpeed = 1` so CalcDelay is not run (line 46, which also avoids the saturating SINGLE counter), `SUB Rest` exits at its first statement (line 56), and `SLEEP 1` becomes the final-frame hook (line 81). The port side feeds `doShot` no `pace` in `match-frames`, `compare-match` and the campaign, so the waits are never produced there. The timing work only adds an optional `pace` argument used by `LiveMatch`; the drift gate and the oracle frame tests are unchanged and green.

## Unverified

- Real machine pace: CalcDelay on Mike's 1991 target is unknown, so MachSpeed = SPEEDCONST is an
  assumption. On a fast machine the original waits much longer, on a slow one shorter.
- Rest starts at a random phase of the 18.2 Hz tick, so a real wait is between n-1 and n ticks;
  the model uses n.
- SLEEP 1 is modelled as exactly 1 s. PLAY strings are measured by reading the QBasic manual
  semantics, not against DOS or QB64 timing; QB64 may differ.
- Intro dance and sparkle screens (lines 1281-1343) are not in the live game and are not scheduled (see the intro section above).
- No browser run (Docker closed): `GorillaCanvas.tsx` timing is checked by typecheck/build and the pure schedule only.
