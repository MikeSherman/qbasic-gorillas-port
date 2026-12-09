# RESUME - cold-start recovery for qbasic-gorillas-port

**Purpose:** lets a fresh session (no conversation memory) pick up this build if it
was interrupted, for example when an agent session ended before the work was done. Treat this file, the repo git state
and the agent tool's session ledger as authoritative, not any chat recollection. Paths under `evidence/` (including `evidence/compare/*.md` and `evidence/reference/`) are gitignored and exist only on the author's machine (local only); a fresh clone does not have them. The reports a resumer needs are copied to `docs/reports/`.

## What this project is
A JS/TS/React port of IBM QBasic **GORILLA.BAS** (1991), compared pixel by pixel with
the original compiled by QB64 and real QBasic 1.1 under DOSBox-X. A faithful translation of GORILLA.BAS (credits in `NOTICE`); the original `.BAS` is never
committed. (The "credit-soak prototype" description of the first plan was removed on 2026-11-29, issue #183; the project is a finished port.)

## State (2026-12-09; run `git log origin/main --oneline -15` for the exact head, no sha is pinned here)
- Stale docs pass (issue #239, milestone 0.4.1): the README TL;DR states the frames claim and the banana-position claim separately (package.json description matches); `docs/how-it-was-built.md` lists the current CI jobs and a dated 2026-12-09 GitHub read; the release, Pages and count bullets below are current; BUILD_LOG's Quick start no longer names the deleted `npm run demo`. The OpenSSF Best Practices entry still says no coverage tool is run (`test_most`); only Mike can edit it, and the PR for #239 has the text.
- Rules enforced by checks (issue #242, milestone 0.4.1): ESLint bans clock, randomness, DOM, host APIs and page/audio/CLI/`node:*`/React imports in `src/sim` and `src/render` (tests exempt, `Date` allowed in `src/sim/game.ts` for `timerSeed`), proven by `tools/lint-determinism.test.ts`. Workflow `fixture-guard` fails a PR that changes a gate fixture or gate test without the label `fixture-change` (now a required check in the `main` ruleset). `AGENTS.md` has a rule-to-check table that says which rules no check enforces.
- Agent instructions by topic (issue #246, milestone 0.4.1): root `AGENTS.md` keeps setup, the gate and the rule-to-check table; the details are in `docs/agents/` (git workflow, docs before merge, testing, parity gates, oracle tooling, TypeScript conventions, PowerShell 5.1). `.gitignore` now ignores `QBASIC.EXE` and `*.exe`. The rules below match it: bring a pushed branch up to date by merge, never rebase plus force-push; the maintainer merges supported-Node, release, `LICENSE` and settings changes.
- ESLint 10 (issue #238, milestone 0.4.1): eslint ^10.16.0 and `@eslint/js` ^10.0.1 (now declared); the four new `no-useless-assignment` hits were fixed mechanically (none mirrors a GORILLA.BAS line), no fixture or hash changed. Dependabot no longer ignores eslint majors; typescript 7 is still held back. Released in 0.4.1 (with #236, #239 and #242).
- Release 0.4.1 (issue #244, milestone 0.4.1): a patch of tooling and docs, no change to play or frames: ESLint 10 (#238), the determinism lint bans and the `fixture-guard` workflow (#242), the lint-ignore and esbuild install-script fix (#236), the docs refresh (#239), and the `AGENTS.md` split with the `.exe` ignore (#246, added to the stamped 0.4.1 section before the tag). CHANGELOG stamped 2026-12-09, package.json and lockfile at 0.4.1, SECURITY.md lists 0.4.1 and `main`. The signed tag, Mike's `.asc` and the publish follow the merge (CONTRIBUTING.md, "Cutting a release"); check `gh release list` for the result.
- Node 26 (issue #223, milestone 0.4.0, supersedes Dependabot #217): `engines.node` is `>=26`, `.nvmrc` is 26 (CI, Pages, release and `npm run test:browser:local` read it), `@types/node` is `^26.6.11`. It was the first end-to-end test case for the browser tests: the full local run on `main` (Node 22) and on the branch (Node 26) gave the same step results, test counts and `dist/` sha256 (BUILD_LOG 2026-12-09). Released in 0.4.0.
- Release 0.4.0 (issue #234, milestone 0.4.0): the Node 26 move; Node older than 26 is no longer supported, no change to play. CHANGELOG stamped 2026-12-09, package.json and lockfile at 0.4.0, SECURITY.md lists 0.4.0 and `main`. Published 2026-12-09 07:57 UTC with the signed tag and Mike's `.asc` (`gh release list`); Pages run 48256494986 deployed it.
- Release 0.3.0 (issue #231): the browser tests (#221) and the Dependabot updates #215, #216, #218 and #222; no change to play. CHANGELOG stamped 2026-12-09, package.json and lockfile at 0.3.0, SECURITY.md lists 0.3.0 and `main`. Published 2026-12-09 01:13 UTC with the signed tag and Mike's `.asc`; Pages run 48203002556 was the first real run of the Pages pre-upload smoke.
- Browser tests (issue #221): Playwright Test 1.65.2 in `mcr.microsoft.com/playwright:v1.65.2-noble` (pinned by digest). `e2e/smoke.pw.ts` checks the built page on both targets against `ui-frames` pixels, that F, Alt+Enter, double-click and M draw nothing, and the audio start and wave; `e2e/oracle.pw.ts` is local only (`ORACLE_DIR`) and runs the 9 scripted matches the page's clock can seed (8 qbasic, qb64 `t_timer_seed`; Date fixed per round; the other 11 and why are in ARCHITECTURE.md "Tests and gates"). CI job `browser` runs on every PR; `pages.yml` runs the smoke on its own base-path `dist/` before upload and checks the sha256 of `dist/` is unchanged. `e2e/check-image-pin.mjs` ties the image tag to the lock; `e2e/check-dist-hooks.mjs` fails a build that carries a test-hook name. CI job `coverage` publishes `npm run test:coverage` (src/ lines 75.77%, branches 70.95%, functions 80.96% on 2026-12-08; no threshold). Local: `npm run test:browser:local` (Docker, one container, Node from `.nvmrc`). CI and Pages take Node from `.nvmrc` (26 since issue #223).
- Demo page head (issue #219): the description and `og:description` say AI coding agents in Kiro Crew wrote the port under Mike's direction and link the repo; `rel="author"` and `rel="code-repository"` links and a noscript line with the repo and `docs/how-it-was-built.md` links. `src/ui/index-html.test.ts` pins it. Pages has deployed it since the 0.3.0 release (run 48203002556).
- Page metadata (issue #205): `index.html` has a description, Open Graph and Twitter card tags and a noscript line; the canvas has an aria-label; `@types/node` matches the Node floor (`^26` since issue #223). Nothing is drawn with JS on.
- Release 0.2.0 (issue #209): CHANGELOG stamped 2026-11-30, package.json and lockfile at 0.2.0, SECURITY.md lists 0.2.0 and `main`. Signed tag `0.2.0` and its release (zip, `.asc`, `.sigstore.json`) are published and verified; Pages deployed it after the `github-pages` environment got a `*.*.*` tag rule (details in `evidence/compare/release-0.2.0.md`, local). 0.1.0 also has the three files. Release workflow (issue #207, merged as PR #208): `.github/workflows/release.yml` runs on a bare semver tag, builds, zips `dist/`, attests it and makes a DRAFT release with the zip and a `.sigstore.json` bundle. Mike adds the `.asc` and publishes (steps in CONTRIBUTING.md, "Cutting a release"). `pages.yml` also runs on release published. README has "Verify this release". Its first real run was 0.2.0; 0.3.0 and 0.4.0 used it too. Issue #211 adds a manual dispatch with a `tag` input so the published 0.1.0 release can get the zip and bundle (PR #212, merged; dispatched once for 0.1.0, run 46522915766). Download release files with `gh release download -p`, not the browser's "Source code (zip)" (issue #213).
- Stability promise (issue #203, merged as PR #204): `docs/stability.md` says what 1.x promises and does not; `SECURITY.md` says the latest release and `main` get fixes and is updated at each release.
- Release 0.1.0 (issue #189): CHANGELOG stamped 2026-11-29; the signed bare tag `0.1.0` and the GitHub release were published 2026-11-29 22:42 UTC.
- Pre-public fixes (issues #183 and #184, review in the local `evidence/compare/pre-public-review.md`): PR A (docs and provenance) and PR B (code tidy) are merged. PR B deleted the `step()` engine in `src/sim/game.ts`, `trajectory.ts` and the demos `npm run demo`, `match` and `ai-match`; moved `eslint.config.js` to the flat `defineConfig` form; added `tsconfig.tools.json` so `npm run typecheck` also covers `tools/**/*.ts` and `vite.config.ts`; stripped PR and issue numbers from code comments; filled in package.json metadata; set the page title to "QBasic Gorillas port" and added `public/favicon.svg`.

  The README shows a gameplay GIF at the top (`docs/images/gameplay.gif`, rebuilt by `tools/make-readme-gif.ps1` with an external ffmpeg; no repo dependency). After PR A the README is short; the measurements and deviations live in `docs/fidelity-and-status.md`, the targets, oracle captures and campaigns in `docs/oracle-and-targets.md`, and `docs/project-history.md` links BUILD_LOG, RESUME and the reports.

  Commits written by an agent carry an `Assisted-by:` trailer (from 2026-11-29 on; older commits have none). Counts on 2026-12-09 at 8655da1 (issue #239, method in `docs/how-it-was-built.md`): 155 commits on main, all verified, 22 with the trailer; 134 PRs (127 merged); 105 issues (8 open). The owner deliberately left out a first-person role sentence and a reason-for-the-project statement.
- CI and Pages (issue #171): ci.yml also runs `npm run build`. `.github/workflows/pages.yml` (runs when a release is published, or by hand) deploys the Vite build with base `/qbasic-gorillas-port/`. The repo is public and Pages is on (Source: GitHub Actions); run 46319308419 deployed 0.1.0 to [https://mikesherman.github.io/qbasic-gorillas-port/](https://mikesherman.github.io/qbasic-gorillas-port/), and the README links to it first. Redeploy by running the workflow by hand. Mike Sherman played the hosted demo by hand under `?target=qbasic` and `?target=qb64` on 2026-11-30 (a play-through, not a measured comparison). `SECURITY.md` lists 0.4.1 and `main` as the supported versions (issue #199, updated for 0.2.0 in issue #209, for 0.3.0 in issue #231, for 0.4.0 in issue #234 and for 0.4.1 in issue #244).

  Dependencies (issue #175): vitest 5, vite 8, plugin-react 6; eslint 10 since issue #238 (Dependabot no longer ignores eslint majors); typescript 7 is held back (reason in BUILD_LOG); `.github/dependabot.yml` is weekly for npm and actions (actions are pinned to commit SHAs, Dependabot bumps the SHA and the version comment); `scorecard.yml` and `psscriptanalyzer.yml` (lint of `tools/**/*.ps1`, settings in `PSScriptAnalyzerSettings.psd1`) run on `main`. `engines.node` is `>=26` and `.nvmrc` is 26 (issue #223; `.nvmrc` was added in issue #173); `docs/dos/dosbox-x.mike.conf` was removed, `dosbox-x.pinned.conf` is the DOSBox-X profile. OpenSSF Best Practices (bestpractices.dev project 17313) is at the passing level since 2026-11-30 (badge in README); the form is tied to Mike's sign-in and the working notes in `evidence/compare/` are local only.
- How it was built and architecture (issue #169): docs/how-it-was-built.md (who did what, the method, the oracle edits, the gates, campaigns, independent reviewers, signing and the re-sign, what is not verified) and ARCHITECTURE.md (layers, target setting, data flow, tools, gates).

  The README's UI internals list now lives in ARCHITECTURE.md. Their GitHub counts were read on 2026-11-29 and again on 2026-12-09 (issue #239: 134 PRs, 105 issues, 155 verified commits); 645 games = 159 + 486 and 8,785 and 10,019 frames come from docs/campaigns/README.md and the gates. Refresh them when they move, with a new dated read.
- README TL;DR (issue #167; split in issue #239): five bullets under the title (play it, what, how close for frames, how close for banana positions, how it was built). The frames bullet counts only pixel equality; the banana bullet counts exact bits and says the 159 real-QBasic campaign games differed in banana or impact bits and were not re-run after the arithmetic fix (#148); the old "Original-style UI" section is folded into "How to play", its internals are in `ARCHITECTURE.md` (they were a README list until issue #169), "Quick start" is only `npm ci` and `npm run check`. Numbers in the TL;DR: 645 games = 159 real QBasic + 486 QB64 (320 + 120 + 46), 20 scripted matches. Keep them in step with `docs/campaigns/README.md`.
- README front (issue #163): the README opens with the pitch, a screenshot, why it is hard, who did what and a verified-or-not table; `docs/images/` holds six screenshots made by `npm run readme-shots` (Alice and Bob, qbasic target); `docs/reports/README.md` indexes the reports. Rerun `npm run readme-shots` if the look of the game changes.
- Credits and provenance (issue #161): the word clean-room is gone; the port is described as a faithful translation of GORILLA.BAS. `NOTICE` lists Microsoft/IBM, QB64 (MIT, notice text included), DOSBox-X and Galleon's SaveImage; QB64-derived files carry a credit header. The MIT LICENSE covers only the port's own code. No GitHub issue, PR or comment text had the old repo name (checked 161 issues and PRs, 22 comments, 0 review comments).
- Opening screen: 0 differing pixels on 6 seeds. Mid-game: 20 scripted matches (all move
  files committed) at 0 px with identical events, all 20 in the drift gate
  (`src/demo/midgame-oracle-gate.test.ts`, frame hashes plus banana and flight-end impact bits).
  The live canvas plays through the verified `doShot` path, paced on the original's Rest/PLAY
  waits (`src/sim/timing.ts`, issue #97, `docs/reports/timing-parity.md`; one knob `PLAYBACK_SPEED`; `loop.ts` is gone). The merged UI (PR #69) uses `frameTimes()` too.
  Sound (`src/audio/`, merged, `docs/reports/sound-parity.md`): `parsePlay` (grammar in `src/sim/play-music.ts`, `parsePlayEvents`: QB64 `sub_play`, T clamp, V, N-33, per-event foreground flag) also returns note events and takes an optional `PlayState` (T/L/O/M persist like the original's statics); `WaitAccumulator` records PLAY calls, `Playback` frames carry `plays` and `playTimes()` gives their start times; the page (`OriginalUi`) schedules them on a Web Audio player (M mutes, unlocks on first key or click).

  Headless tools never create a player. The UI screens call the same player through `new Flow({ sound })` with one shared `PlayState` (passed to `LiveMatch` as `playState`). Tones stop after their last whole cycle (`wholeCycleSeconds`, QB64 `waveend`), which removed the end-of-note clicks Mike heard (#127, `docs/reports/sound-waveform-compare.md`). Real QBasic recordings: `tools/dos` + DOSBox-X `DX-CAPTURE /A` in `[autoexec]`.
- Off-top banana (issue #131): while the banana is above the screen (y <= 0) the shot layer emits a `top-<S>` frame per on-screen step (after the step's erase), so the live display erases the last banana at once and holds an empty top; timing is unchanged.

  `match-frames` leaves them out unless `--top` (the committed oracle frame lists and hashes are unchanged); the QB64 oracle has a `top` option (`capture-match.ps1 -Top`) and `offtop_probe` is gated with it (`src/render/off-top.test.ts`). The merged UI (PR #69) plays the same `Playback` frames, so it carries the `top-` handling.
- Feature-gap items G1 to G9 are done (gravity, self-hit scoring, names, rounds, game over,
  top-return, x87 cos/sin ULP fix, P2 prompt column 66). Whole-game campaign (PR #80): 320 random
  games, all identical to the oracle after the G9 fix (report `docs/reports/whole-game-campaign.md`).
- Campaigns (run arguments and tables in `docs/campaigns/README.md`): campaign 1 = 320 games (seeds 1 to 4, ban-every 2),
  campaign 2 (`-Edge`) = 120 games (121 runs, cg13_002 was re-run), 119 identical plus 1 oracle frame-name wrap artifact (fixed in the oracle, re-run clean),
  campaign 3 (`-Edge -Frac`) = 46 games, all identical. The `summary.jsonl` files of campaigns 2 and 3 were lost; re-run to regenerate.
  Reports: `docs/reports/whole-game-campaign-2.md`, `docs/reports/campaign-3-leftovers.md`.
- Review: `docs/reports/round-review-3.md` (independent review of PRs #82 to #90) and its fixes (PRs #91, #92, #93, #94, #95; summary in `docs/reports/review-3-fixes.md`). `docs/reports/round-review-4.md` (review of #91 to #95) is fixed by the review-4 PR: `compare-match` now fails a frame that an events file names but that has no `.attr` on a side (missing-oracle/missing-port) and a frame that is one flat colour on both sides (`blank`).
  Low findings L1 (stress labelling), L2, L3 (canvas clamp to 0..360), L6 (verify.ps1 = oracle determinism check), L7 (campaign 1 = ban-every 2) are fixed in the review-3 low PR (`docs/reports/review-3-low-fixes.md`).
- Merged PR trail: #54 compare hardening, #57 play-shot, #58 oracle match capture, #59 bit-exact banana, #61 live canvas via doShot,
  #70 x87 cos/sin, #74 gravity and decimal angles, #76 names/rounds/game over, #80 campaign runner, #82 gate all matches,
  #84 campaign 2, #86 fractional seeds and TIMER seed, #88 `--frac`, #91 compare/campaign gates, #92 TIMER fixture and records, #93 docs, #94 runner smoke (run-campaign.ps1 run end to end, coverage.mjs test; `docs/reports/runner-smoke.md`), #95 review-3 low findings, then the review-4 fixes PR (BUILD_LOG "Review-4 fixes").

  After that: #98 to #106 timing and sound, #107 to #114 DOSBox-X record and real-QBasic probes, #118 to #126 render target and qbasic default, #128 and #130 sound waveform, #132 off-top banana, #134 qbasic campaign, #136 text screens, #138 intro tunes, #140 and #146 TIMER seed, #142 and #144 runner tests, #148 qbasic banana bits, #69 original-style UI (merged 2026-11-28), #150 off-screen flights, #151 to #158 docs review, repository conventions, LICENSE, re-sign hash replacement and the velocity cleanup.

  `gh pr list --state merged` is the full list.
- `npm run check`: 50 files, 535 tests green (2026-12-09, after issue #242 added `tools/lint-determinism.test.ts` and `tools/check-fixture-change.test.ts`; the count moves, run it). ESLint ignores every folder in `.gitignore`, so local `evidence/` and `e2e-out/` files no longer fail lint; `package.json` `allowScripts` approves esbuild by name (any version). `gen-matches --edge --frac` covers fractional seeds and decimal velocities (46 games, all identical). Move files accept fractional seeds and decimal velocities (rounded half to even).
- Status: sound is built, and the original-style canvas UI is merged (PR #69; README "How to play", `ARCHITECTURE.md` "UI internals"). The page shows only what the original shows plus Tab = AI vs AI (full screen F / Alt+Enter / double-click and M mute draw nothing); target from `?target=qb64|qbasic` (default qbasic); it replaced `GorillaCanvas.tsx` and the web forms.

  `npm run ui-frames -- <move-file> --target <t>` writes the UI's own board frames for `compare-match`. Independent test and retest: `docs/reports/ui-oracle-test.md`, `ui-oracle-retest.md` (19 matches x 2 targets 0 px; qbasic events only a 1 to 4 ULP banana y). The audible check of the page is done (Mike played full games with sound on, 2026-11-29, by ear, not measured). Still open: the open items in
  `docs/reports/feature-gap-audit.md`.
- Repo conventions for humans and AI agents: `CONTRIBUTING.md`, `AGENTS.md` (details in `docs/agents/`), `CHANGELOG.md` (add an Unreleased entry for user-visible changes), `CODE_OF_CONDUCT.md`, `SECURITY.md`, `.github/` (issue and PR templates, CI). The port's code is MIT (`LICENSE`, added 2026-11-29 on Mike's approval); GORILLA.BAS is Microsoft's, not in the repo and not covered. Repo description and topics were set with `gh repo edit` the same day.
- Details and links: `README.md` (what works, scripts, oracle how-to), `BUILD_LOG.md`
  (dated entries with issue and PR links), `docs/reports/*.md` (committed copies of the reports a resumer needs; the
  rest of `evidence/compare/*.md` is gitignored and exists only on Mike's host).
- Whole-game campaign (random full matches vs the oracle): `tools/campaign/run-campaign.ps1`, see README; its rules are tested by `npm run test:runner` (Pester, `tools/campaign/run-campaign.Tests.ps1`, run it after changing the runner); the report is `docs/reports/whole-game-campaign.md`.

## Rules (do not violate)
- **Write access: this repo only**, `git@github.com:MikeSherman/qbasic-gorillas-port.git`.
  Everything else is read-only.
- **Feature branch + issue + PR + squash-merge (`gh pr merge`) only.** Never push to
  `main`, not even docs. Push with an explicit remote and branch name
  (`git push origin <branch>`); a bare `git push` is blocked.
- **Bring the branch up to date with `main` just before you merge:**
  `gh pr update-branch <n>` or a merge of `origin/main`, never a rebase plus force-push. Rebase only
  before the first push. Other branches edit the docs too.
- **Docs rule (Mike, 2026-11-26):** before any PR is merged, its author checks
  `README.md`, `BUILD_LOG.md` and `RESUME.md` and either updates each in that PR or notes it there as unchanged.
- **Use a clean worktree off `origin/main`** (`git worktree add ..\<name> -b <branch> origin/main`)
  when the main checkout is dirty or on another branch. Junction `node_modules` from the main
  checkout, copy needed gitignored `evidence/oracle/oracle-*` files in, remove the worktree after merge.
- **Never commit `qb64/`, `GORILLA.BAS`, patched `.BAS` copies, compiled exes or
  `evidence/`.** All are gitignored. The original lives at
  `evidence\oracle\GORILLA.BAS` (local copy) and in your own copy of the source file.
- **Sound:** built and merged. Mike listened to the WAVs (square waves seem good); Mike has also played full games in a browser with sound on (2026-11-29) and says it sounds fine: by ear on his machine, not measured. Change sound only through an issue and PR.
- PR #69 (original-style UI) is merged; `feat/original-ui` is finished. Any change to the page goes through a new issue and PR.
- **Tests green:** `npm run check` before merging. CI (`.github/workflows/ci.yml`, `npm ci` + `npm run check` on Ubuntu, Node from `.nvmrc`, plus the `browser` job in the Playwright image) runs on every PR and on `main`; CI cannot run the oracle or DOS tools, so the local `npm run check` plus any oracle comparison your change needs stays the gate.
- Commits are signed locally with Mike's GPG key (`user.signingkey`, global `commit.gpgsign=true`); there is no repo-local override. GitHub signs the squash merges itself (web-flow key). No commit may be made unsigned. This binds the maintainer and agents on the maintainer's machine; outside contributors need not sign, and GitHub signs the squash merge. If signing fails (a pinentry prompt cannot show in an unattended session), stop and ask Mike to run `echo test | gpg --clearsign` in a real terminal.
- No force-push, no history rewrite of pushed commits, on any branch. The one exception was Mike's re-sign of main on 2026-11-29 (`docs/reports/resign-sha-map.tsv`).
- Unattended runs must never block on a modal dialog: the QB64 oracle uses an `ON ERROR`
  handler that writes a file and exits nonzero, with a kill timeout.

## How a cold session resumes
1. `cd` into your clone of the repo and `git fetch origin`. Do not trust the checkout's
   branch; check `git status -sb` and `git worktree list`. If it is dirty or on an old branch,
   work in a new worktree off `origin/main`.
2. `git log origin/main --oneline -15` and `gh pr list --state open`: see what has landed
   and what is in flight. Read `BUILD_LOG.md` (the 2026-11-27 entries are in PR order, but check dates, newest is not guaranteed last) and the session ledger
   (`session_ledger_read`, its `next` field).
3. `npm ci` if `node_modules` is missing, then `npm run check`.
4. To use the oracle you need `qb64\qb64.exe` and `evidence\oracle\GORILLA.BAS`; see
   `tools/oracle/README.md`. Re-capture instead of trusting old `.attr` files (check mtimes).
5. Pick the next item (`docs/fidelity-and-status.md` "Status, known deviations and what is not done"), open an issue, branch, work, update the three
   docs, PR, bring it up to date, squash-merge (routine PRs; the maintainer merges changes to the
   supported Node version, releases, `LICENSE` and repository settings).
6. If a shell command hangs for more than 30 s, stop and say so; do not re-fire it.

## Durable records outside the repo
- Kiro Crew session ledger (phase, next, tried).
- Artifacts (unpinned ones can be pruned; the user must star them): `gorilla-research-findings`,
  `kiro-orchestration-methodology`, `gorillas-port-workflow-skeleton`.

### DOSBox-X record (2026-11-27, issue #105)
- docs/dos/dosbox-x-settings.md holds the install settings and the pinned conf (docs/dos/dosbox-x.pinned.conf). Done: QBASIC.EXE was supplied and the pinned conf has been used for every real-QBasic result since 2026-11-27. Do not edit Mike's own dosbox-x.conf outside the repo.

### Real QBasic probes (2026-11-27, issue #108)
- `tools/dos/run-probes.ps1` runs floats/rnd/round/timer probes in DOSBox-X QBasic, QB64 and the port twin, then compare-probes.mjs. Needs evidence/dos/QBASIC.EXE (or QBASIC_EXE), DOSBox-X (or DOSBOX_X), QB64. Results: RND identical in all three; QBasic's .1 literal is SINGLE (done under the qbasic target, see "Default target qbasic" and PR #148); INTEGER overflow assignment errors in QBasic only. Done: the DOS frame oracle (next section). Never commit QBASIC.EXE or GORILLA.BAS.

### DOS frame oracle (2026-11-27, issue #111)
- `powershell -File tools\dos\run-dos-oracle.ps1 -Match <names> -Base <evidence dir>` (env QBASIC_EXE, GORILLA_BAS, optional DOSBOX_X) writes real-QBasic frames to evidence/dos/frames; compare with `node tools/dos/compare-frames.mjs <evidence> <port scene dir> <matches>` (port scenes from `npm run match-frames -- <moves> --out <dir>`). Done: the qbasic target follows real QBasic (CIRCLE, sun, gorilla arcs, HUD glyph edges), see the sections below. Never commit QBASIC.EXE or GORILLA.BAS.

### QBasic raster causes (2026-11-27)
- evidence/compare/qbasic-raster-causes.md has the LINE/CIRCLE/font rules for a later port to real QBasic (done: the qbasic target exists and is the default). Rules are executable in tools/dos/raster-rules.mjs and circle-rules.mjs. Done: the arc end rule is exact (next section).

### QBasic arc rule and fixtures (2026-11-27)
- Port target 'qbasic' uses tools/dos/qbasic-circle.mjs, qbasic-line.mjs, paint-check.mjs (flood fill) and the fixtures in tools/dos/fixtures/qbasic-raster/ (all at 0 px). Report evidence/compare/qbasic-arc-rule.md.

### Render target (2026-11-27, issue #115, PR 0; historical, superseded by "Default target qbasic" below)
- The port has a render target setting: `qbasic` (default since #125) or `qb64` (`GameConfig.target`, `src/sim/target.ts`; per-target rules in `src/render/target.ts`; a parameter, never a global). In PR 0 qbasic was equal to qb64; it now differs in font, LINE, CIRCLE and the PLAY queue. PRs A (font + LINE), B (circles), C (arcs) replace the qbasic rules; the same chat owns src/render and src/sim for them.
- Hard rule: the qb64 fixtures (`src/demo/__fixtures__/oracle-*.hashes`, `src/render/__fixtures__/oracle-frame-*.rle`) must stay byte-identical.
- QBasic gate: `src/demo/dos-gate.test.ts` ratchets against `dos-<match>.hashes` and `dos-crop-*.rle` (fails only on worse). After an improvement lower the numbers: `npx tsx src/demo/dos-ratchet.ts` (frame kinds) and `CROP_BASELINE` in the test. Regenerate DOS fixtures with `npx tsx src/demo/oracle-hashes.ts --dos <match>...` and `npx tsx src/demo/dos-crops.ts` (needs evidence/dos/frames; do not run DOSBox-X while another chat uses it).

### Render target PR A (2026-11-27, issue #119)
- qbasic target rules: glyphs `qbasic-ega8x14` and line `qbasic` are real; circle, aspect, gorillaMask are still qb64 (PR B circles/aspect/PAINT, PR C arcs and sprite masks; rules in tools/dos/fixtures/qbasic-raster and evidence/compare/qbasic-arc-rule.md). Done: PR B (next section).
- The crop baselines in `src/demo/dos-gate.test.ts` (`CROP_BASELINE`) and `dos-ratchet.json` must be lowered when B and C land. Regenerate the QBasic font with `node tools/font/gen-font-qbasic.mjs`.

### Render target PR B (2026-11-27, issue #121)
- qbasic rules now: font, LINE and CIRCLE/aspect/arcs are real; the whole qbasic target equals the 20 scripted DOS matches at 0 px (dos-ratchet.json all 0, CROP_BASELINE all 0). Done later: qbasic is the default (#125) and the campaign tools take a target. Not implemented (the game never uses them): tiled PAINT and negative angles.

### Render target PR D (2026-11-27, issue #123)
- qbasic timing: `PlayQueue` in `src/sim/timing.ts` makes MB PLAY block when QBasic's 17+1 note queue is full (intro tunes 1.9-3.2 s). qb64 unchanged. Known gap: MF does not wait for queued background notes under qbasic (affects only the screen after the intro, on #69). Tests: `src/sim/play-queue.test.ts`. Lines 1319/1331 stay 1.4/2.2 ticks off: re-measured and probed (R4, BUILD_LOG "Intro tune timing re-measured"); no tried model fits all QBasic queue data, so the model is unchanged.
- TIMER seed (issue #139): `timerSeed(now, target)` follows real QBasic under qbasic (DOS hundredths from BIOS ticks; last value of the day 86399.79, exact noon 43199.98) and keeps QB64's n/18.2 under qb64 (86400 from 23:59:59.973). Callers that want QB64 pass 'qb64'. Tests: `src/sim/timer-seed-edges.test.ts`. Report: `evidence/compare/timer-seed-edges.md`.

### Default target qbasic (2026-11-27, issue #125)
- The default render target is 'qbasic'. Anything compared with QB64 must pass 'qb64' (`--target qb64`, `target: 'qb64'`, `QB64_TARGET`). To switch the default back: `DEFAULT_TARGET` in `src/sim/target.ts` (one line; every gate is pinned, so tests stay green either way, except the target.test default assertions).

### qbasic whole-game campaign (2026-11-27, issue #133)
- `powershell -File tools\campaign\run-campaign.ps1 -Seed <S> -Count <N> -Target qbasic [-Edge] [-Frac]` (needs evidence\dos\QBASIC.EXE, evidence\oracle\GORILLA.BAS, DOSBox-X; never commit them). 159 games, 119,282 frames, all 0 px under qbasic; event bits differ (QBasic's SINGLE `.1` and `9.8`, x87 1-ULP), see `docs/reports/qbasic-whole-game-campaign.md`.

  Done in #148 (single constants ported; 42 of 5,426 stored positions still 1 ULP in y, see the qbasic banana bits item below). The campaign was not re-run after #148.

- Text-screen capture (issue #135): `tools/dos/make-text-oracle.ps1` (-Scenario 1|2) + `run-dos.ps1 -CopyAll` dump real QBasic's text memory and angle/velocity prompts; the compare tool and fixtures came in with PR #69, now merged (`tools/dos/text-compare.ts`, `src/ui/text-qbasic.test.ts`). Result: 0 differing pixels on all 55 frames (`docs/reports/ui-text-qbasic-capture.md`).
- TIMER seed under qb64 (issue #145): run on real QB64 across midnight and noon (`tools/oracle/timer-edges.bas`, `run-edge.ps1`, per-process TZ); `timerSeed` already matches (86400 at 23:59:59.973, exactly 43200 at noon). Test `src/sim/timer-seed-qb64-edges.test.ts`. Report `evidence/compare/qb64-timer-edges-run.md`.

- qbasic banana bits (issue #147): `play-shot.ts` evaluates the banana as real QBasic does under the qbasic target (SINGLE .1 and default 9.8, 64-bit intermediates); 42 of 5,426 stored real-QBasic positions still differ by 1 ULP in y (likely x87 FSIN/FCOS, needs a DOSBox-X probe). (The old `trajectory.ts` and the `step()` reducer in `game.ts`, which used double 0.1 and 9.8, were deleted in issue #184.) The 159-game campaign events are not stored.

- Off-screen flights (issue #149, PR #150): the original has no top exit, so a banana above the screen flies unseen until it hits, leaves a side or reaches the bottom. The port keeps that result but bounds the cost with three constants in `src/sim/play-shot.ts`: `OFFTOP_FASTFORWARD_AFTER` 2000 steps (skip the exact math while a bound proves the step is still above the top), `OFFTOP_WAIT_STEPS_CAP` 65536 waits (about an hour), and `OFFTOP_MAX_STEPS` 250 million (a documented deliberate deviation: the flight then ends like one that left a side, no impact, next turn).

  `match-frames --top` stays exact and unbounded. Measured: QB64 finishes 72 million steps (gravity 0.0001) in about 20 s; real QBasic under DOSBox-X does about 800 steps/s, and its `MOD` raises Overflow (error 6) from 2147483647.5, so a flight returning after 2147483647 steps would die there. README section 'Throws that stay above the screen'; report `docs/reports/offscreen-never-returns.md`. Not done: real QBasic at the Overflow step (about 31 days of emulation).

### Re-sign of main (2026-11-29, issue #155)
Main was force-pushed re-signed (new head 356d929); every commit hash changed, trees did not. Map: docs/reports/resign-sha-map.tsv. Docs and comments were updated to the new hashes. Old hashes in archived PR pages and GitHub's "merged commit" lines still point at the old commits; translate them with the map. A local clone from before the re-sign should be re-cloned or realigned to origin/main by hand.
