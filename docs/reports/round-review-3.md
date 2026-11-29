# Round review 3: PRs #82, #84, #86, #88, #90 and docs accuracy

> **Snapshot, superseded by the merged state.** Written before PR #69 (original-style UI) was merged on 2026-11-28 (squash `55abfa0`). Where this report calls #69 a draft or unmerged, or names `GorillaCanvas.tsx`, `loop.ts`, `clampGetNum` or head commits that are not on main, that was true on its date. The current state is in `RESUME.md` and `BUILD_LOG.md`. Paths under `evidence/` are local to the author's machine (gitignored).

Reviewer wrote none of this work. Report only: no src/tools edits, no commits, no pushes, feat/original-ui and the main checkout untouched.
Base: origin/main 4c23b87, clean temporary worktree (node_modules junctioned, junction removed first, worktree removed after).

`npm run check` on 4c23b87: **28 test files passed, 246 tests passed** (duration 45 s). Matches the 246 in PR #88 and RESUME.md. README.md still says 238 (see D1).

Method: gh pr view for each PR, read the diffs of #86 (qb-math, game, match-frames, make-match-oracle), the whole of run-campaign.ps1, summarize.mjs, compare-match.ts, oracle-hashes.ts, the gate test, verify.ps1, coverage.mjs, gen-matches.ts; read both evidence reports; checked claims against GORILLA.BAS and `qb64/internal/c/libqb.cpp`; ran one probe of compare-match.

## Verdict on the fidelity claims you singled out

- **Half-even decimal velocity: supported.** GORILLA.BAS 627 is `Velocity = GetNum#(...)` under `DEFINT A-Z` (line 43), so the double-to-INTEGER assignment is real. libqb.cpp:105-114 `qbr_double_to_long` is `fldl`/`fistpl` (nearest-even, FPU control word 0x37F set in `fpu_reinit`, line 115-118). `cint` in qb-math.ts:21-25 is exact half-even. The oracle (`ZmVel` is an INTEGER array filled from `VAL`, make-match-oracle.ps1:161) goes through the same QB64 conversion, and `q_decimal_velocity` has real tie values (0.5, 1.5, 2.5, 3.5, 53.5, 54.5, 55.5, 56.5, 98.5, 99.5, 199.5, 20.5, 21.5) with a Math.round negative control. Caveat: the x87 behaviour holds only for QB64's x86 build. Under `QB64_NOT_X86` (libqb.cpp:56-67) the same function rounds half away from zero. Windows x64 QB64 takes the asm path; the oracle result confirms it.
- **QB64-form timer seed: code claim supported, test not.** libqb.cpp:12819-12844 `func_timer` (no accuracy argument): ms since midnight, `/1000`, `*18.2`, `qbr` (fistpll, half even), `/18.2`, stored in a `float`. `timerSeed()` (game.ts) does the same operations in the same order with `Math.fround`. `sub_randomize` (12783-12791) uses the double's high word, which `QBasicRng.randomize` already did. The 40-reading check cited in the PR is not committed (see M3).

## Findings

### HIGH

None that makes a reported result false today. The 0-frame hole below is the closest and is rated medium only because every committed run had frames.

### MEDIUM

**M1. compare-match reports success with zero frames; the campaign runner records it as `ok`.**
`src/tools/compare-match.ts:224-231`: `failures = bad.length + (events.checked ? mismatches : 1)`. With no frames on either side and two events files present, `failures` is 0. I probed it: `{"events":[]}` for both oracle and scene, `npm run compare-match -- zz` printed "no frames found on either side / events: identical" and exited 0. `tools/campaign/summarize.mjs:19` maps `failures === 0` to `ok`, and `run-campaign.ps1:90-92` then deletes the frames and the json. A match whose frames were written with a name that does not start `r<digits>-` (filter at compare-match.ts:89), or a capture that wrote only the events file, becomes "ok, 0 frames".
Fix: in `runMatch`, count `frames.length === 0` as a failure (or add `+ (frames.length === 0 ? 1 : 0)`); in run-campaign.ps1 treat `frames -eq 0` or `zeroPx -ne frames` as `compare-error`; add a test for it. Also compare the frame count with the number of events that carry a `frame` and an oracle-side file expectation (an events entry with no `.attr` on either side is currently ignored, because pairing is by file, not by event).

**M2. run-campaign.ps1 can read a stale compare json and ignores the compare tool's exit code.**
`run-campaign.ps1:78-81`: the `compare-match` run is piped to `Select-Object -Last 3 | Out-Host`, so `$LASTEXITCODE` is never checked (the comment says exit 1 = differences, "anything else with no json = tool failure"). The json check is `Test-Path`, but an old `evidence\compare\match-<name>.json` from an earlier diverged run of the same name (kept deliberately, line 94 copies it but does not delete it from evidence\compare) survives. If compare-match crashes (exit 2 or a node error), the old json is read and a possibly different result is recorded under the new run. Likewise stale `scene-<name>-*` / `oracle-<name>-*` files from an earlier run with a different `-BanEvery` are not cleared before a retry (only `Remove-Frames` after an ok run).
Fix: delete `match-$name.json` (and the scene/oracle frame files of `$name`) before capture; check `$LASTEXITCODE -in 0,1` after compare-match, else `compare-error`.

**M3. Several headline numbers are not reproducible from the repo, and the timer test is self-referential.**
- `src/sim/game.test.ts:236` pins `timerSeed(new Date(2026,0,1,1,2,3,500))` to `Math.fround(67768 / 18.2)`, i.e. the formula restated. The real evidence (40 QB64 TIMER readings, PR #86 and campaign-3-leftovers.md section 1) is not committed anywhere: no fixture, no script. Fix: commit the 40 (time-of-day ms, TIMER) pairs, or a tiny QB64 program plus its output, as a fixture and assert against those.
- Campaign 1 (320 games), campaign 2 (121) and campaign 3 (46) results live in `evidence/campaign/*/summary.md`, which are gitignored. campaign-3-leftovers.md says the summaries were "removed with the worktree" and the numbers were "copied". RESUME.md/BUILD_LOG.md quote 320, 120 and 46 games with no committed per-game list. Fix: commit the `summary.jsonl` of each campaign (small text) under e.g. `docs/campaigns/`, or at least the generator seeds/args per run (they are there for 2 and 3 only in the evidence md, not in the repo). Add the exact command per run to BUILD_LOG.
- The drift gate stores frame hashes generated from whatever `evidence/oracle` held at the time (`src/demo/oracle-hashes.ts`), with no recorded oracle capture time or QB64 version. verify.ps1 only proves the oracle is deterministic for 2024. Fix: add a `# captured <timestamp> qb64 <version> ban-every N` header line to each `.hashes` file (the gate already skips `#` lines).

**M4. PR #86 body overstates the fractional-seed evidence.**
PR #86 says "14 fractional/large seeds ... identical". campaign-3-leftovers.md says 13 identical and the 14th (1.797E+308) is rejected by the parser as unsupported. Fix: correct the PR/BUILD_LOG wording to 13 + 1 unsupported (BUILD_LOG "Campaign 3 leftovers 1" says "14 oracle captures", same problem).

**M5. README.md was not refreshed by #86/#88/#90 although each PR body says it was.**
README.md:18-20 still says "15 scripted matches (15 move files ...) 6356 frames ... all 15 are in the drift gate"; README.md:50 says "28 files, 238 tests". origin/main has 20 matches and 246 tests. PR #90 ("README, BUILD_LOG, RESUME reviewed") fixed the match count only in RESUME.md and tools/oracle/README.md. The standing docs rule (README/BUILD_LOG/RESUME reviewed before merge) was therefore not met for README in #86, #88 and #90. Fix: update README lines 18-20 and 50 (20 matches, 246 tests, frame total from the new fixtures).

**M6. RESUME.md cannot fully serve as a cold-start document.**
- Line 12 "State (as of origin/main 22033e3 plus the campaign-3 leftovers PRs ...)" names a stale sha; origin/main is 4c23b87. Give a sha-free statement ("run `git log origin/main`") or update it.
- Line 22 says PR #69 is "rebased onto main after this PR". Live state read today: PR #69 is OPEN, draft, `mergeable: CONFLICTING`, head 824db62. Another chat is rebasing it now, so this may already be changing; RESUME should say "draft, may need a rebase after any merge to main; do not merge".
- No list of merged PRs or open issues. A cold session gets "see BUILD_LOG" only. BUILD_LOG itself has the campaign entries out of order (BUILD_LOG.md: "Campaign 3 leftovers 2", "Campaign 3 leftovers 1", then "Whole-game campaign 2"), while RESUME step 2 says "newest entries last". Fix: reorder or say "newest is not guaranteed last".
- The reports RESUME points to (`evidence/compare/*.md`) are gitignored, so they exist only on this host. RESUME says "local reports" but nothing says what to do if they are gone. Fix: move the 5 or 6 reports a resumer needs (whole-game-campaign*.md, campaign-3-leftovers.md, feature-gap-audit.md) into `docs/` and commit them.
- RESUME line 18 and 28 describe campaign 1 only (320 games); campaign 2 results (121 games, the D1 name-wrap finding) are in README/BUILD_LOG but not in RESUME's State.

### LOW

**L1. Velocity range in the generator and the port is wider than the original allows.** GORILLA.BAS 1135: `GetNum#` rejects `VAL(Result$) > 360` for both angle and velocity (and has no minus key). `EDGE_VELOCITIES` (gen-matches.ts:85) goes to 500 and 1000, campaign 2 reports 194 throws with velocity 201..1000, and `parseMoveFile` accepts any non-negative velocity, while the angle is checked 0..360. Those throws are valid physics stress (the oracle bypasses GetNum) but not reachable in the real game, and the evidence md presents them as "velocity >200" coverage. Likewise negative seeds and seeds above 2^32 are unreachable: the original only calls `RANDOMIZE (TIMER)` (< 86400). Fix: label these as "stress, outside GetNum's 0..360" in the reports; add `velocity <= 360` to `parseMoveFile` for "real" matches or a `--stress` flag.

**L2. The INTEGER overflow claim is unverified and unreachable.** qb-math.ts `toIntegerVelocity` throws for |n| beyond -32768..32767 and the docs say "runtime error 6 in the original". `fistpl` (libqb.cpp:105-114) returns 0x80000000 on overflow, and I did not find QB64 raising error 6 for this assignment; in any case GetNum caps at 360 so the original cannot reach it. campaign-3-leftovers.md admits "not tested against the oracle". Fix: drop the error-6 wording or test it; keep the throw as a guard.

**L3. Live canvas input range.** GorillaCanvas.tsx:146 has `max={200}` for velocity (original: 360) and typed `min/max` are only browser hints (`Number(e.target.value)` is not clamped). A typed 1e9 reaches `toIntegerVelocity` and throws. Fix: clamp to 0..360 in `onChange`.

**L4. coverage.mjs ignores campaign 3.** `coverage.mjs` matches `round seed\s+(-?\d+)$`; fractional seeds do not match and are silently not tallied; the same for decimal velocities. The "111 fractional seeds / 161 decimal velocities" in campaign-3-leftovers.md therefore came from some other count that is not in the repo. Fix: widen the regexes and add the tally lines.

**L5. Gate details.** `midgame-oracle-gate.test.ts:36-37`: no assertion that `want.length > 0`; an emptied fixture (only comments) passes if the port yields no frames. `f_floor` banEvery 4 is hard-coded by name in the test (documented). Fix: `expect(want.length).toBeGreaterThan(0)`; put `banEvery=N` in each fixture header and read it.

**L6. `verify.ps1` exits 1 through `Write-Error` under `$ErrorActionPreference = 'Stop'`.** Works under `powershell -File`, but the explicit `exit 1` after the terminating error is dead code, and the verify run does not compare the port to the oracle (it checks oracle repeatability only). Fix: use `Write-Host` + `exit 1`; name it "oracle determinism check" in the docs.

**L7. campaign 1 was captured at ban-every 2 by default** (`run-campaign.ps1:16`): odd banana steps unchecked in 320 games; campaign 2/3 used 1 on about 95 games. Flight-end impact bits partly cover this. Fix: say so in the 320-game claims.

**L8. `ZmPad` collisions are only handled for steps >= 1000.** `events` indexing (`compare-match.ts:150`) silently keeps the last event for a duplicate `frame` name (Map.set). Any future duplicate (e.g. a pad width change) would hide a frame instead of failing. Fix: make `indexEvents` report duplicates as a mismatch.

## What was checked and held up

- Gate covers all 20 move files in `tools/oracle/matches/`; every match listed in the test exists as a `.hashes` fixture; the hash generator reads only oracle `.attr` files and the event json (not port output), so the gate is not self-comparing. The compare of got vs want includes banana and impact bits and the length check.
- `ZmPad$` fix (make-match-oracle.ps1 109-113) is correct; cg13_002 (6102 frames) was re-run per the report.
- PR #84/#88 byte-for-byte generator claim: gen-matches.test.ts covers `--frac` off; I did not regenerate the 36 files.
- #90 touches docs only; the match count 20 is right in RESUME.md:13 and tools/oracle/README.md:64.

## Coverage missing from all three campaigns

1. Real QBasic/DOSBox: all parity is against QB64. Differences that QB64 may hide: TIMER (DOS tick source), `fistp` behaviour, RND state at start, INTEGER overflow errors, SCREEN 9 EGA palette mapping. RESUME already lists DOSBox under "Not done".
2. Everything GetNum, GetInputs and the front screens do: typed input (backspace, a lone ".", empty input = 0, `>360` clears the entry), name entry, intro/instructions/title screens, the final score screen and "play again". The oracle harness replaces GetNum and skips GetInputs, so campaigns cannot see them; only the opening playfield is compared (6 seeds).
3. Real RNG start: the game seeds with `RANDOMIZE (TIMER)` and a real run is unreproducible; campaigns use explicit per-round seeds. `timerSeed()` is not wired into the live canvas (stated in the report), so the QB64-form seed has no consumer and only the first-frame `r1-open` check was done for TIMER-form seeds beyond the gate match `t_timer_seed`.
4. Ban-every > 1 and the only-even-steps default (L7); frames between samples are unverified.
5. Campaigns 2 and 3 are 167 games total; the 20 scripted matches each hit one feature. No whole-game run with 8 rounds and `--frac` was specifically reported (edge rounds 1..8 and `--frac` are combined in one generator, not tallied together; see L4).
6. Sound (deferred), and the original-style UI (PR #69, unmerged).
7. Window or display modes: all comparisons are 640x350 attr space; colour mapping to screen is covered only by the palette test and screenshots.
8. Error paths: no test forces QB64 `ON ERROR` for a real runtime error in a campaign (RESUME says the handler exists; `qb64-error-capture.md` shows a probe, but the runner's `oracle-error` branch was never exercised on a forced failure).

## Suggested order

1. M1 and M2 (small code changes, they decide whether 0 can ever be a lie).
2. M5, M6, M4 (docs; the docs rule says they should block merges).
3. M3 (commit the evidence that backs the numbers).
4. L-items as time allows.
