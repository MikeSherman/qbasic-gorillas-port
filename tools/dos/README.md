# DOS probes (real QBasic 1.1 under DOSBox-X)

Not in the repo (bring your own): `QBASIC.EXE` (`evidence/dos/QBASIC.EXE` or `QBASIC_EXE`), DOSBox-X (`DOSBOX_X` or `--dosbox`, else `dosbox-x` on `PATH`, and `/opt/homebrew/bin` on macOS), QB64 (`QB64_EXE`, `--qb64` or `qb64/qb64[.exe]`). QBASIC.EXE and the original GORILLA.BAS must never be committed. On macOS use the x86_64 QB64 build (it runs under Rosetta); the arm64 build does not match the original.

| file | does |
|---|---|
| `run-dos.mjs --bas <file> [--out <dir>] [--fpu] [--cycles]` | runs one program with `qbasic /run` under `docs/dos/dosbox-x.pinned.conf` plus an `[autoexec]` (mount, `ver > VER.TXT`, run, exit). Success = `DONE.TXT` marker (not the exit code); killed on timeout. Other flags: `--work --moves --copy-all --timeout --machine --pre --qbasic --dosbox` |
| `run-qb64.mjs --bas <file> --out <dir>` | compiles and runs the same program with QB64 in a scratch folder (marker, timeout kill) |
| `port-probes.ts` | the port's twin of floats, rnd and round (uses `src/sim`, no game code changed): `npx tsx tools/dos/port-probes.ts <dir>` |
| `compare-probes.mjs <dir>` | per-group match table and the mismatching lines, plus how far apart the banana positions are |
| `run-probes.mjs [--out <dir>] [--probes floats,rnd,round,timer]` | all of the above, one emulator at a time |
| `probes/*.bas` | 17 programs: `hello` (sanity), `floats`, `rnd`, `round`, `timer` and the raster, font, arc, PAINT, PLAY and off-top probes described in the tables below |

The probes write `<NAME>.TXT` lines of hex (MKD$/MKS$) and a `DONE.TXT` marker; an `ON ERROR` handler writes `ERROR.TXT` instead. Keep BASIC loops small: A 655k-iteration PEEK loop did not finish in 150 s at the pinned cycles.
Results go to `evidence/dos/probes/` (gitignored). Findings: `evidence/compare/qbasic-dos-probes.md` (local only; every `evidence/compare/*.md` named in this file is local only).

## DOS frame oracle (real QBasic frames)

Node builders: `node tools/dos/make-dos-oracle.mjs` and `node tools/dos/make-text-oracle.mjs [--scenario 1|2]`, with `--source <bas>` and `--out-dir <dir>`, write the same bytes as the `.ps1` builders (`make-text-oracle.ps1` is removed; `make-dos-oracle.ps1` stays, see the note below). Tails are in `tools/dos/templates/` (byte-exact, `-text`).

| file | does |
|---|---|
| `make-dos-oracle.mjs` (and `.ps1`, see note) | patches a COPY of the original GORILLA.BAS for real QBasic (same edits and hooks as `tools/oracle/make-match-oracle.mjs`; moves read from MOVES.TXT; frames dumped as 4 BSAVE'd bit planes through OUT &H3CE/&H3CF, proven equal to POINT on r1-open) |
| `run-dos-oracle.mjs --match a_crater,...` (and `.ps1`, see note) | patch, run under DOSBox-X (one at a time), convert; a match takes 6 to 130 s |
| `dos-frames-to-attr.mjs` | planes to `oracle-<match>-<frame>.attr` and events.json (`evidence/dos/frames`) |
| `compare-frames.mjs` | QBasic / QB64 / port per frame, residual pixels by frame kind, banana x#/y# and footprint check (`BANANA=1`) |
| `side-by-side.mjs` | PNG of QBasic / QB64 / port, optionally a zoomed crop |
| `matches/open_2024.txt`, `open_7.txt` | opening-screen-only runs (`pointcheck` also dumps r1-open with POINT) |

Move files are the ones in `tools/oracle/matches` plus `banevery <k>` and `pointcheck` lines the runner adds. Findings: `evidence/compare/qbasic-dos-frames.md`.

## Raster cause probes (LINE, CIRCLE, font, PLAY)

| file | does |
|---|---|
| `probes/raster.bas` | six SCREEN 9 test images by POINT (IMG1..6): sun rays and line fans, short-line grid, circles r 1..30 and 0.5..10, explosion ring stack, aspect (incl. -1.57), gorilla and sun arcs |
| `probes/font.bas` | CHR$(32..126) in SCREEN 9 to IMG7 |
| `probes/play.bas` | TIMER around the game's PLAY strings (MB and MF) |
| `raster-compare.mjs <a> <b> [--cells] [--circles]` | per-image and per-shape pixel differences |
| `raster-rules.mjs <dir>` | LINE rules checked against IMG2/IMG1 (the QBasic rule reproduces both exactly) |
| `circle-rules.mjs <dir>` | CIRCLE rules checked against IMG3/4/5/6 |
| `font-compare.mjs <qbasic IMG7> <qb64 IMG7> name=rom.bin...` | glyphs vs 8x14 ROM font dumps |

`run-dos.mjs --machine <ega|vgaonly|svga_s3>` overrides the pinned machine. Findings: `evidence/compare/qbasic-raster-causes.md`.

## QBasic rules and fixtures for the build (qbasic target)

| file | does |
|---|---|
| `qbasic-circle.mjs` | reference CIRCLE model (GW-BASIC algorithm + QBasic's sine-based arc counts); self-check on a fixture folder |
| `qbasic-line.mjs` | reference LINE model |
| `paint-check.mjs` | PAINT as a plain 4-connected flood fill, checked on PNT1 |
| `fixture-io.mjs` | reads `<NAME>.BIN` or `<NAME>.BIN.gz` |
| `fixtures/qbasic-raster/` | 13 gzipped QBasic frames (IMG1..7, ARC1..5, PNT1) + manifest; see its README |
| `probes/arcs.bas`, `paint.bas`, `playq.bas` | arc sweeps and game arcs; PAINT; PLAY queue size |
| `probes/tedge.bas` | TIMER and RANDOMIZE TIMER across midnight and noon; run with `run-dos.mjs --pre "TIME 23:59:59"` (or 11:59:59); fixture `src/sim/__fixtures__/qbasic-timer-edges.txt` |
| `probes/plays.bas`, `playt.bas`, `playu.bas`, `playfg.bas` | PLAY(0) per element kind; 1319 variants behind a full queue; n notes behind a full queue; foreground note lengths (`evidence/compare/intro-tunes-timing.md`) |

**Text screens:** `make-text-oracle.mjs [--scenario 1|2]` patches a COPY of the original for real QBasic to capture the TEXT (SCREEN 0) screens and the typed-input screens: keys are stuffed into the BIOS keyboard buffer (0040:001E) before each real INPUT, LINE INPUT and GetNum, then B800:0000 (4000 bytes, char+attribute) or the four bit planes are dumped; SparklePause is cut to one pass that dumps its 5 phases. Run with `run-dos.mjs --bas evidence/dos/oracle/GORILLA_TEXT.BAS --copy-all --out <dir>` (about 4 s). Scenario 1 = intro, names, points, gravity, V/P, P1 and P2 angle/velocity mid-typing, GAME OVER, play again; scenario 2 = long name, 2 rounds, gravity 5, angle 400 rejected, 3.5.2a, backspace past empty, empty Enter. Text frames carry no cursor (hardware cursor). Fonts: the glyph pixels come from the DOSBox-X ROM font dump `evidence/dos/fonts/ibm-ega__8x14.bin` (B800 text mode hides the font plane). Findings: `docs/reports/ui-text-qbasic-capture.md`.

**Kept until the campaign PR:** `run-dos-oracle.ps1`, `make-dos-oracle.ps1` and `run-dos.ps1` stay, unchanged, because `tools/campaign/run-campaign.ps1` still calls `run-dos-oracle.ps1`, which calls the other two. Use the `.mjs` versions; the campaign PR deletes the three `.ps1` together with `run-campaign.ps1`.

`run-dos-oracle.mjs --move-file <path>` runs one move file from anywhere under the name on its `match` line (used by the campaign runner with `-Target qbasic`).

