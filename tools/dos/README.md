# DOS probes (real QBasic 1.1 under DOSBox-X)

Not in the repo (bring your own): `QBASIC.EXE` (`evidence\dos\QBASIC.EXE` or `QBASIC_EXE`), DOSBox-X (`DOSBOX_X`, default `C:\Users\email\code\dosbox-x\dosbox-x.exe`), QB64 (`QB64_EXE` or `qb64\qb64.exe`). QBASIC.EXE and the original GORILLA.BAS must never be committed.

| file | does |
|---|---|
| `run-dos.ps1 -Bas <file> [-Out <dir>] [-Fpu] [-Cycles]` | runs one program with `qbasic /run` under `docs/dos/dosbox-x.pinned.conf` plus an `[autoexec]` (mount, `ver > VER.TXT`, run, exit). Success = `DONE.TXT` marker (not the exit code); killed on timeout |
| `run-qb64.ps1 -Bas <file> -Out <dir>` | compiles and runs the same program with QB64 in a scratch folder (marker, timeout kill) |
| `port-probes.ts` | the port's twin of floats, rnd and round (uses `src/sim`, no game code changed): `npx tsx tools/dos/port-probes.ts <dir>` |
| `compare-probes.mjs <dir>` | per-group match table and the mismatching lines, plus how far apart the banana positions are |
| `run-probes.ps1` | all of the above, one emulator at a time |
| `scan-dosbox-mem.ps1` | scans the memory of a running DOSBox-X for text (used to read QBasic's banner) |
| `probes/*.bas` | `hello` (sanity), `floats`, `rnd`, `round`, `timer`, plus `verscan`, `wait` (version hunt, not needed again) |

The probes write `<NAME>.TXT` lines of hex (MKD$/MKS$) and a `DONE.TXT` marker; an `ON ERROR` handler writes `ERROR.TXT` instead. Keep BASIC loops small: A 655k-iteration PEEK loop did not finish in 150 s at the pinned cycles.
Results go to `evidence/dos/probes/` (gitignored). Findings: `evidence/compare/qbasic-dos-probes.md`.
