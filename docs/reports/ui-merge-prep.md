# UI merge prep for draft PR #69 (feat/original-ui)

> **Snapshot, superseded by the merged state.** Written before PR #69 (original-style UI) was merged on 2026-11-28 (squash `55abfa0`). Where this report calls #69 a draft or unmerged, or names `GorillaCanvas.tsx`, `loop.ts`, `clampGetNum` or head commits that are not on main, that was true on its date. The current state is in `RESUME.md` and `BUILD_LOG.md`. Paths under `evidence/` are local to the author's machine (gitignored).

Date 2026-11-27/28. Worker item it_ef8edc3f. Original: GORILLA.BAS (local copy, 2300 lines).

**Head pushed: `e240c54c7285f923a14008eae81715a00359511f`** on origin feat/original-ui (was da0c695). Rebased on origin/main `013a0bf` (includes #144, #146, #148). Draft, `mergeable: MERGEABLE`, not merged. `npm run check`: 46 files, 494 tests green. `npm run build` ok. A temporary worktree (junctioned node_modules, evidence/oracle, evidence/dos; branch `tmp/ui-merge`), left in place for the next chat.

Rebase note: 17 commits replayed; only BUILD_LOG/README/RESUME conflicted (took main's text, then re-applied the UI notes in the last commit). No code conflicts.

## Difference audit (page vs GORILLA.BAS)

Method: read the source flow (lines 226-262 main, 1015-1085 GetInputs, 1190-1345 GorillaIntro, 1360-1395 Intro, 1730-1830 PlayGame, GetNum 1089-1180, DoShot 577-650, SparklePause 2185-2230) against `src/ui/flow.ts`, `OriginalUi.tsx`, `index.html`, `main.tsx`. Pixel evidence already on file: text screens 0 px vs real QBasic text memory (55 frames), board frames 0 px vs QB64 and real QBasic on the scripted matches. This audit is about what is on screen that the original does not have, or behaves differently. No browser run (left to the tester).

| Screen | Difference | Fixed / kept, why |
|---|---|---|
| Page | Hint text, labels, overlays, web forms, chrome around the canvas | None existed on this branch: App renders only OriginalUi (one canvas in a black full-window box). Checked by reading all of src/ui, src/App.tsx, index.html. Nothing to remove. (The old GorillaCanvas and forms go away on merge.) |
| Page | Mouse pointer and text selection over the canvas (a DOS screen has none) | Fixed: `cursor: none; user-select: none` on the box (OriginalUi.tsx). |
| Page | Browser tab title "Gorillas Port"; empty data-URI favicon | Kept: tab chrome, not drawn on the canvas; Mike allowed the favicon. |
| Page | Target control | Kept as URL only: `?target=qb64\|qbasic`, default qbasic, no on-screen control (already in OriginalUi.tsx; unknown value throws via parseTarget). |
| Intro | AI vs AI on Tab | Kept (allowed addition). Draws nothing extra on the Intro itself. |
| Intro | F / Alt+Enter / double-click full screen, M mute | Kept (Mike's ruling). They draw nothing. Side effect: on Intro, V/P choice and play-again the key F (and M) does not act as "any key"/"not V" as in the original; the shortcut wins. Alt+Enter works everywhere. |
| Intro, GAME OVER | SparklePause stars, text, tune start | Same as source (checked positions: Center rows 4,6,8-12,24; GAME OVER rows 8,10,11,12,24; TAB(50) score with PRINT's sign space). |
| GetInputs | Prompts, rows/cols, LEFT$ 10, default names, points loop, gravity loop, erase of the old reply (12,56 and 14,53) | Same as source. Blinking underscore cursor while typing is the QBasic text cursor. Kept: typing limited to ASCII 32..126 and 200 chars (source takes the upper 128 too; comment in flow.ts). |
| GorillaIntro | V/P prompt block (rows 16,18,19,21) | Same as source. Kept: the brief flash of gorillas being drawn into the view port and cleared (1241-1255) is not drawn; it is gone before the next screen in the original too. |
| View Intro | Title rows 2,5,7, poses, tunes, Rest timing | Same as source (timing from the PLAY queue under qbasic). |
| Play | HUD names row 1, score row 23 each turn, Angle:/Velocity: at col 1 / 66 (mode 9: 66; P2 prompt), echo with `_` cursor, erase before the shot | Same as source; board frames compare at 0 px. |
| Play | Velocity above 360 | Same as the original: GetNum# (source 1135) clears any value above 360 on Enter, so a velocity above 32767 cannot be typed in either. (An earlier version of this row claimed the original dies with error 6; that was wrong.) |
| Play | AI vs AI echoes the AI's angle and velocity in the prompt | Kept (part of the allowed AI vs AI addition). |
| Round 2+ | New city, wind, score line, J turn order, RNG carry | Same as source and tested (c_hit_round2, o_names_rounds via ui-frames). |
| GAME OVER | Names, scores, "Press any key", sparkle | Same as source. |
| Play again | Prompt row 11 col 24 in colour 5; waits for y or n | Kept difference: the original takes only lower-case y/n (INKEY$ = "y"); the page accepts either case. 'y' goes to GetInputs as in the source (no Intro). |
| Play again | 'n' | Kept: the original ENDs the program; a page cannot, so it returns to the Intro. |
| Text screens | Font and size | qbasic: EGA 8x14, 640x350 (real QBasic); qb64: QB64's 8x16, 640x400. PR body said "QB64 8x16 font" for both; fixed in the PR body and README. |

Code fixes in this item: pointer/selection hidden; stale "default qb64" and "8x16" comments in flow.ts corrected. No other visible difference found.

## UI frame tool

`npm run ui-frames -- <move-file> [--target qb64|qbasic] [--ban-every k] [--top] [--out dir]` (`src/demo/ui-frames.ts`).

- Drives the page's own `Flow` with typed keys (any key, name1, name2, points, gravity, `p`, then each throw's angle and velocity as typed digits) and records every board frame through a new `FlowOptions.onFrame` hook (names as in tools/oracle/FRAMES.md: `r<R>-open`, `r<R>-t<T>-<kind>`, `r<R>-final`, `r<R>-gameover`). `FlowOptions.roundSeed` pins the round seeds from the move file.
- Writes `<out>/scene-<match>-<frame>.attr` (qb64) or `scene-qbasic-<match>-<frame>.attr`, plus `scene[-qbasic]-<match>-events.json`. Default `--out` is `./evidence`, the same place `match-frames` writes, so `compare-match` finds them. Run `match-frames` again to restore sim-only frames. Pixels are the UI's; events JSON is runMatch's (banana doubles, gorilla boxes are not in the page). The tool exits 2 if the UI's frame names differ from runMatch's.
- Refuses a match with a throw velocity above 360 (GetNum# rejects the keys). Out-of-range round seeds run (seeds are injected). Of the 20 scripted matches a..t, 19 run under both targets; `p_x87_corners` is refused (velocities 400, 500, 1000). `offtop_probe` also runs.
- Test `src/demo/ui-frames.test.ts`: a_crater and o_names_rounds, both targets, byte-equal frames to `match-frames`; and the refusal.

Tester commands (from the worktree or a checkout of feat/original-ui, with `evidence/oracle` and `evidence/dos/frames` present):

```
npm run ui-frames -- tools/oracle/matches/<m>.txt --target qb64
npm run compare-match -- <m> --target qb64         # vs QB64 oracle (evidence/oracle)
npm run ui-frames -- tools/oracle/matches/<m>.txt --target qbasic
npm run compare-match -- <m> --target qbasic       # vs real QBasic (evidence/dos/frames)
```

Smoke (this item): a_crater and o_names_rounds, both targets: all frames 0 px (374 and 364 frames). Under qbasic `compare-match` reports "events: 420/399 mismatches, first `file` oracle=F0001 port=undefined": the real-QBasic events carry an internal `file` key that no port events file has (the campaign tooling `dos-frames-to-attr.mjs` strips it); this is the same for plain `match-frames` output, so treat it as a known compare artefact, not a UI difference. The other 18 matches were only generated (frame count and name check), not compared, as asked.

## Skipped / not checked

- No real-browser run of this head; Docker was left to the tester. Full-screen, double-click, M and `?target=` were read in code and built (`npm run build`), not exercised.
- Did not compare the 18 other matches; only generation and the name check ran for them.
- Sound not heard. Intro tunes 1319/1331 stay 1.4/2.2 ticks off (known).
- The wait for the brief SCREEN 9 gorilla-drawing flash and the 'n' = END behaviour are kept differences (table), not matched.
- Events `file` key artefact under --target qbasic (above) not changed.
- Risk: README/RESUME/BUILD_LOG will conflict again after the next merge to main (docs only); rebase by taking main's text and re-applying the UI notes.
