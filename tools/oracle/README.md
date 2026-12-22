# QB64 oracle tools

Scripts that build and run the "oracle": the ORIGINAL GORILLA.BAS compiled with QB64, patched only enough to run unattended and dump its opening frame. The port is compared against that frame (`npm run compare`) and the committed fixtures in `src/render/__fixtures__/oracle-frame-*.rle` come from it.

## Not in this repo (bring your own)

- **The original `GORILLA.BAS`** (QBasic 1.1, Microsoft). It is NOT committed and must not be: neither the source text, nor patched copies (`GORILLA_oracle.BAS`), nor compiled exes, nor oracle images. `.gitignore` covers `evidence/`, where everything generated goes.
  Put your copy at `evidence\oracle\GORILLA.BAS`, or pass `-Source <path>`, or set `GORILLA_BAS=<path>`.
- **QB64** (tested with V2.1, Windows). Default `<repo>\qb64\qb64.exe`; or pass `-Qb64 <path>`, or set `QB64_EXE=<path>`.

`make-oracle.ps1` checks the expected source lines with short match strings only (e.g. `RANDOMIZE (TIMER)`, `DoSun SUNHAPPY`) and replaces them with harness code. It contains no verbatim copy of the original. If your copy differs (line numbers or text), it stops with the line it expected.

## Node builders (Windows, macOS, Linux)

`node tools/oracle/make-oracle.mjs` and `node tools/oracle/make-match-oracle.mjs`, with `--source <bas>` and `--out-dir <dir>`, write the same bytes as the two `.ps1` builders below (the `.ps1` stay until their callers move). The shared code is in `tools/lib/`. `node tools/lib/check-golden.mjs [--source <bas>]` builds all five patched files from your `GORILLA.BAS` and compares their SHA-256 with the PowerShell output (local only; CI tests the builders on a synthetic source, `tools/lib/make-synthetic-source.mjs`). `tools/oracle/templates/*.tpl` are byte-exact tails and are marked `-text` in `.gitattributes`: do not re-save them.

## Scripts (Windows PowerShell 5.1, run from the repo root)

| script | does |
|---|---|
| `make-oracle.ps1 [-Source <bas>] [-OutDir <dir>]` | writes `GORILLA_oracle.BAS` (patched copy) into `evidence\oracle\` |
| `capture.ps1 -Seed N [-NoHud] [-Rebuild] [-Qb64 <exe>] [-Source <bas>]` | builds the oracle if needed, runs it for seed N (60 s kill timeout), writes `evidence\oracle\oracle-N.attr/.pal/.json/.png`; with `-NoHud` it writes `oracle-N-nohud.*` instead, so the two captures never overwrite each other |
| `sidebyside.ps1 -Seed N` | `evidence\compare\side-by-side-N.png` (oracle left, port right) |
| `verify.ps1` | runs capture twice for 2024 and once for 7, prints hashes (repeatability check) |
| `attr-to-rle.mjs <seed> [--nohud]` (node) | turns a capture into the committed fixture `src/render/__fixtures__/oracle-frame-<seed>[-hud].rle` |
| `saveimage-sub.bas` | QB64 SaveImage SUB kept for reference (its BMP carries the unremapped palette; the `.attr` dump is authoritative) |

The exe runs in a scratch subfolder (QB64 programs change to their own folder at start), and results are moved to their final names afterwards.

## Typical run

```
powershell -File tools\oracle\capture.ps1 -Seed 2024 -Source D:\qbasic\GORILLA.BAS
npm run snapshot -- 2024 --target qb64
npm run compare -- 2024 --target qb64
powershell -File tools\oracle\capture.ps1 -Seed 2024 -NoHud
npm.cmd run compare -- 2024 --nohud --target qb64
```

In Windows PowerShell, `npm` resolves to `npm.ps1`, which drops the `--`, so npm swallows `--nohud` as its own flag. These are QB64 captures, so every command passes `--target qb64` (the default target is qbasic, which compares with real-QBasic frames; `--nohud` has no real-QBasic capture). Use `npm.cmd` (or `npx tsx src/tools/compare.ts 2024 --nohud --target qb64`) for flags; a bare seed works either way.

Outputs: `.attr` = 640x350 bytes, one attribute index per pixel (POINT), row-major. `.pal` = 16 x RGB from `_PALETTECOLOR` after the game's PALETTE remap. `.json` = seed, wind, lastBuilding, gorillas (PUT top-left of each 30x30 sprite box), building top-left corners.

## Mid-game match oracle (R1a)

Frame names and the move-file format are in `FRAMES.md`. Move files are in `tools\oracle\matches\`.

| script | does |
|---|---|
| `make-match-oracle.ps1 [-Source <bas>] [-OutDir <dir>]` | writes `GORILLA_match.BAS`: PLAY stripped, Rest and CalcDelay skipped, GetNum# replaced by the move file, explicit per-round seeds, frame hooks. The opening-frame oracle (`make-oracle.ps1`) is untouched |
| `capture-match.ps1 -Match <name> [-BanEvery K] [-Rebuild]` | builds/compiles if needed, runs the match, writes `evidence\oracle\oracle-<match>-<frame>.attr/.png`, `oracle-<match>-events.json`, `oracle-<match>.pal`. Warns if the moves ran out before the last round ended |
| `attr-to-png.mjs <dir> <match>` | PNGs from the attr frames and the palette (no dependencies) |

Frames are dumped from the QB64 screen image (`_MEMIMAGE`), about 2 ms each. The first dump of every run is also read with POINT (about 4 s) and compared; if the two differ, the run falls back to POINT for every frame (`dumpMode` in the events file). The exe accepts `nocheck` to skip that check, for probing only.

```
powershell -File tools\oracle\capture-match.ps1 -Match a_crater
powershell -File tools\oracle\capture-match.ps1 -Match f_floor -BanEvery 4
```

Port side and comparison (use the same `--ban-every k` / `-BanEvery k` on both sides; run `match-frames` first or every frame is `missing-port`):

```
npm run match-frames -- tools/oracle/matches/a_crater.txt --target qb64
npm run compare-match -- a_crater --target qb64
```

State on 2026-11-28: 20 matches (all 20 move files a to t are committed, plus the offtop_probe and ofs* cases, in `tools\oracle\matches\`), 0 px, events identical. All 20 are in the drift gate (`src/demo/midgame-oracle-gate.test.ts`, fixtures `src/demo/__fixtures__/oracle-<match>.hashes`, regenerate with `npx tsx src/demo/oracle-hashes.ts <match>...`). `f_floor` was captured with `-BanEvery 4` and the gate runs it with banEvery 4. The whole-game campaign (320 random games, `tools/campaign/`) also matched the oracle with 0 px and identical events. `verify.ps1` is an oracle determinism check (it does not compare the port to the oracle) and exits 1 if the 2024 repeat is not identical or seed 7 does not differ.
