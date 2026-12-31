# Round review 4: PRs #91 to #95 and RESUME.md cold start

> **Snapshot, superseded by the merged state.** Written before PR #69 (original-style UI) was merged on 2026-11-28 (squash `55abfa0`). Where this report calls #69 a draft or unmerged, or names `GorillaCanvas.tsx`, `loop.ts`, `clampGetNum` or head commits that are not on main, that was true on its date. The current state is in `RESUME.md` and `BUILD_LOG.md`. Paths under `evidence/` are local to the author's machine (gitignored).

Reviewer wrote none of this work. Report only: no src/tools edits, no commits, pushes or PRs; `feat/original-ui` and the main checkout's working tree untouched.
Base: origin/main `46d8f65` (#95), detached temporary worktree (node_modules junctioned; junction and worktree removed after).

`npm run check` on 46d8f65: **30 test files passed, 294 tests passed** (50 s). Matches RESUME.md (294) and review-3-low-fixes.md. README.md:53 still says 292 (R4-1).
Open PRs read live (`gh pr list --state open`): only #69, draft, mergeable CONFLICTING.

## Verdict per review-3 finding

| finding | fixed in code? | test goes red if it returns? | note |
|---|---|---|---|
| M1 zero frames | yes, `compare-match.ts:249-251` (`+ (frames.length === 0 ? 1 : 0)`), runner `run-campaign.ps1` "compare json has 0 frames" | yes: `compare-match.test.ts` "M1" (probed myself: zero frames, both events files empty, failures = 1) | residual holes below (R4-2) |
| M2 stale json / exit code | yes: json and frame files removed before each run (`Remove-Frames`, `Remove-Item match-$name.json`), `$LASTEXITCODE` in 0,1 checked | no unit test; PowerShell only, covered by the manual smoke in runner-smoke.md (shim for exit 7 and stale json, not a real crash) | acceptable, see R4-5 |
| M3 timer fixture, hashes headers, campaign records | yes: `src/sim/__fixtures__/qb64-timer.txt` (40 real readings), `timer-seed.test.ts` compares SINGLE bits, `tools/oracle/timer-readings.bas`, all 20 `.hashes` have `captured <ts> qb64 V2.1 ban-every N`, `docs/campaigns/` | timer test is red on a wrong formula (bit compare, not a restated formula) | caveats R4-6, R4-7 |
| M4 PR #86 wording (13 + 1 unsupported) | not re-checked in the PR body (edits to merged PR text are not visible in the repo); `docs/reports/campaign-3-leftovers.md` and docs say 13 + 1 | n/a | |
| M5 README refresh | partly: match count 20, 8785 frames (I summed the data lines of the 20 fixtures: 8785, correct) | n/a | test count in README.md:53 is stale again (R4-1) |
| M6 RESUME | mostly: sha-free state, PR #69 caveat, reports copied to `docs/reports/`, ordering caveat | n/a | gaps in R4-3 |
| L1 stress | labelling only, by design: `parseMoveFile().stress`, match-frames prints a line, `--strict` rejects, coverage.mjs `STRESS` rows | `match-frames.test.ts` "stress labelling", `campaign-coverage.test.ts` | `--strict` is used nowhere (R4-8) |
| L2 error 6 wording | yes, `qb-math.ts` comment now says unverified | n/a | |
| L3 canvas clamp | yes: `GorillaCanvas.tsx` onChange uses `clampGetNum`, `GETNUM_MAX` 360 | `qb-math.test.ts` clampGetNum (incl. 1e9, NaN, -5) | the component is not rendered by any test (stated in the report) |
| L4 coverage.mjs | yes: fractional, above 2^32, decimal velocity, STRESS | `campaign-coverage.test.ts` (author says red when `2 ** 32` is changed) | |
| L5 empty fixture | yes: `parseHashes` throws "no frame lines" (`oracle-hashes.ts`), used by the gate | yes: `midgame-oracle-gate.test.ts` "parseHashes (L5)" | second half of L5 (ban-every read from the header) not done, see R4-6 |
| L6 verify.ps1 | yes, `Write-Host` + `exit 1` | none (needs QB64) | |
| L7 ban-every 2 for campaign 1 | yes, README.md:29 and docs/campaigns/README.md state it | n/a | |
| L8 duplicate event frame | yes: `duplicateFrames` + `(duplicate)` mismatch in `diffEvents` | yes: `compare-match.test.ts` "L8" | applies to events JSON only; duplicate `.attr` names cannot exist on a filesystem |

## Findings

### MEDIUM

**R4-2. The "zero frames is a failure" guard still lets a comparison with missing or blank frames read as identical.**
Probes I ran against `runMatch` (temp dirs, `npx tsx`):
- A: no `.attr` on either side, identical empty-ish events with 2 frame entries: failures = 1 (guard works).
- B: oracle and port both write an all-zero 640x350 `.attr` for the only frame, identical events: **failures = 0**, "all frames identical".
- C: events files on both sides list `r1-open` and `r1-t1-pose`, but only `r1-open` has `.attr` files (the other frame's files are absent on both sides): **failures = 0**. The events entry with no frame file is not required to have one, which review-3 M1 asked for ("an events entry with no `.attr` on either side is currently ignored").
Evidence: `src/tools/compare-match.ts:224-251` (pairing is by files found, `listFrames` filters `/^r\d+-/`); `tools/campaign/run-campaign.ps1` trusts `failures`.
Impact: a capture or a port run that silently writes fewer frames than the events file lists passes, as does a dump that failed in the same way on both sides (for example both blank). The 0-frames check only catches the extreme case.
Fix: in `runMatch`, add one failure per event frame name (from either events file) that has no `.attr` on both sides, and report it as `missing-oracle`/`missing-port`/a new `no-frame-file` status; optionally flag a frame whose oracle and port attr are both a single colour (all bytes equal) as "blank" unless the frame is expected blank. Add tests for B and C (they are two-line fixtures).

### LOW

**R4-1. README.md:53 states 292 tests; origin/main has 294 (30 files).** `npm run check` today: 30 files, 294 tests. #95 changed the test count (292 to 294) and RESUME.md was updated (294) but README.md was not. This is the docs rule (README, BUILD_LOG, RESUME reviewed before merge) missed once more in a PR that was itself fixing docs accuracy. Fix: update README.md:53 to 294; better, drop the number from the README ("see `npm run check`") so it cannot drift, or add a tiny test that greps README for the count.

**R4-3. RESUME.md cold start: paths and commands mostly exist, with these gaps.**
Checked (all present in a fresh worktree of origin/main unless noted): `tools/campaign/run-campaign.ps1`, `tools/oracle/README.md`, `tools/oracle/capture-match.ps1`, `docs/campaigns/README.md`, `docs/reports/{whole-game-campaign,whole-game-campaign-2,campaign-3-leftovers,feature-gap-audit,round-review-3,review-3-low-fixes,runner-smoke}.md`, `npm run compare-match|match-frames|gen-matches|check|snapshot` in package.json. In the main checkout `qb64\qb64.exe` and `evidence\oracle\GORILLA.BAS` exist.
- RESUME.md ("Not done" and "Details") still names `evidence/compare/feature-gap-audit.md` and `evidence/compare/whole-game-campaign.md`; both are gitignored and absent in a fresh clone or worktree (I confirmed they are absent in the worktree). The committed copies are `docs/reports/feature-gap-audit.md` and `docs/reports/whole-game-campaign.md`. A cold session on another checkout is sent to files that do not exist. Fix: point to `docs/reports/...`.
- The merged-PR trail stops at #94; #95 (the review-3 low-findings PR, the newest on main) is only described as "the review-3 low PR". Review-3 fixes report `review-3-fixes.md` (named in the task, kept in `evidence/compare/` of Mike's host) is not in `docs/reports/`; the five fixes of #91 to #93 are only summarised in RESUME. Fix: add `#95` and the one-line trail, and copy `review-3-fixes.md` to `docs/reports/`.
- RESUME says "campaign 2 = 120 games"; whole-game-campaign-2.md in earlier sessions said 121 (120 plus the re-run of cg13_002). Counts agree with `docs/campaigns/README.md` (36+36+24+24 = 120). Fine, but state "120 games (121 runs)" once to prevent a future "mismatch" finding.
- Step 2 mentions `session_ledger_read` (a Kiro Crew tool, not available to a plain git/CLI session). It is optional; fine for this host.
- Everything else I tried to follow cold (worktree command, `gh pr list`, `npm install`, `npm run check`, rules incl. the explicit-remote push and `--force-with-lease` for #69) is internally consistent.

**R4-4. The #69 rebase rule can be read as a licence.** RESUME says the only allowed push to `feat/original-ui` is a rebase with `--force-with-lease`. Another chat is rebasing it right now (`gh` shows CONFLICTING). A cold session reading "another session does that" is told to leave it, which is right; but nothing says how to tell that the rebase is finished (for example "wait for `mergeable` != CONFLICTING"). Fix: one sentence.

**R4-5. M2 and the stale-file guard have no automated test.** `run-campaign.ps1` has no Pester or script test; the evidence is the manual smoke in `docs/reports/runner-smoke.md` (shim `npm.cmd`, exit 7, stale json). A regression that deletes the `Remove-Item match-$name.json` line would not turn anything red. Also `evidence\compare\match-<name>-<frame>.png` diff PNGs from an earlier run are not deleted by the runner, so a re-run that is now identical leaves old diff images next to an `ok` row. Fix: delete `match-$name-*.png` at the same place; a small Pester test with the shim approach, or at least a `-WhatIf` style dry run in `npm run check` (low priority).

**R4-6. The drift-gate fixtures carry a `ban-every` header that nothing reads.** `midgame-oracle-gate.test.ts:36` still hard-codes `match === 'f_floor' ? 4 : 1`; the header written by `oracle-hashes.ts` (`ban-every 4`) is informational. If someone regenerates a fixture with the wrong second argument (`oracle-hashes.ts` takes `name:banEvery`, default 1) the header and the gate disagree silently until the gate fails. The `qb64 V2.1` text is hard-coded in `oracle-hashes.ts` rather than read from the oracle, and the capture time is the mtime of the events json. Fix: have `parseHashes` return the header's ban-every and have the gate use it (and fail when it is missing). Say in the header that the time is the events file mtime.

**R4-7. The TIMER fixture is narrow.** All 40 readings lie between 14,522,087 and 14,524,978 ms (04:02:02 to 04:02:04, a 3 s window), so one SINGLE exponent and one magnitude. `timerSeed` is verified bit for bit there but not near midnight, noon, or past 2^24 ticks of the SINGLE mantissa (values above 65536 s are in the same exponent only for part of the day). Hardware tick rounding at `x.5` boundaries is covered only as far as the 40 samples hit them. Fix: re-run `timer-readings.bas` at two other times of day (or sleep with long offsets in one run) and append them; the test already iterates over all rows (it also asserts exactly 40, so update that).

**R4-8. Stress labelling is not carried into results.** `--strict` is not used by `run-campaign.ps1`, `gen-matches` or the gate, and the summary rows do not record whether a game contained stress values. The docs say campaigns 1 to 3 "include" stress games, but nobody can tell which of the 320 + 120 + 46 games used them. Fix: have `run-campaign.ps1` add a `stress` field to each row (from `node tools/campaign/coverage.mjs` logic or a `match-frames` flag) so that "N games identical, M of them stress" can be quoted.

**R4-9. Clamp differs from the original's behaviour.** The original `GetNum#` rejects a value above 360 (the entry is cleared; reviewed in round 3 L1). `clampGetNum` turns a typed 400 into 360. This is a UI convenience, not parity; the docs describe it as "clamp ... GetNum# range". Fix: say "clamped (the original rejects)" in the code comment; no action needed for oracle parity.

## Question 3: do the clamp and stress labelling change any oracle match or the drift gate?

No. I diffed `4c23b87..46d8f65` for `src/sim`, `src/demo`, `src/tools`: the sim change is a comment in `toIntegerVelocity` plus the new exports `GETNUM_MAX`/`clampGetNum`, which only `GorillaCanvas.tsx` imports (`grep` confirms no use in `src/sim/game.ts`, `play-shot.ts`, `match-frames.ts`). `parseMoveFile` only appends to a new `stress` array (all existing fields unchanged). The 20 fixtures differ only in the header comment line (`git diff --stat`: 1 line each); `parseHashes` drops `#` lines as before, and the gate test, all 20 matches, passes in `npm run check` (data lines 8785, equal to the README figure). The `f_floor` ban-every 4 is unchanged.

## Question 5: new ways a report can read identical when it is not

- R4-2 (blank on both sides, event frames with no file).
- `compare-match` does not compare file timestamps: a stale `scene-<name>-*.attr` from an earlier port run with the same name is still read (the runner now deletes it, a manual `npm run compare-match` does not). The round-2 review recorded the same for `scene-<seed>.attr`.
- `parseHashes` guards only an empty fixture, not a truncated one beyond the length check; the gate does `expect(got.length).toBe(want.length)` so truncation is caught.
- Stress games count as "identical to the oracle" in headline numbers (R4-8) without saying so per game.

## Not checked

Real compare-match crash with the runner; `verify.ps1` run; browser rendering of the clamped inputs; the content of PR #86's body (M4); a fresh clone on another host (only the worktree).
