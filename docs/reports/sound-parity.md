# Sound parity: GORILLA.BAS PLAY tunes in the port

> **Snapshot, superseded by the merged state.** Written before PR #69 (original-style UI) was merged on 2026-11-28 (squash `55abfa0`). Where this report calls #69 a draft or unmerged, or names `GorillaCanvas.tsx`, `loop.ts`, `clampGetNum` or head commits that are not on main, that was true on its date. The current state is in `RESUME.md` and `BUILD_LOG.md`. Paths under `evidence/` are local to the author's machine (gitignored).

Branch `feat/original-sound`. Nobody has listened to this: there is no browser or speaker in the build environment. What is proved is timing and pitch arithmetic, by tests. (Update, #127: Mike has now listened. `sound-waveform-compare.md` compares recordings of real QBasic, QB64 and the port. It settles the octave and N0, and it fixes the click at the end of each note.)

## 1. Call sites in GORILLA.BAS (12 `PLAY`, 0 `SOUND`)

`grep` of the source finds no `SOUND` or `BEEP`. Every sound is a `PLAY`.

| Line | String | Where | Mode | Wiring |
|---|---|---|---|---|
| 547 | `MBO0L32EFGEFDC` | DoExplosion | background | live game (`doExplosion`, via `pace`) |
| 963 | `MBO0L16EFGEFDC` | ExplodeGorilla | background | live game |
| 1873 | `MBo0L32A-L64CL16BL64A+` | DoShot, throw sound | background | live game |
| 2287, 2293 | `MFO0L32EFGEFDC` | VictoryDance, 4 x 2 poses | foreground | live game |
| 1289 | `t120o1l16b9n0baan0bn0bn0baaan0b9n0baan0b` | GorillaIntro / intro tune, part 1 | inherits mode | the UI screens (PR #69, since merged) |
| 1299, 1309, 1319 | `o2l16e-9n0e-...`, `o2l16g-9...`, `o2l16b9...` | intro tune parts 2 to 4 | inherits mode | #69 |
| 1331, 1339 | `T160O0L32EFGEFDC` | intro dance poses | inherits mode | #69 |
| 1391 | `MBT160O1L8CDEDCDL4ECC` | "Press any key" | background | #69 |

"Inherits mode": QB64 keeps `mb`, `t`, `l`, `o`, `pause` and `v` in `static` variables, so a `PLAY` without `MB` or `MF` keeps the last mode (audio.cpp 898-905).

**Intro-dance mode: the timing session's answer is used, and my reading agrees.** The intro strings at 1289-1341 have no MB or MF. The timing session settled this in `docs/reports/timing-parity.md` (PR #103, from source; PR #104, measured in QB64 with `evidence/oracle/play-block-probe.bas`). `Intro` runs first and its only PLAY is line 1391 `MBT160...`. MB persists, so the intro tunes are background and do not block. The intro waits are only the `Rest` values. My own reading of `audio.cpp` gives the same result. `mb` is a function-level `static` (904) and is only changed by an explicit `MB` (1205-1216) or `MF` (1217-1223). The block-or-return choice at the end of `sub_play` reads that static (1516-1525). The sound code adds no rule of its own. It plays whatever `background` flag the shared `PlayState` gives. Neither reading has been checked against DOS QBasic.

**Dance length.** EFGEFDC is 7 notes. At T120 L32 each slot is 60/120 * 4/32 = 62.5 ms, so the tune is 0.4375 s, as the task description states. Under MN each note sounds for 54.7 ms and is followed by 7.8 ms of silence (`src/audio/audio.test.ts`). After the intro's T160 the same string lasts 0.328 s (section 5).

Lines 1289 to 1391 only run in the intro, which the main-branch live game does not have yet. They are rendered to WAV and wired when #69 is rebased.

## 2. QB64 semantics (internal/c/parts/audio/out/audio.cpp)

- Waveform: `GenerateWaveform` (674-761) steps `value` by `4*f/sr` and reverses at +-1 (718-755). That is a **triangle** wave, not the square wave of a PC speaker. The player uses `OscillatorNode` type `triangle`. Amplitude is `v/100`, default `v = 50`, so 0.5 (905, 1344). Frequency >= 20000 gives silence (698). Stereo, both channels equal.
- Note frequency: `n = semitone(letter) + (o - 2) * 12 - 9`, `f = 440 * 2^(n/12)` (1341, 1421-1443). Semitones C0 D2 E4 F5 G7 A9 B11; `+`/`#` add 1, `-` subtracts 1 (1293-1313). So O0 E is 82.41 Hz, O0 C is 65.41 Hz, O2 A is 440 Hz.
- Length: `length = 60/t * 4/l` seconds (928, 1285); an explicit number overrides `l` (1327); each dot adds half the previous (1334-1338). `T` range 32..255 (1175).
- MN/ML/MS: `pause` = 1/8, 0, 1/4 (1195-1203). A note of slot L sounds for `L*(1-pause)` and is followed by `L*pause` of silence (1344-1350). Default is MN.
- `P n`: silence of that length (1122-1136).
- MB/MF: all output goes into one raw queue (`SendWaveformToQueue`, 788-817). `MB` returns at once (1520). Foreground (`MF` or default) blocks until the queue has drained: `Sleep(remaining*950 - 250 ms)` (811-816). A later `PLAY` appends after unfinished audio. The `Rest` after an MF `PLAY` therefore starts after the tune ends, which is what the timing schedule already counts.
- `SOUND f, ticks`: `ticks / 18.2` seconds, 37 <= f <= 32767 (824-846), also blocking. Unused by this game.
- `O` accepts 0..6 (1260), `<` and `>` clamp at 0 and 6 (1478-1491).

## 3. Differences from QB64 that I chose, and why

- `N0` is a **rest** (QBasic rule). QB64's handler has no special case: `n = -33 + 0` (1245) would sound a 65 Hz blip. The intro tunes use `n0` between notes (1289 to 1319), where a rest is clearly what the author meant. Unverified against DOS.
- `N1..84` follow QB64 (`n = number - 33`, 1245), as the one parser in `src/sim/play-music.ts` (PR #101) does. Unused by the game apart from N0.
- Parser: since PR #101 the grammar lives in `src/sim/play-music.ts`, owned by the timing work; `parsePlay` maps its events to `{freq, fullSeconds, soundSeconds}` for `src/audio/`. The audio code has no parser of its own. History: PR #100 added pitch and note events to `parsePlay` in `timing.ts` before the timing chat's follow-up existed. PR #101 replaced that code with the timing chat's parser and kept the same event shape (`{freq, fullSeconds, soundSeconds}`). None of the #100 pitch code is left.
- Octave table is QB64's (O2 A = 440 Hz). My memory is that QBasic help puts middle C at octave 3, which would make DOS QBasic sound one octave lower than QB64. I could not confirm this from a source here. If it is true, every tune would need `octave - 1`. This is the largest unverified item. **Settled (#127): real QBasic under DOSBox-X plays O0 E at 82 Hz, the same octave as QB64, so no shift is needed. N0 is a rest there.**

## 4. What plays where

- `src/audio/scheduler.ts`: pure; note events to tones with start/stop; QB64 queue rules above.
- `src/audio/player.ts`: Web Audio. Created only when `AudioContext` exists (browser). Node tools, tests, `snapshot`, `compare` and `match-frames` never create it, so they are silent. Unlocks on the first key or pointer down. `M` toggles mute (not while typing in an input). Muted calls still advance the queue.
- `src/sim/timing.ts`: `parsePlay` now also returns note events and takes an optional `PlayState`. `WaitAccumulator` records each PLAY with its offset in the current wait bucket. The wait schedule is unchanged (`timing.test.ts`, `live-timing.test.ts` pass unmodified apart from the one `toEqual` that now also checks events).
- `src/render/live-match.ts`: `frames[].plays` and `tailPlays`; `playTimes(pb)` gives start times in seconds from the throw start.
- `GorillaCanvas.tsx`: at the start of each replay, schedules every call of the throw with its delay. Frames are never touched.

## 5. Finding for the timing schedule: tempo persists

QB64 `t` is static. After the intro's `T160` (1331, 1391) every game tune runs at 160: the dance is 7 x 46.9 ms = 0.328 s per pose, not 0.4375 s, so each dance pose is 0.109 s shorter on a real run that went through the intro. The main-branch live game starts without the intro and stays at T120, matching the current schedule and the oracle matches (which skip the intro). Once #69's intro is wired, one shared `PlayState` per game (supported now, `LiveMatch` already holds one) makes waits and sound follow the same state. Verified by `timing.test.ts` (T160 case).

## 6. Evidence

WAV files (22050 Hz, 16-bit mono, triangle, gitignored folder), made by `npm run sound-wavs`:

- `evidence/compare/audio/dance-2287.wav` (4 poses of the tune with Rest .2 gaps, 2.6 s)
- `evidence/compare/audio/throw-1873.wav` (0.25 s)
- `evidence/compare/audio/explosion-547.wav`, `gorilla-explosion-963.wav`
- `evidence/compare/audio/intro-1289-1319.wav` (11.8 s), `intro-dance-1331.wav`, `press-key-1391.wav`

Tests: `src/audio/audio.test.ts` (8: note frequencies, MN tail, MF block time, MB no block, queue after MB, rests and >= 20000 Hz, oscillator times with a fake context, mute keeps timing, no player in Node, WAV header and length), `src/render/live-sound.test.ts` (3: throw sound starts at 0 and does not block; a hit has 8 foreground dance tunes spaced 0.4375 s + 4 ticks; queue ends inside the round-end sleep), `src/sim/timing.test.ts` (events and persisted tempo). `npm run check` and `npm run build` green; all compare/drift gates in `check` stay at 0 px (frames are not touched).

## 7. Not verified

- Nobody has listened. Octave (section 3), N0 as rest, triangle vs square timbre, loudness.
- Browser autoplay unlock and the M key were not run in a browser.
- Real DOS speaker timing (the original also waits on the PC speaker); QB64 `Sleep(remaining*950-250)` is approximated by exact tune length.
- Queue backlog after the intro: on the UI (PR #69, now merged) the Intro (1391) and GorillaIntro tunes are background and queue about 12 s of audio. The scheduler queues later tunes behind it, as QB64 does. QB64 also makes the first foreground PLAY wait for that backlog (the timing chat measured 15.5 s, PR #104). The wait schedule does not model that, so on #69 the first dance pose would not wait for the backlog. This applies only when the view intro was watched.

## 8. PR #69 (feat/original-ui; merged 2026-11-28 as 55abfa0; text below is as of head 7a3481c)

Rebased on main 2b0b2c2, head 7a3481c. `Flow` takes an optional `sound` sink and holds one `PlayState`, which it passes to `LiveMatch` as `playState`. It sounds the Intro tune (1391) when the intro screen is drawn, a pose tune on each of the four GorillaIntro pose steps (1289-1319) and the dance tune on each of the eight dance steps (1331, 1339). Each throw's calls go through `playTimes()`. `OriginalUi` passes the Web Audio player, unlocks it on the first key or pointer down, and M toggles mute when no text, angle or velocity is being typed. Tests: two in `src/ui/flow.test.ts` (call order and modes, frames the same with and without a sink). `npm run check` (383 tests), `build` and `ui-screens` pass.
