# How this port was built

This is an account of how qbasic-gorillas-port was made, written for two readers: someone deciding what Mike Sherman did on this project, and someone interested in how AI coding agents can be run on a task that has to be exactly right. Every number below points to a file in this repository, to [`BUILD_LOG.md`](../BUILD_LOG.md), or to a dated read of GitHub (the latest on 2026-12-09, see [Workflow and the paper trail](#workflow-and-the-paper-trail)). Where something is not verified, it says so in [What is not verified](#what-is-not-verified).

## Who did what

Mike Sherman directed the project, set the rules, made the decisions and reviewed the results. AI coding agents ([Kiro Crew](https://kiro.dev), an agent tool that runs AI coding sessions) wrote the code and the tests. A coordinating agent session split the work into tasks and handed each task to its own agent session. Mike read the results, made the decisions and merged (README, "Who did what"; [`AGENTS.md`](../AGENTS.md)). The agents had GORILLA.BAS and QB64's source in front of them and translated from them.

Examples of decisions that were Mike's, as recorded in the repository:

- The render target setting: support both QB64 and real QBasic, chosen once per match ([`BUILD_LOG.md`](../BUILD_LOG.md), "Render target plumbing", issue #115; default changed to `qbasic` in issue #125).
- The docs-before-merge rule (2026-11-26): every PR updates `README.md` and `BUILD_LOG.md` ([docs before merge](agents/docs-before-merge.md)). Until issue #248 it also covered `RESUME.md`, a cold-start guide that was then retired.
- The original-style UI: exactly what the original draws, plus Tab for AI vs AI ([`README.md`](../README.md), "How to play"; PR [#69](https://github.com/MikeSherman/qbasic-gorillas-port/pull/69)).
- The method wording. Mike spotted that "black box" was wrong, and the docs were corrected ([`BUILD_LOG.md`](../BUILD_LOG.md), issue #165, [PR #166](https://github.com/MikeSherman/qbasic-gorillas-port/pull/166)).
- The review catch on gravity: the page used a double where the original uses a SINGLE (issue #259, [PR #289](https://github.com/MikeSherman/qbasic-gorillas-port/pull/289); see [Independent testers and reviewers](#independent-testers-and-reviewers)).
- The one-off re-sign of `main` (see [Signed history](#signed-history-and-the-2026-11-29-re-sign)).
- The sound check. Mike played full games in a browser with sound on and says it sounds fine. That is by ear on his machine, not a measurement ([`BUILD_LOG.md`](../BUILD_LOG.md), issue #165).

## The method

The port is a **source-level translation** of GORILLA.BAS (IBM/Microsoft, 1991), checked by running edited copies of the original in QB64 V2.1 and in real QBasic 1.1 under DOSBox-X, and comparing every frame and every banana position with the port's.

It is not a black-box reverse engineering and it is not a clean-room rewrite. The agents read GORILLA.BAS and QB64's `libqb.cpp`, and translated the banana DATA, the gorilla sprite routine and the game flow into new TypeScript. Line numbers of the original are cited in comments (README, "Credits and licence"). GORILLA.BAS itself is Microsoft's and is never committed; `*.BAS` is in `.gitignore`.

The reason a translation alone is not enough is that the original has no specification and its behaviour depends on details a reader of the source cannot see: floating-point evaluation order, the random number generator, and collision that reads the pixels that were drawn. So the port is checked against running programs, not against the agents' reading of the code.

### The oracles are edited copies of the original

An unedited GORILLA.BAS needs a person at the keyboard, seeds its random numbers from the clock, plays music and has no way to write out a frame. To get comparable output, scripts in `tools/oracle` and `tools/dos` patch a copy of the source. Per [`BUILD_LOG.md`](../BUILD_LOG.md) (issue #165), the edits are:

- scripted input: GetInputs and the intro are skipped with fixed names and gravity 9.8, `GetNum#` is replaced by the angle and velocity from a move file, and the end-of-game key wait is removed;
- a per-round `RANDOMIZE <seed>` instead of `RANDOMIZE (TIMER)`;
- every `PLAY` removed, `CalcDelay` skipped (`MachSpeed = 1`), `Rest` replaced by `EXIT SUB`, and `SLEEP 1` replaced by a final-frame hook;
- an `ON ERROR` handler that writes an error file and exits nonzero, so an unattended run never waits on a dialog;
- read-only dump hooks that write every named frame (names in `tools/oracle/FRAMES.md`) and an events file with the banana positions. The DOS copy dumps the VGA bit planes. QB64 also gets `FnRan` as a function because QB64 has no `DEF FN`, with the same RND formula.

How the edits were guarded, from the same entry: each edit is an in-place line replacement after a check that the expected source line is there, so the original line numbers stay valid; the dump hooks call neither `RND` nor `TIMER`; and each tool proves once per run that the fast frame read equals `POINT`.

**What this does not establish.** Game logic is untouched, but nobody ran the unedited original side by side with an edited copy to confirm the edits change nothing. The edits were reviewed by reading. The ones that could change behaviour in principle are the removed `PLAY` (in real QBasic `PLAY` blocks, so only timing changes) and the skipped `Rest` and `CalcDelay` (timing only; the physics step is fixed). The per-round seed is replaced on both sides with the same value. The edit scripts live in the same repository as the port, so the oracle and the port share an author.

### Two targets

There are two originals and they disagree, so the port reproduces either one, chosen once per match and recorded with the game ([`ARCHITECTURE.md`](../ARCHITECTURE.md#the-target-setting)):

| target | original | differs in |
|---|---|---|
| `qbasic` (default) | real QBasic 1.1 under DOSBox-X | EGA 8x14 text font, sloped LINE, CIRCLE with aspect and arcs, SINGLE `.1` and (empty gravity prompt only, issue #259) `9.8` in the banana path, DOS TIMER, square-wave sound, a background `PLAY` queue that blocks when full |
| `qb64` | QB64 V2.1 | 8x16 text font, QB64's LINE and CIRCLE, double `0.1`, triangle-wave sound |

Source: [`docs/oracle-and-targets.md`](oracle-and-targets.md), "Render target"; [`BUILD_LOG.md`](../BUILD_LOG.md), issues #115 to #129. The first oracle was QB64. When real QBasic was added, it differed from QB64 on every frame, and that gap is what the `qbasic` target closed (README, "DOS comparison").

## The parity gates

A gate is a test that fails when the port drifts from a captured oracle. They are committed, run in CI on every PR, and [`docs/agents/parity-gates.md`](agents/parity-gates.md) forbids updating a fixture or hash to make one pass:

- `src/render/oracle-frame-gate.test.ts`: opening frames at 0 differing pixels (committed seeds 2024 and 7).
- `src/demo/midgame-oracle-gate.test.ts`: frame hashes and banana and flight-end impact bits of the 20 scripted matches under QB64. `src/demo/dos-gate.test.ts` does the same for real QBasic as a ratchet that fails only when a number gets worse.
- `src/sim/qbasic-banana.test.ts`, `src/sim/timer-seed-edges.test.ts` and `src/sim/timer-seed-qb64-edges.test.ts`: numeric fixtures from real QBasic and QB64.
- `src/ui/` tests: the page draws only what the original draws, plus Tab for AI vs AI.

The 20 scripted matches cover banana flight, explosions, craters, gorilla explosion, the victory dance, sun shock and rounds 2 and 3. They hold 8,785 QB64 frames and 10,019 real-QBasic frames, each at 0 differing pixels (README, "How faithful is it?"). The counts of tests and files move with every change; `npm run check` prints them.

## Whole-game campaigns

The scripted matches were chosen by hand. To cover what nobody thought of, `src/tools/gen-matches.ts` writes random whole games (2 to 4 rounds, or 1 to 8 with `--edge`, with misses, building hits, sun shots, off-screen throws, self-hits and gorilla hits), and `tools/campaign/run-campaign.mjs` plays each in the oracle and in the port and compares every frame.

| campaign | target | games | result | source |
|---|---|---|---|---|
| 1 | qb64 | 320 | all identical after the G9 fix; 203 of 320 were identical before it | `docs/campaigns/README.md` |
| 2 (`-Edge`) | qb64 | 120 | identical, plus one game flagged by an oracle frame-name wrap, fixed and re-run clean | `docs/campaigns/README.md` |
| 3 (`-Edge -Frac`) | qb64 | 46 | all identical | `docs/campaigns/README.md` |
| qbasic | qbasic | 159 | 119,282 of 119,282 frames at 0 px; every game differs in banana or impact bits | `docs/reports/qbasic-whole-game-campaign.md` |

That is 486 QB64 games (320 + 120 + 46) and 159 real-QBasic games, 645 in all. The G9 fix is the x87 `cos`/`sin` ULP fix ([`BUILD_LOG.md`](../BUILD_LOG.md#oracle-parity-2026-11-26-pr-43-to-61), "G9 1-ULP banana x"), and the 203-of-320 figure above is the sum of the "before" counts in the campaign 1 rows (39, 36, 63 and 65). So the first campaign did expose a real numeric bug.

## Independent testers and reviewers

Authoring and checking were done in separate agent sessions. Reports in `docs/reports/` begin by stating that the checker wrote none of the work under review:

- [`overnight-review.md`](reports/overnight-review.md): a reviewer read PRs #61 to #80, in a clean worktree, with no commits or pushes.
- [`round-review-3.md`](reports/round-review-3.md) (PRs #82 to #90) and [`round-review-4.md`](reports/round-review-4.md) (PRs #91 to #95): "Reviewer wrote none of this work." They re-ran `npm run check` and checked claims against GORILLA.BAS and `libqb.cpp`.
- [`ui-oracle-test.md`](reports/ui-oracle-test.md) and [`ui-oracle-retest.md`](reports/ui-oracle-retest.md): a tester agent session, with no changes to the branch, compared the page's own frames with both oracles and drove a Chromium in Docker.

Their findings went back to the authors as issues and PRs ([`review-3-fixes.md`](reports/review-3-fixes.md), [`review-3-low-fixes.md`](reports/review-3-low-fixes.md), [`ui-test-fixes.md`](reports/ui-test-fixes.md)). The first overnight review rated stale `RESUME.md` content as HIGH, so the cold-start document was itself under review; it was retired in issue #248.

One mistake in agent-written work was caught this way: gravity (issue #259, [PR #289](https://github.com/MikeSherman/qbasic-gorillas-port/pull/289)). It was found during an AI review and test cycle run by the maintainer. On the `qbasic` target the page used gravity 9.8 as a double, but the original stores the literal 9.8 as a SINGLE. This showed with an empty gravity entry and in every AI vs AI match. In a 715-throw sweep, 4 throws drew one banana frame (`ban-050`) shifted by one pixel (18 pixels differ). The tests missed it because they compared the page with the headless `Flow`, which had the same bug. PR #289 added `src/ui/default-gravity.test.ts` (expected `ban-050` hashes inline; empty and typed 9.8, both targets, two throws; 2 of 8 failed before the fix). A real QBasic run with an empty prompt matches the fixed path in every frame ([`BUILD_LOG.md`](../BUILD_LOG.md), "Default gravity is SINGLE on qbasic"). That run used the oracle's scripted assignment, not an empty Enter typed into real QBasic.

## Workflow and the paper trail

The rules are in [`AGENTS.md`](../AGENTS.md) and [`CONTRIBUTING.md`](../CONTRIBUTING.md): an issue first, a feature branch, a PR, a squash merge, never a push to `main`, tests first, `npm run check` green, and `README.md` and `BUILD_LOG.md` checked in the same PR. CI (`.github/workflows/ci.yml`) runs three jobs on every PR and push to `main`: `check` (`npm ci`, `npm run check`, `npm run build`), `coverage` (`npm run test:coverage`, report only, figures in the job summary) and `browser` (the Playwright tests of the built page in the pinned Linux image, after checks that the image pin matches the lockfile and that `dist/` has no test hooks). CodeQL code scanning, Scorecard and `fixture-guard` (a PR that changes a parity-gate fixture needs the `fixture-change` label) run as their own workflows, and the Pages workflow runs the browser tests on its own build before the upload.

Read from GitHub on 2026-11-29 (before PR #170, which added this page, was opened): 97 pull requests, all merged; 71 issues, none open; 125 commits on `main`, and the API reported `verified: true` for all 125. Re-read later on 2026-11-29 (issue #183): 107 pull requests (101 merged), 77 issues (2 open, the pre-public fix issues #183 and #184) and 129 commits on `main`; the `verified` count was not re-read.

Re-read on 2026-12-09 at `main` 8655da1 (issue #239; `gh pr list --state all`, `gh issue list --state all`, `git rev-list --count origin/main`, and `gh api repos/MikeSherman/qbasic-gorillas-port/commits/<sha>` for every commit): 134 pull requests (127 merged, none open), 105 issues (8 open: #224 to #229 for later milestones and the backlog, #238 for ESLint 10, and #239 for this docs pass) and 155 commits on `main`, all 155 with `verified: true`. 22 of the 155 carry an `Assisted-by: Kiro Crew` trailer; the convention started on 2026-11-29 (issue #183) and applies only to new commits.

[`BUILD_LOG.md`](../BUILD_LOG.md) is the dated record, with an issue or PR link on most entries, and the issues and milestones hold the current state. A session with no memory starts from [`AGENTS.md`](../AGENTS.md) ([starting work](agents/git-workflow.md#starting-work)). `gh pr list --state merged` is the full list.

## Signed history and the 2026-11-29 re-sign

Commits are signed locally with Mike's GPG key, and GitHub signs the squash merges. On 2026-11-29 Mike force-pushed a re-signed `main` so that every commit verifies: 118 commits, new head 356d929, same trees, authors and dates ([`BUILD_LOG.md`](../BUILD_LOG.md), issue #155). The map from old to new hashes is [`docs/reports/resign-sha-map.tsv`](reports/resign-sha-map.tsv). Hashes in tracked docs were rewritten to match, and Mike edited the bodies of PRs #102 and #151 the same way. Old hashes still appear on archived PR pages and in GitHub's "merged commit" lines. This is the only history rewrite; the rules otherwise forbid force-push.

## What is not verified

- **The edits to the oracle.** No unedited GORILLA.BAS run was compared with an instrumented copy (see above).
- **Shared authorship.** The port and the oracle scripts were written by the same agents. A shared misreading of the original would not show up as a difference.
- **QBasic banana bits.** Under `qbasic`, 42 of 5,426 stored real-QBasic banana positions still differ by 1 ULP in y, probably x87 `FSIN`/`FCOS` in DOSBox-X, which was not probed ([`BUILD_LOG.md`](../BUILD_LOG.md#qbasic-banana-bits-2026-11-27-issue-147), issue #147). The 159-game campaign ran before that fix, its events were not stored, and it was not re-run.
- **Campaign coverage.** Campaign 1 ran at ban-every 2, so odd banana steps were not compared in those 320 games. The per-game rows of campaigns 2 and 3 were lost, so only the summary table is committed ([`docs/campaigns/README.md`](campaigns/README.md)). Some games use stress values the original cannot produce (velocity above 360, seeds outside 0 to 86400).
- **Real QBasic is checked on the 20 scripted matches, the 159 campaign games and 55 text-screen frames**, not on the 486 QB64 games. A DOS capture takes 6 to 130 s per match (README).
- **The page.** Since issue #221 the built page is tested in a browser (Playwright, Chromium, and since issue #225 Firefox and WebKit, in CI and before each Pages upload): typed names and one throw paint the same pixels as the headless `ui-frames` path on both targets, and full screen and mute draw nothing. Those tests run on a fake clock and only check that the sound starts with the right wave type, so real-time page pacing and sound have still not been measured; Mike's check was by ear. The README table "What is and is not verified" lists what `npm run check` reproduces from a clone and what needs local material. The original, `QBASIC.EXE`, QB64, DOSBox-X and `evidence/` are not in the repository, so a reader cannot re-run the oracle comparisons without supplying them.
- **Round seeds.** The original reseeds from `TIMER` each round, so its round seeds cannot be reproduced; the port derives them and the oracle matches use explicit seeds ([`docs/fidelity-and-status.md`](fidelity-and-status.md)).
- **A deliberate deviation.** Throws that stay above the screen are bounded ([`docs/oracle-and-targets.md`](oracle-and-targets.md), "Throws that stay above the screen").
- **Which model.** The Kiro Crew `Auto` setting hides the model that served each turn, so no per-turn model is recorded. From 2026-12-31 commits carry `Assisted-by: Kiro:<model-id>` (or `Kiro:auto`). The id is the model that was picked, not proof of what ran; older commits have no trailer ([`BUILD_LOG.md`](../BUILD_LOG.md), "Environment / provenance").
- **The hosted demo** is the GitHub Pages build of `main` ([https://mikesherman.github.io/qbasic-gorillas-port/](https://mikesherman.github.io/qbasic-gorillas-port/)); the release check only showed that the page and its script load. Since issue #221 the Pages workflow runs the browser smoke on its own build before the upload, but no test loads the live site. On 2026-11-30 Mike Sherman played it by hand in a browser under both `?target=qbasic` and `?target=qb64`. That was play by hand, not a measured comparison.

## Where to look next

[`ARCHITECTURE.md`](../ARCHITECTURE.md) for how the code is laid out, [`BUILD_LOG.md`](../BUILD_LOG.md) for the dated history, [`docs/reports/README.md`](reports/README.md) for the evidence reports.
