# Sound clicks: waveforms of real QBasic, QB64 and the port

Issue #127. Mike heard clicks at the end of the port's sounds and not in the original. This report pins the cause by comparing recorded waveforms and shows the fixed port's note ends match QB64's.

**Cause:** the port stopped every note at exactly its sounding length (slot x 7/8 under MN). That is mid-cycle for almost every note, so the triangle wave jumped from up to 93 % of its peak straight to 0. A smooth triangle has no other step, so that jump is the click. QB64's `GenerateWaveform` keeps a note's samples only up to its last rising zero crossing (`waveend`, `audio.cpp` 742-760), so every QB64 note ends after a whole number of cycles, at 0. Real QBasic drives a PC speaker square wave, whose last edge is the same size as every other edge in the tone, so its end is nothing new to the ear either.

**Fix (PR, `src/audio/scheduler.ts`):** `wholeCycleSeconds(freq, soundSeconds)` stops each tone after its last whole cycle, as QB64 does. The fix is in the shared scheduler, so the Web Audio player (`osc.stop`) and the WAV render both get it. Slot lengths, queue end and MF block times are unchanged: only the tone stop moves, by less than one period, inside the silent part of the slot.

## 1. How each recording was made

All runs used the same PLAY strings, taken from GORILLA.BAS: throw 1873, explosion 547, gorilla explosion 963, dance 2287, intro dance 1331, intro tune 1289 and "press any key" 1391. Each tune starts from the default state (T120, MN), except 1331 and 1391, which set T160 themselves.

| Version | How | Format |
|---|---|---|
| Real QBasic 1.1 | `PROBE.BAS` (the 7 PLAY calls with TIMER waits between them) run by `qbasic /run` under DOSBox-X 2026.10.01 with `docs/dos/dosbox-x.pinned.conf` (PC speaker on, `sbtype=none`, mixer 48000 Hz). The audio was captured with DOSBox-X's own `DX-CAPTURE /A /-D qbasic /run probe.bas` in `[autoexec]`. That needs no speaker and no hotkey: the WAV goes to the `capture` folder. Sending Ctrl+F6 to the window did not record anything. | 48 kHz stereo WAV, 17.8 s |
| QB64 | `ptest.bas` (one tune per run, chosen by `COMMAND$`) compiled with a scratch copy of `qb64/` whose `audio.cpp` writes every buffer `SendWaveformToQueue` receives to `qbaudio.raw`. These are the exact samples QB64 queues for playback, before the device. The repo's `qb64/` was not changed. | int16 stereo, 48 kHz (frequency check: E0 = 82.40 Hz at 48000) |
| Port, before | the `src/audio` scheduler + `renderPcm` at 22050 Hz, as `npm run sound-wavs` renders, origin/main 1379f5f | 22050 Hz mono WAV |
| Port, after | the same with the fix | 22050 Hz mono WAV |

Tunes were aligned on their own first sample (QB64, port) or on the first speaker edge of the first note (QBasic). The measurement scripts and all recordings are in `evidence/compare/sound-waveform/` (gitignored): `wav/qbasic-dosbox-x.wav`, `wav/qb64-<tune>.wav` (+ `.raw`), `wav/port-before/`, `wav/port-after/`, plus `compare.mjs`, `wavlib.mjs`, `port-render.mts`, `ptest.bas`, `PROBE.BAS`.

"End jump" is the last nonzero sample of a note, as a fraction of the 0.5 peak: the size of the step to silence. For a cut at a zero crossing it is about one sample step of the triangle (4f/rate of full scale, so larger at 22050 Hz than at 48000 Hz).

## 2. Results per tune

The QBasic column is the speaker's square wave; its length is first to last edge plus half a period. Port start times are the same before and after the fix (timing unchanged), so only the "after" sound length is shown.

### Dance (2287, `MFO0L32EFGEFDC`)

| # | QBasic f Hz | QBasic start / sound ms | QB64 f Hz | QB64 start / sound ms | QB64 end jump | port f Hz | port start / sound ms before | before end jump | after sound ms | after end jump |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 E | 82.0 | 0.0 / 42.7 | 82.4 | 0.0 / 48.5 | 0.013 | 82.4 | 0.0 / 54.6 | 0.016 | 48.5 | 0.019 |
| 2 F | 87.0 | 54.3 / 51.7 | 87.3 | 56.4 / 45.8 | 0.008 | 87.3 | 62.5 / 54.6 | **0.931** | 45.8 | 0.019 |
| 3 G | 98.0 | 113.7 / 51.0 | 98.0 | 110.0 / 51.0 | 0.008 | 98.0 | 125.0 / 54.6 | **0.596** | 51.0 | 0.018 |
| 4 E | 82.0 | 174.7 / 48.8 | 82.4 | 168.9 / 48.5 | 0.013 | 82.4 | 187.5 / 54.6 | 0.016 | 48.5 | 0.019 |
| 5 F | 87.0 | 234.3 / 51.7 | 87.3 | 225.3 / 45.8 | 0.008 | 87.3 | 250.0 / 54.6 | **0.931** | 45.8 | 0.019 |
| 6 D | 73.0 | 295.4 / 47.9 | 73.4 | 278.9 / 54.4 | 0.014 | 73.4 | 312.5 / 54.6 | 0.035 | 54.4 | 0.018 |
| 7 C | 65.0 | 356.3 / 46.2 | 65.4 | 341.2 / 45.8 | 0.009 | 65.4 | 375.0 / 54.6 | **0.286** | 45.8 | 0.016 |

Click at the tune end: QBasic no (last edge 0.074 vs mean edge 0.066), QB64 no, port before **yes** (C ends at 0.286 of peak), port after no.

### Throw (1873, `MBo0L32A-L64CL16BL64A+`)

| # | QBasic f / start / sound | QB64 f / start / sound / jump | port before f / start / sound / jump | after sound / jump |
|---|---|---|---|---|
| 1 A- | 104.0 / 0.0 / 48.1 | 103.8 / 0.0 / 48.1 / 0.013 | 103.8 / 0.0 / 54.6 / **0.677** | 48.1 / 0.035 |
| 2 C (L64) | 65.0 / 58.8 / 30.8 | 65.4 / 56.0 / 15.2 / 0.010 (one cycle) | 65.4 / 62.5 / 27.3 / **0.869** | 15.2 / 0.013 |
| 3 B | 123.0 / 85.9 / 105.7 | 123.5 / 75.2 / 105.3 / 0.008 | 123.5 / 93.8 / 109.3 / 0.020 | 105.2 / 0.036 |
| 4 A+ (L64) | 117.1 / 208.4 / 21.4 | 116.5 / 196.1 / 25.7 / 0.016 | 116.7 / 218.8 / 27.3 / **0.706** | 25.7 / 0.034 |

Tune end click: QBasic no, QB64 no, port before **yes** (0.706), after no.

### Explosion (547, `MBO0L32EFGEFDC`)

Same notes and lengths as the dance (it is the same string in MB mode): identical numbers to the dance table, port before end jumps 0.016 / 0.931 / 0.596 / 0.016 / 0.931 / 0.035 / 0.286, after 0.016-0.019. Click: QBasic no, QB64 no, port before **yes**, after no.

### Gorilla explosion (963, `MBO0L16EFGEFDC`)

| # | QBasic f / sound ms | QB64 f / sound ms / jump | port before sound / jump | after sound / jump |
|---|---|---|---|---|
| 1 E | 82.0 / 103.7 | 82.4 / 109.2 / 0.009 | 109.3 / 0.027 | 109.2 / 0.018 |
| 2 F | 87.0 / 109.2 | 87.3 / 103.0 / 0.015 | 109.3 / 0.170 | 103.0 / 0.016 |
| 3 G | 98.0 / 107.1 | 98.0 / 102.0 / 0.008 | 109.3 / **0.844** | 102.0 / 0.018 |
| 4 E | 82.0 / 103.7 | 82.4 / 109.2 / 0.009 | 109.3 / 0.027 | 109.2 / 0.018 |
| 5 F | 87.0 / 109.2 | 87.3 / 103.0 / 0.015 | 109.3 / 0.170 | 103.0 / 0.016 |
| 6 D | 73.0 / 109.6 | 73.4 / 108.9 / 0.009 | 109.3 / 0.097 | 108.9 / 0.023 |
| 7 C | 65.0 / 107.7 | 65.4 / 107.0 / 0.011 | 109.3 / **0.595** | 106.9 / 0.022 |

Click: QBasic no, QB64 no, port before **yes**, after no.

### Intro dance (1331, `T160O0L32EFGEFDC`)

QB64 sound per note 36.4 / 34.3 / 40.8 / 36.4 / 34.3 / 40.8 / 30.5 ms, port after identical to 0.1 ms; port before 41.0 ms each with end jumps 0.501 / 0.302 / 0.053 / 0.501 / 0.302 / 0.026 / **0.714**, after 0.014-0.026. QBasic frequencies 82 / 87 / 98 / (82+87, merged by the note detector) / 73 / 65 Hz. Click: QBasic no, QB64 no, port before **yes**, after no.

### Intro tune (1289, `t120o1l16b9n0baan0b...`)

QBasic and port: B 247 Hz and A 220 Hz notes, the `b9` notes 194 ms, the others 109 ms, starts within 1-35 ms (the port's 125 ms slots vs QBasic's tick-paced notes). QBasic plays **no** sound for `n0`: it is a rest, as the port treats it. QB64 sounds `n0` as a 65.4 Hz note of 107 ms (rows of 65.4 Hz in its dump), as `sound-parity.md` section 3 predicted from the source. End jumps: port before 0.040-0.181, after 0.046-0.085 (one to two sample steps of a 247 Hz triangle at 22050 Hz), QB64 0.011-0.025 (48 kHz). The B and A notes are high enough that the cut was small; this tune clicked least.

### Press any key (1391, `MBT160O1L8CDEDCDL4ECC`)

| # | QBasic f / sound | QB64 f / sound / jump | port before sound / jump | after sound / jump |
|---|---|---|---|---|
| 1 C | 131.0 / 160.3 | 130.8 / 160.5 / 0.018 | 164.0 / 0.192 | 160.5 / 0.042 |
| 2 D | 147.0 / 163.3 | 146.8 / 163.4 / 0.008 | 164.0 / 0.317 | 163.4 / 0.030 |
| 3 E | 165.0 / 163.6 | 164.8 / 163.8 / 0.019 | 164.0 / 0.112 | 163.8 / 0.038 |
| 4 D | 147.0 / 163.3 | 146.8 / 163.4 / 0.008 | 164.0 / 0.317 | 163.4 / 0.030 |
| 5 C | 131.0 / 164.1 | 130.8 / 160.5 / 0.018 | 164.0 / 0.192 | 160.5 / 0.042 |
| 6 D | 147.0 / 163.3 | 146.8 / 163.4 / 0.008 | 164.0 / 0.317 | 163.4 / 0.030 |
| 7 E (L4) | 165.0 / 333.3 | 164.8 / 327.6 / 0.012 | 328.1 / 0.283 | 327.6 / 0.045 |
| 8 C (L4) | 131.0 / 335.9 | 130.8 / 321.0 / 0.015 | 328.1 / **0.336** | 321.0 / 0.038 |
| 9 C (L4) | 131.0 / 332.0 | 130.8 / 321.0 / 0.015 | 328.1 / **0.336** | 321.0 / 0.038 |

Click: QBasic no, QB64 no, port before **yes**, after no.

## 3. Plots

In `evidence/compare/sound-waveform/` (gitignored). Each PNG has one row per version, top to bottom: **real QBasic (green), QB64 (purple), port before (red), port after (blue)**. The pink line marks the end of the tune or note.

- `end-<tune>.png`: last 70 ms and 50 ms after the end of each tune (`dance`, `throw`, `explosion`, `gexplosion`, `introdance`, `intro`, `presskey`).
- `note-end-<tune>.png`: 6 ms either side of the end of the note with the port's largest jump (dance: note 2 F, where the red trace drops from -0.47 to 0 in one sample).
- `tune-<tune>.png`: whole tune.

## 4. Do the originals click?

- **Real QBasic (DOSBox-X PC speaker):** no extra click at note or tune ends. The speaker output is a square wave. Every note ends on an ordinary edge (the last step at each tune end is 0.060-0.075 of full scale, the mean edge in the tune is 0.063-0.066), and then the level is held and drifts back to rest through DOSBox-X's output filter, with no jump. The only step that is not part of the tone is at the **start** of each tune: the speaker is switched on and held at one level for 58-67 ms (about one 55 ms timer tick) before the first note's edges begin. That is a soft thump at the start, not at the end, and the port does not reproduce it. MN gaps are held levels too, about 10-15 ms long. These are DOSBox-X's speaker model; real hardware was not measured (section 6).
- **QB64:** no. Every note ends at its last rising zero crossing, with end jumps of 0.008-0.025 of peak (one sample step).
- **Port before the fix:** yes. Of the 7 game tunes, every one has notes ending with jumps of 0.17-0.93 of the peak. The worst is F at 87.3 Hz in the dance and explosion: 54.7 ms is 4.77 cycles, so the wave is cut near its trough.
- **Port after the fix:** no. End jumps 0.013-0.085 (one or two sample steps at 22050 Hz), and every note's sounding length equals QB64's to 0.1 ms.

## 5. Where else the port differs (not changed here)

- **Timing:** QB64 shortens each note's queued audio to its whole cycles, so its tunes play slightly faster than their slots (dance 0.395 s of samples instead of 0.4375 s); the port keeps the full slots, as the timing work and its tests require. Real QBasic's notes sit on its own tick-paced schedule, with slots of about 54-61 ms for L32 at T120. Only the tone stop moved in the port.
- **Wave shape:** triangle (QB64) vs square (PC speaker). The port follows QB64. The square is louder in harmonics; switching would be a timbre choice for Mike.
- **Pitch:** real QBasic's frequencies equal QB64's within the PIT divisor rounding (E0 82.0 vs 82.4, B1 247.0 vs 246.9). QBasic O0 is the same octave as QB64 O0, so the octave question open in `sound-parity.md` is answered: no octave shift.
- **N0:** a rest in real QBasic, confirmed. The port treats it as a rest; QB64 sounds a 65 Hz blip.
- **Tune start:** QBasic's ~60 ms speaker-on hold before the first note is not reproduced.

## 6. YouTube and other recordings

Asked to use gameplay videos from real DOS hardware as a fourth reference. Result: none could be used.

- YouTube search pages could not be read: `web_fetch` of `youtube.com/results?search_query=qbasic+gorillas+real+hardware+pc+speaker` and `...=gorilla.bas+real+hardware` returned no readable content (114 and 53 bytes). Web searches (`site:youtube.com QBasic Gorillas gameplay`, and searches for real-hardware 286/386/486/PS/1 recordings) returned no video pages. No video URL, title, setup or timestamps could be confirmed, so none are listed. The sandbox shell has no network access, so audio could not have been downloaded anyway.
- The [VGMPF page for QBasic Gorillas](https://www.vgmpf.com/Wiki/index.php?title=QBasic_Gorillas_(DOS)) has three recordings (Title, Introduction, Explosion and Victory Dance). Its game-rip notes say they were recorded during emulated playback in DOSBox, so they are not a hardware reference. They were not downloaded.
- Mike's own listening (the original does not click, the port does) is the hardware-side reference used. If a real-hardware recording is wanted later, Mike offered to supply one.

## 7. Not checked

- Real PC hardware (only DOSBox-X's PC speaker model).
- The Web Audio path in a real browser. The scheduler change moves `osc.stop` to the whole-cycle time. The `triangle` OscillatorNode starts at phase 0 rising, so that time is a rising zero crossing. This was not listened to here, and the oscillator's band-limiting leaves small ripple near the corners.
- A note shorter than one cycle keeps its full length (QB64 does the same). No GORILLA.BAS note is that short: the shortest, the throw's L64 C at T120 (27.3 ms = 1.79 cycles of 65.4 Hz), keeps one whole cycle, as in QB64.
