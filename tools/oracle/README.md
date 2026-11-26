# QB64 oracle tools

Scripts that build and run the "oracle": the ORIGINAL GORILLA.BAS compiled with QB64, patched only enough to run unattended and dump its opening frame. The port is compared against that frame (`npm run compare`) and the committed fixtures in `src/render/__fixtures__/oracle-frame-*.rle` come from it.

## Not in this repo (bring your own)

- **The original `GORILLA.BAS`** (QBasic 1.1, Microsoft). It is NOT committed and must not be: neither the source text, nor patched copies (`GORILLA_oracle.BAS`), nor compiled exes, nor oracle images. `.gitignore` covers `evidence/`, where everything generated goes.
  Put your copy at `evidence\oracle\GORILLA.BAS`, or pass `-Source <path>`, or set `GORILLA_BAS=<path>`.
- **QB64** (tested with V2.1, Windows). Default `<repo>\qb64\qb64.exe`; or pass `-Qb64 <path>`, or set `QB64_EXE=<path>`.

`make-oracle.ps1` checks the expected source lines with short match strings only (e.g. `RANDOMIZE (TIMER)`, `DoSun SUNHAPPY`) and replaces them with harness code. It contains no verbatim copy of the original. If your copy differs (line numbers or text), it stops with the line it expected.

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
npm run snapshot -- 2024
npm run compare -- 2024
powershell -File tools\oracle\capture.ps1 -Seed 2024 -NoHud
npm.cmd run compare -- 2024 --nohud
```

In Windows PowerShell, `npm` resolves to `npm.ps1`, which drops the `--`, so npm swallows `--nohud` as its own flag. Use `npm.cmd` (or `npx tsx src/tools/compare.ts 2024 --nohud`) for flags; a bare seed works either way.

Outputs: `.attr` = 640x350 bytes, one attribute index per pixel (POINT), row-major. `.pal` = 16 x RGB from `_PALETTECOLOR` after the game's PALETTE remap. `.json` = seed, wind, lastBuilding, gorillas (PUT top-left of each 30x30 sprite box), building top-left corners.
