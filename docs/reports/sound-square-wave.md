# Square wave for the qbasic target

Issue: [#129](https://github.com/MikeSherman/gorillas-port-unattended-prototype/issues/129). PR: (pending)

## Change
The render target now decides the wave shape, like pixels and timing. `qbasic` (the default) plays a square wave, as real QBasic's PC speaker and the YouTube reference recording do. `qb64` keeps the triangle that copies QB64's `GenerateWaveform`.
- `src/audio/types.ts`: `Tone.wave: 'triangle' | 'square'`.
- `src/audio/scheduler.ts`: `scheduleCall(call, now, queueEnd, target = DEFAULT_TARGET)` sets the wave and the gain. `SQUARE_GAIN = NOTE_GAIN / sqrt(3)` = 0.2887: a square of height g has sqrt(3) x the RMS of a triangle of the same height, so this gives equal RMS and a lower peak (0.289 against 0.5). Slots, queue end, MF block times and tone start/stop are the same in both targets (tested).
- `src/audio/player.ts`: `createPlayer(ctx, target)` and `createAudioPlayer(target)`; each oscillator gets `osc.type = tone.wave`. The target is chosen once when the player is made. `WAVE_TYPE` is gone.
- `src/audio/wav.ts`: `renderPcm` renders the square (+g for the first half of each cycle, -g for the second).
- `src/demo/sound-wavs.ts`: writes both `<tune>-qbasic.wav` and `<tune>-qb64.wav`.
- Note ends: PR #128's whole-cycle stop is kept for both shapes. A square then switches off after its falling half, from -g to 0, which is half the size of the tone's own edges (2g), so there is no click. The test checks every note of the 7 tunes.

## Tests (`src/audio/audio.test.ts`)
- qb64 PCM of all 7 tunes (22050 Hz) has the same sha256 as rendered by origin/main 92880ee (`daea6803...6e8e2`, computed in two worktrees): byte-identical.
- default target is square; the square has two levels (+g, -g) and RMS within 10 % of the triangle's, with a lower peak.
- note ends are on whole cycles for the square; last sample at most one level.
- oscillator types: qbasic gives `square`, qb64 `triangle`.
- timing identical across targets. `npm run check`: typecheck, lint, 397 tests, all 0 px frame gates green.

## Comparison (press-key C quarter note, 130.8 Hz, harmonics relative to the fundamental)
| Source | H2 | H3 | H5 | H7 | H9 | RMS |
|---|---|---|---|---|---|---|
| Port qbasic (new) | 0 | 0.33 | 0.20 | 0.14 | 0.11 | 0.285 |
| Ideal square (1/n) | 0 | 0.33 | 0.20 | 0.14 | 0.11 | |
| YouTube recording | 0 | 0.40 | 0.21 | 0.14 | 0.09 | 0.113 (recording level, 0.384 peak) |
| DOSBox-X capture of real QBasic | 0.28 | 0.52 | 0.10 | 0.41 | 0.24 | 0.049 (capture level) |
| Port qb64 (unchanged) | 0 | 0.11 | 0.04 | 0.02 | 0.01 | 0.285 |

The new qbasic wave has the YouTube recording's shape (odd harmonics only, 1/n decay; the recording's weaker fundamental is its capture roll-off). The DOSBox-X capture has extra even harmonics from emulator resampling of a speaker that is a rough square; the port's ideal square is the clean version. Recording levels are capture settings and say nothing about the port's level; the port is at the same RMS as before so loudness does not jump when the target is switched. Pitch and timing comparisons are in `sound-youtube-compare.md` and are unchanged by this PR.

## WAVs (`evidence/compare/audio/`, 22050 Hz mono)
`dance-2287-qbasic.wav`, `dance-2287-qb64.wav`, `throw-1873-*`, `explosion-547-*`, `gorilla-explosion-963-*`, `intro-1289-1319-*`, `intro-dance-1331-*`, `press-key-1391-*` (each as `-qbasic.wav` and `-qb64.wav`). The older unsuffixed files are the previous triangle renders.

## Draft PR #69
Not touched. It creates its audio player with the default target, which is now qbasic, so it will sound square without edits once it is rebased onto this change; it needs this PR on main. When it gets a target setting it should call `createAudioPlayer(target)`.

Not checked: listening in a browser (no one has heard the square yet; level was matched by RMS, not by ear).
