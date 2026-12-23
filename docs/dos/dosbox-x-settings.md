# DOSBox-X settings record

Recorded 2026-11-27. DOSBox-X **2026.10.01** (exe file version, read from `dosbox-x.exe`; the `-version` flag did not return headless, see smoke runs). Install: a local DOSBox-X folder (set `DOSBOX_X` to its `dosbox-x.exe`, or `dosbox-x` on macOS), default/suggested DOS version and text options chosen in the installer.

> **Update 2026-11-27:** QBASIC.EXE has since been supplied. The pinned conf (`dosbox-x.pinned.conf`) is in use by `tools/dos/run-dos.mjs` and produced every real-QBasic result since (10,019 frames, 159 games). The "not supplied yet", "proposed" and "unproven" wording below is the state at the time of the first record.

> **Update 2026-12-22:** DOSBox-X **2026.12.01** (SDL2, arm64, Homebrew formula `dosbox-x`) on macOS with this pinned conf and `tools/dos/run-dos.mjs` gives the same bytes as the Windows runs (2026.10.01) on all 23 matches that have Windows data: 0 frame differences, and the float, rnd and round probes are byte-identical. `a_crater`: 374 of 374 `.attr` and 1500 of 1500 raw plane and event files equal, two runs identical (only `VER.TXT` differs). The TIMER probe differs by design (host clock). The Windows `events.json` was written by an older converter, so the raw `EVENTS.TXT` is the comparison.

Files in this folder:

- (`dosbox-x.mike.conf`, a full copy of Mike's active `dosbox-x.conf`, was removed in issue #173. Section 1 below records the only value that differs from the shipped defaults.)
- `dosbox-x.pinned.conf`: pinned profile for comparisons (used by `tools/dos/run-dos.mjs`).

## 1. Mike's install against shipped defaults

Mike's `dosbox-x.conf` lists 404 keys. It is identical to the shipped `dosbox-x.reference.conf` except for one value:

| Key | Mike's value | `reference.conf` |
|---|---|---|
| `[sdl] output` | `ttf` | `default` |

Against the 912-key `dosbox-x.reference.full.conf` (documented defaults) the only other differences are the shipped file's own reference-vs-full deviations, not choices Mike made:

| Key | `dosbox-x.conf` | `reference.full.conf` | Effect |
|---|---|---|---|
| `[sdl] windowposition` | empty | `-` | none (placement) |
| `[sdl] output` | `ttf` | `default` | text mode only, see below |
| `[printer] printoutput` | `printer` | `png` | none for us |
| `[dos] hard drive data rate limit` | `0` | `-1` | disk speed, none for us |
| `[dos] floppy drive data rate limit` | `0` | `-1` | disk speed, none for us |
| `[dos] file access tries` | `3` | `0` | file sharing retries, none for us |

Every other key Mike's file does not list takes the default in the full reference. So Mike's effective settings are the defaults plus `output=ttf`.

## 2. Settings that can change what we compare

Source for "default" and meaning: the comments in `dosbox-x.reference.full.conf` (DOSBox-X 2026.10.01) unless another link is given. "Could change" means vs QB64 and the port.

| Setting | Mike now | Default | Could change | Why |
|---|---|---|---|---|
| `[sdl] output` | `ttf` | `default` | pixels (text mode only) | TTF output draws text with a host TrueType font, not the VGA/EGA ROM glyphs. The conf says it switches to `outputswitch` (`auto`) when a graphical mode is requested, so SCREEN 9 itself is unaffected, but any text screen (intro, QBasic editor, prompts) would render with different glyphs. Pin `surface`. |
| `[sdl] windowresolution`, `fullscreen`, `autolock` | `original`, false, false | same | none for captured data | Window size only. Screenshots via the capture hotkey are taken from the emulated frame, not the window (A, not tested). |
| `[dosbox] machine` | `svga_s3` | `svga_s3` | pixels, palette | Machine sets the video card. SCREEN 9 is EGA 640x350x16. On an S3 SVGA the BIOS and palette path are VGA-style (64-colour EGA palette mapped through the 256-entry DAC); on `ega` it is the native 6-bit EGA palette. GORILLA.BAS uses `PALETTE`, so this matters. Pin `ega`. |
| `[dosbox] memsize` | 16 | 16 | none | QBasic fits in conventional memory. |
| `[dosbox] synchronize time` | false | false | timing | Keeps emulated clock off the host clock. Good for determinism, keep false. |
| `[dosbox] captures` | `capture` | `capture` | none | Output directory of screenshots/audio/video. |
| `[render] aspect` | false | false | pixels of screenshots | Aspect correction only changes how the window is scaled. Keep false. |
| `[render] scaler` | `normal2x` | `normal2x` | window pixels, not emulated frame | The conf says scalers are ignored for TTF output. Pin `none` so any captured window equals the emulated frame. |
| `[render] frameskip` | 0 | 0 | none when 0 | Non-zero would drop displayed frames. |
| `[render] doublescan`, `char9` | true, true | true, true | text pixels | 9-dot text cells and double-scan of 200-line modes. Not used in SCREEN 9 graphics, affects text screens. Left default. |
| `[cpu] core` | `auto` | `auto` | timing | `auto` can switch to the dynamic core, whose instruction timing differs. Pin `normal`. |
| `[cpu] cputype` | `auto` (486) | `auto` | maths, timing | Sets instruction set and cycle model. QBasic 1.1 targets 8086+, so any is valid. Pin `486` explicitly so a later default change cannot alter it. |
| `[cpu] cycles` | `auto` | `auto` | timing | `auto` adapts to what the program needs, so QBasic loop speed (GORILLA.BAS delay loops, `TIMER`-based waits) varies by host load. Pin `fixed 30000` (a value, not a measured match to a real PC; to be calibrated against `timer-readings.bas`). |
| `[cpu] fpu` | `true` | `true` | maths | With FPU on, QBasic can use 80-bit x87 instructions; with `false` it falls back to its software emulator, giving different last bits in float results. The research report notes DOSBox forks may only give 64-bit precision on some builds (A). Comparing both settings is a planned experiment; the pinned profile keeps `true`. |
| `[cpu] turbo`, `cycleup/down` | false, 10/20 | same | timing | Hotkeys that change speed at runtime. Not used unattended. |
| `[dos] ver` | empty (internal default) | empty | text, behaviour | Reported DOS version for `ver`. Programs checking the version may change paths. Pinned to `6.22` (the DOS QBasic 1.1 shipped with, A). The smoke run could not confirm what `ver` printed. |
| `[dos] keyboardlayout` | `auto` | `auto` | text input | Auto picks from the host. Pin `us`. |
| `[dos] country`, `codepage` | empty | empty | text glyphs (codepage 437 vs others) | Affects characters 128-255 (box drawing in GORILLA's intro). Pin country `1`. Codepage left default (437 for US). |
| `[ttf] *` (font, ptsize, winperc, colors, wp, lins/cols) | defaults | defaults | text glyphs | Only matter with `output=ttf`. Irrelevant once `output=surface`. |
| `[speaker] pcspeaker` | true | true | sound | QBasic `PLAY`/`SOUND` use the PC speaker via the PIT. DOSBox-X's speaker model is an emulation (A). `pcrate=65536` default. |
| `[sblaster] sbtype` | `sb16` | `sb16` | sound only | QBasic does not use a Sound Blaster. Pinned `none` to drop it. |
| `[mixer] rate/blocksize/prebuffer` | 48000/1024/25 | same | sound | Only audio output quality and latency. |
| `[midi]` | `intelligent`, `default` | same | none for QBasic | Not used. |
| `[capture] format`, `[dosbox] captures` | default | default | capture files | Video capture format and directory. `-silent` + capture behaviour not tested. |
| PIT / timer | no key set | n/a | timing | `TIMER` in QBasic is derived from the BIOS 18.2 Hz tick count and reported as DOS time in hundredths (measured later, `timerSeed` in `src/sim/game.ts`), driven by the emulated PIT, so it follows emulated time (cycles), not host time, when `synchronize time=false` (A). |
| `[dos] lfn`, `ems`, `umb`, `xms` | defaults | defaults | none for QBasic | Memory managers, no effect on drawing. |

Settings with "A" are assumptions, not tested here.

## 3. Pinned profile

`dosbox-x.pinned.conf` sets: `output=surface`, `machine=ega`, `scaler=none`, `core=normal`, `cputype=486`, `cycles=fixed 30000`, `fpu=true`, `sbtype=none`, `ver=6.22`, `keyboardlayout=us`, `country=1`. It is a separate file and does not edit Mike's conf. Use it with `dosbox-x.exe -conf docs\dos\dosbox-x.pinned.conf`.

Open choices for later runs: `fpu=false` (software floats), `machine=vgaonly` or `svga_s3` (to see if palette differs), different `cycles`. Record each variant as its own conf next to this one.

## 4. Smoke runs (headless)

- `dosbox-x.exe -version`: did not return within 20 s and was killed (one attempt). Version taken from the exe file properties.
- `dosbox-x.exe -conf docs\dos\dosbox-x.pinned.conf -silent -fastlaunch -nolog -time-limit 30 -c "mount c <tmp>" -c "c:" -c "ver > VER.TXT" -c "exit"`, hidden window: process exited by itself, exit code 0, no window visible to the tool, and **no VER.TXT was written**, so the reported DOS version is unconfirmed. Possible causes (not diagnosed, one attempt only): `-silent` exits before running `-c` commands, or redirection under `-c` does not apply. Next attempt should put the commands in `[autoexec]` and log via a batch file.

## 5. Needs QBASIC.EXE

Everything above is configuration only. Float probe, RNG probe, SCREEN 9 frame dump and `TIMER` tests all need QBASIC.EXE 1.1 in `evidence/dos/` (gitignored). Until then the pinned values (`cycles`, `ver`, `machine`) are unproven choices.
