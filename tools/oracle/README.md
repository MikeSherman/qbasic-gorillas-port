# QB64 oracle tools

Scripts that build and run the "oracle": the ORIGINAL GORILLA.BAS compiled with QB64, patched only enough to run unattended and dump its opening frame. The port is compared against that frame (`npm run compare`) and the committed fixtures in `src/render/__fixtures__/oracle-frame-*.rle` come from it.

All scripts are Node (`.mjs`, no dependencies) and run the same on Windows, macOS and Linux, from any folder. Flags are long and kebab-case (`--ban-every`, `--no-hud`). The shared code is in `tools/lib/`.

## Not in this repo (bring your own)

- **The original `GORILLA.BAS`** (QBasic 1.1, Microsoft). It is NOT committed and must not be: neither the source text, nor patched copies (`GORILLA_oracle.BAS`), nor compiled exes, nor oracle images. `.gitignore` covers `evidence/`, where everything generated goes.
  Put your copy at `evidence/oracle/GORILLA.BAS`, or pass `--source <path>`, or set `GORILLA_BAS=<path>`.
- **QB64** (tested with V2.1). Default `<repo>/qb64/qb64` (`qb64.exe` on Windows); or pass `--qb64 <path>`, or set `QB64_EXE=<path>`. On macOS see the next section.

The builders check the expected source lines with short match strings only (e.g. `RANDOMIZE (TIMER)`, `DoSun SUNHAPPY`) and replace them with harness code. They contain no verbatim copy of the original. If your copy differs (line numbers or text), they stop with the line they expected.

## QB64 on macOS

The frames only match the Windows ones with an **x86_64** QB64 run under Rosetta. The **arm64** build does not match (0 of 374 `.attr` for `a_crater`): its `CINT` rounds half away from zero and its sin/cos differ in the last bits. The tarball's own binary is x86_64, but the Command Line Tools have no x86_64 compiler slice, so QB64 needs its build step redone and wrapper scripts on `PATH`. Measured on an Apple M-series Mac on 2026-12-22 (QB64 V2.1, git 47f5044):

| QB64 build on the Mac | frames (`.attr`) vs Windows | `events.json` vs Windows |
|---|---|---|
| arm64 | different | different |
| x86_64 under Rosetta | identical in all 23 matches checked | identical in 13 of 20 matches; 7 differ in the last bits of the banana `xHex`/`yHex` (Apple libm sin/cos, Windows used x87 `fsin`/`fcos`) |
| x86_64 under Rosetta, with sin/cos replaced by the x87 instructions (a header added with `-include` to `internal/c/makeline_osx.txt`, defining `sin`/`cos` as inline `fsin`/`fcos`) | identical | identical in 20 of 20 |

So use the **x86_64 build with the x87 sin/cos header** when the banana hex matters (`compare-match` events, the drift gate fixtures). The plain x86_64 build is enough for frames only. The steps:

1. Unpack the `osx` tarball of the QB64 release and copy the folder. Run the QB64 setup commands for it (`setup_osx.command` without its last line, which starts the IDE), with `-arch x86_64` on the `clang++` calls.
2. Put wrappers named `clang`, `clang++`, `gcc`, `g++`, `ar`, `ranlib`, `libtool` and `strip` first on `PATH`; each runs `/usr/bin/arch -arm64 /usr/bin/<tool> -arch x86_64 "$@"`.
3. For the x87 build, save the header below as `qb64-x87.h` and put `-include <path>/qb64-x87.h` right after `clang++` on the first line of `internal/c/makeline_osx.txt`.
4. Point the tools at it: `export QB64_EXE=<folder>/qb64` (or `--qb64`), with the wrapper folder first on `PATH` for every capture, because QB64 compiles each program with those tools.

```c
#include <cmath>
#include <math.h>
static inline double qb_fsin(double x){double r;__asm__("fsin":"=t"(r):"0"(x));return r;}
static inline double qb_fcos(double x){double r;__asm__("fcos":"=t"(r):"0"(x));return r;}
#define sin(x) qb_fsin(x)
#define cos(x) qb_fcos(x)
```

Checked 2026-12-22 on the Mac with the x86_64 + x87 build: `capture-match.mjs --match a_crater` gave 374 of 374 `.attr`, `events.json` and `.pal` byte-identical to the Windows capture, and `capture.mjs --seed 2024` gave identical `.attr`, `.pal` and `.json`.

## Scripts (run from anywhere)

`capture-match.ps1` and `make-match-oracle.ps1` (Windows PowerShell 5.1) stay for now: `tools/campaign/run-campaign.ps1` still calls the first, which calls the second. They are the old versions of `capture-match.mjs` and `make-match-oracle.mjs`; use the `.mjs`. The campaign PR deletes both with `run-campaign.ps1`.

| script | does |
|---|---|
| `make-oracle.mjs [--source <bas>] [--out-dir <dir>]` | writes `GORILLA_oracle.BAS` (patched copy) into `evidence/oracle/` |
| `make-match-oracle.mjs [--source <bas>] [--out-dir <dir>]` | writes `GORILLA_match.BAS`: PLAY stripped, Rest and CalcDelay skipped, GetNum# replaced by the move file, explicit per-round seeds, frame hooks. The opening-frame oracle (`make-oracle.mjs`) is untouched |
| `capture.mjs --seed N [--no-hud] [--rebuild] [--qb64 <exe>] [--source <bas>]` | builds the oracle if needed, runs it for seed N (60 s kill timeout), writes `evidence/oracle/oracle-N.attr/.pal/.json/.png`; with `--no-hud` it writes `oracle-N-nohud.*` instead, so the two captures never overwrite each other. A HUD capture also writes `evidence/compare/side-by-side-N.png` (oracle left, port right; the port frame comes from `src/demo/snapshot.ts --target qb64` if `evidence/scene-N.attr` is missing) using `tools/dos/side-by-side.mjs`, which replaced `sidebyside.ps1` |
| `capture-match.mjs --match <name> [--move-file <path>] [--ban-every K] [--top] [--rebuild] [--qb64 <exe>] [--source <bas>]` | builds/compiles if needed, runs the match (15 min kill timeout), writes `evidence/oracle/oracle-<match>-<frame>.attr/.png`, `oracle-<match>-events.json`, `oracle-<match>.pal`. Warns if the moves ran out before the last round ended. Replaces an earlier capture of the same match |
| `verify.mjs [--qb64 <exe>] [--source <bas>]` | runs capture twice for 2024 and once for 7, prints hashes (repeatability check). Exits 1 if the 2024 repeat is not identical or seed 7 does not differ |
| `run-edge.mjs --name <n> --target-sec-of-day <s> [--secs 30]` | runs the TIMER edge probe `tools/oracle/timer-edges` (built by hand from `timer-edges.bas`) with a per-process `TZ` so the local clock reads `<s>` at launch; writes `<n>.meta.txt`. The fixture `src/sim/__fixtures__/qb64-timer-edges.txt` came from it |
| `run-endless.mjs --move-file <path> [--seconds 120] [--every 30000] [--no-top]` | runs the match exe under a wall-clock limit and prints how far it got (see `matches/ofs3_endless.txt`). Needs `capture-match.mjs` to have built the exe. The old peak-memory figure is not printed |
| `attr-to-png.mjs <dir> <match>` | PNGs from the attr frames and the palette (no dependencies). Also exports `attrToPng` and `convertMatch`, which the capture scripts use |
| `attr-to-rle.mjs <seed> [--nohud]` | turns a capture into the committed fixture `src/render/__fixtures__/oracle-frame-<seed>[-hud].rle` |
| `saveimage-sub.bas` | QB64 SaveImage SUB kept for reference (its BMP carries the unremapped palette; the `.attr` dump is authoritative) |

`node tools/lib/check-golden.mjs [--source <bas>]` builds all five patched files from your `GORILLA.BAS` and compares their SHA-256 with the Windows ones (local only; CI tests the builders on a synthetic source, `tools/lib/make-synthetic-source.mjs`). `tools/oracle/templates/*.tpl` are byte-exact tails and are marked `-text` in `.gitattributes`: do not re-save them.

The tests (`oracle.test.mjs`, in `npm test`) use a stub QB64: a Node script, `testdata/stub-oracle-exe.mjs`, that writes the files the real exe writes. They need neither QB64 nor `GORILLA.BAS`.

The exe runs in a scratch subfolder of `evidence/oracle/` (QB64 programs change to their own folder at start), and results are moved to their final names afterwards.

## Typical run

```
node tools/oracle/capture.mjs --seed 2024 --source /path/to/GORILLA.BAS
npm run snapshot -- 2024 --target qb64
npm run compare -- 2024 --target qb64
node tools/oracle/capture.mjs --seed 2024 --no-hud
npm run compare -- 2024 --nohud --target qb64
```

These are QB64 captures, so every command passes `--target qb64` (the default target is qbasic, which compares with real-QBasic frames; `--nohud` has no real-QBasic capture). On Windows PowerShell 5.1 use `npm.cmd` for the commands with flags after `--`: `npm` resolves to `npm.ps1`, which drops the `--`.

Outputs: `.attr` = 640x350 bytes, one attribute index per pixel (POINT), row-major. `.pal` = 16 x RGB from `_PALETTECOLOR` after the game's PALETTE remap. `.json` = seed, wind, lastBuilding, gorillas (PUT top-left of each 30x30 sprite box), building top-left corners.

## Mid-game match oracle (R1a)

Frame names and the move-file format are in `FRAMES.md`. Move files are in `tools/oracle/matches/`.

Frames are dumped from the QB64 screen image (`_MEMIMAGE`), about 2 ms each. The first dump of every run is also read with POINT (about 4 s) and compared; if the two differ, the run falls back to POINT for every frame (`dumpMode` in the events file). The exe accepts `nocheck` to skip that check, for probing only.

```
node tools/oracle/capture-match.mjs --match a_crater
node tools/oracle/capture-match.mjs --match f_floor --ban-every 4
```

Port side and comparison (use the same `--ban-every k` on both sides; run `match-frames` first or every frame is `missing-port`):

```
npm run match-frames -- tools/oracle/matches/a_crater.txt --target qb64
npm run compare-match -- a_crater --target qb64
```

State on 2026-11-28: 20 matches (all 20 move files a to t are committed, plus the offtop_probe and ofs* cases, in `tools/oracle/matches/`), 0 px, events identical. All 20 are in the drift gate (`src/demo/midgame-oracle-gate.test.ts`, fixtures `src/demo/__fixtures__/oracle-<match>.hashes`, regenerate with `npx tsx src/demo/oracle-hashes.ts <match>...`). `f_floor` was captured with `--ban-every 4` and the gate runs it with banEvery 4. The whole-game campaign (320 random games, `tools/campaign/`) also matched the oracle with 0 px and identical events. `verify.mjs` is an oracle determinism check (it does not compare the port to the oracle).
