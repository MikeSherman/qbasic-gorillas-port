# Runner smoke: run-campaign.ps1 end to end (2026-11-27)

Base: origin/main 780d972, clean worktree `gorillas-port-smoke` (node_modules and qb64 junctioned, `GORILLA.BAS` copied). PR: PRNUM. Windows PowerShell 5.1.

## 1. Real campaign
`powershell -NoProfile -File tools\campaign\run-campaign.ps1 -Seed 901 -Count 10 -BanEvery 1 -Frac -MinFreeMB 500` (2.5 min).
Result: exit 0, 10 of 10 games `ok`, every one with frames > 0 (368 to 1311), 6,619 frames, all 0 px, events identical. `evidence\campaign\901\summary.jsonl` (10 rows, `banEvery` 1) and `summary.md` written. `node tools/campaign/coverage.mjs evidence/campaign/901/moves`: 17 fractional seeds, 4 above 2^32, 29 decimal velocities in 72 throws.

## 2. Forced failure paths (runner status recorded in summary.jsonl)
| path | how forced | status recorded | note |
|---|---|---|---|
| (a) oracle runtime error | local copy of `GORILLA_match.BAS` with `IF ZmMatch = "cg902_001" THEN ERROR 5` after `RANDOMIZE`; exe rebuilt | `oracle-error` | `oracle runtime error: error 5 line 1768` (ON ERROR handler wrote the .err file, `capture-match.ps1` threw, exit 1) |
| (b) zero frames | same patched oracle, `ZmDump` returns at once for `cgz_zero` | first run `oracle-error` (`attr-to-png` node error); re-run `diverged` (missingOracle 1, port has 1 frame) | not ok either way. The runner's own "compare json has 0 frames" branch was reached through (d) |
| (c) compare-match exit code | `npm.cmd` shim on PATH: `compare-match cg903_001` exits 7 | `compare-error` | `compare-match exit 7` |
| (d1) stale `match-<name>.json` | `evidence\compare\match-cgs_stale.json` (status ok) planted, shim `compare-match` exits 0 and writes nothing | `compare-error` | `no compare json`; the stale file was deleted before the run, not read as ok |
| (d2) compare json with 0 frames | shim writes a json with `"frames":[]`, exit 0 | `compare-error` | `compare json has 0 frames` |

Real compare-match crash (not a shim) was not forced. The shim only fakes the compare step.

## Defect found and fixed
Under `$ErrorActionPreference = 'Stop'` the first stderr line of the capture child became the terminating error, so (a)'s first note was uninformative (zero-frame case: `node:fs:562`). Fix in `run-campaign.ps1`: read the child's output as text, judge by exit code, put the last three output lines in the note. After the fix (a) records `capture-match exit 1: ... oracle runtime error: error 5 line 1768`. Status values were already correct before the fix.

## 3. coverage.mjs test
`src/tools/campaign-coverage.test.ts` runs the script on a temp moves dir: fractional seed, seed 5e9, negative and zero seeds, decimal and extreme velocities, angle classes, gravity decimal, rounds default and explicit, non-`cg*` file ignored. Red check: changing `2 ** 32` to `2 ** 33` in the script fails it.

`npm run check`: 30 files, 292 tests (was 29 files, 291).

## Not checked
A real (unshimmed) compare-match crash, `-RetryErrors` on these rows, two runners at once.
