# UI fixes from the independent oracle test (PR #69)

> **Snapshot, superseded by the merged state.** Written before PR #69 (original-style UI) was merged on 2026-11-28 (squash `55abfa0`). Where this report calls #69 a draft or unmerged, or names `GorillaCanvas.tsx`, `loop.ts`, `clampGetNum` or head commits that are not on main, that was true on its date. The current state is in `RESUME.md` and `BUILD_LOG.md`. Paths under `evidence/` are local to the author's machine (gitignored).

New head on origin feat/original-ui: **77e309f21fd87c2c11ce29379694ed67a844197b** (was fba17a6). Draft, not merged. `npm run check`: 47 files, 500 tests green.

## D1 qb64 page played square waves
`OriginalUi` called `createAudioPlayer()` before parsing `?target=`. New `src/ui/page-audio.ts` (`pageTarget`, `createPageAudio`) parses the target first and passes it to `createAudioPlayer(target)`; `OriginalUi` uses it. Test `src/ui/page-audio.test.ts` (fake AudioContext): `?target=qb64` gives triangle oscillators, default and `?target=qbasic` give square. I put the old call back temporarily: the qb64 case failed ("expected Set{square} to deeply equal Set{triangle}"), then restored.

## D3 stale tune burst on resume
`createPlayer` (`src/audio/player.ts`) now only advances its queue (as mute does) until the first `unlock()`, so the Intro tune queued on the suspended context is not replayed in a burst; the returned block times are unchanged, so game timing is unchanged. It also skips any tone whose end time is already past (dropped, not played late). Tests in `src/audio/audio.test.ts`: nothing queued before unlock but the block time is still returned; plays after unlock; a note scheduled in the past is dropped. Existing tests that played without unlocking now unlock first. Effect: the Intro tune is silent if no key was pressed before it starts (the browser would not allow it anyway); this also removes the 9 "AudioContext was not allowed to start" warnings only partly: the context is still created at load, so Chrome may still print its one autoplay notice. Not run in a browser.

## E compare-match and the qbasic events
`src/tools/compare-match.ts` `diffEvents` now (1) skips the `file` key, (2) compares a banana/impact by its exact `xHex`/`yHex`: the stored real-QBasic events print the last decimal digit differently from QB64 (hex identical, e.g. y 122.4409999323189 vs 122.440999932319), so x and y are rewritten from the hex with the port's `num16` rule, as `dos-frames-to-attr.mjs` does for new captures. Tests in `compare-match.test.ts` (file key ignored but other fields still diffed; a hex difference is still reported; a decimal-only difference is not). `num16` is now exported from `src/demo/match-frames.ts`.

True qbasic events result (UI frames from `npm run ui-frames`, `compare-match --target qbasic`, all frames 0 px):

| match | events |
|---|---|
| a_crater | identical |
| q_decimal_velocity | identical |
| l_gravity5 | 1 mismatch: r1-t3-ban-130 yHex ...4E40 oracle 5AD5.. vs port 59D5.. (1 ULP in y) |
| o_names_rounds | 1 mismatch: r2-t1-ban-120 yHex 9282.. vs 9182.. (1 ULP in y) |
| c_hit_round2 | 1 mismatch: same frame as o_names_rounds |
| g_negwind_3rounds | 4 mismatches, first r2-t1-ban-072 yHex F56A.. vs F46A.. (1 ULP in y) |

All remaining mismatches are a 1-ULP difference in the banana's y, the known #148 remainder (late cancelling steps, probably x87 FSIN/FCOS). Nothing else differs.

## Not checked
- No browser run of the D1/D3 fixes (fake AudioContext tests only); the tester should hear `?target=qb64` and look at the console for warnings.
- compare-match decimals rule now also applies to qb64 comparisons; hex-equal bananas with different decimals would no longer show (none exist: the port uses the same num16 rule).
- Other matches' qbasic events not re-run.
