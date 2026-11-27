# First independent compare: QB64 oracle vs TS port, opening frame

Date 2026-11-26. Base: origin/main 5d201dd (PR #54), checked in a clean worktree (`gorillas-port-fc`, node_modules junctioned, removed afterwards). Written by a chat that did not author the port or compare code.

## Result

All six seeds: **0 differing pixels** over the full 640x350 frame, in attr space and RGB space.

| seed | total | gorilla1 | gorilla2 | sun | hud | windarrow | bottom | other | oracle .attr (UTC, 2026-11-26) | port .attr (UTC) |
|---|---|---|---|---|---|---|---|---|---|---|
| 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 18:54:27 | 18:55:00 |
| -5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 18:54:37 | 18:55:02 |
| 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 18:54:42 | 18:55:03 |
| 31337 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 18:54:47 | 18:55:05 |
| 123456 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 18:54:52 | 18:55:07 |
| 2024 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 18:54:57 | 18:55:09 |

Seeds: 0, -5 (negative), 1 and 31337 and 123456 (never used before), 2024 (regression cross-check). 7 and 42 not re-run.

## Independent checks beyond compare.ts

- Raw byte comparison of every `oracle-N.attr` vs `scene-N.attr` (224000 bytes each) with a separate PowerShell loop: 0 differing bytes for all six seeds.
- Not a trivial match: each frame has 10 distinct attribute values and 63k to 91k non-zero pixels.
- Freshness: every oracle file was written by this run (timestamps above, all 18:54 to 18:55 UTC; the earlier files from 18:34/18:44 were not read, the worktree had no evidence/ until this run copied only GORILLA.BAS). compare.ts also prints each input mtime.
- Different seeds give different scenes (slopes 5,5,5,2,1,3; 12,11,10,11,12,11 buildings), so the port is not returning one fixed frame.
- HEAD was 5d201dd; compare prints tree DIRTY only because of the make-oracle.ps1 fix below (tools only).

## Oracle error handler

Finding: **not correctly ordered**. `ON ERROR GOTO OracleErr` was installed only at program start (oracle line 230, before GorillaIntro). GorillaIntro calls SetScreen, which executes `ON ERROR GOTO 0` (original line 335), disarming it. A runtime error inside PlayGame would therefore not have reached OracleErr.
Fix (tools/oracle/make-oracle.ps1 only): also emit `ON ERROR GOTO OracleErr` at the RANDOMIZE line in PlayGame (oracle line 1749). Merged as [PR #55](https://github.com/MikeSherman/gorillas-port-unattended-prototype/pull/55). The patched oracle compiles and the 6 captures above come from it. Not tested: the handler firing on a forced error.

## Commands (repo root of the worktree, Windows PowerShell 5.1)

```
Copy-Item <main>\evidence\oracle\GORILLA.BAS evidence\oracle\
powershell -NoProfile -File tools\oracle\capture.ps1 -Seed N -Qb64 C:\Users\email\code\gorillas-port\qb64\qb64.exe
npm.cmd run snapshot -- N
npm.cmd run compare -- N
```
(capture.ps1 also runs sidebyside.ps1 for the HUD capture; N in 0,-5,1,31337,123456,2024.)

## Files

`evidence/compare/side-by-side-N.png` (oracle left, port right), `diff-N.png`, `diff-N.json` for each seed. Oracle files in `evidence/oracle/`. All gitignored.

## Nonzero diffs

None, so no cause analysis needed. Scope limit: opening frame only, HUD on; no-HUD captures and later frames not compared.
