# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

Versions follow [Semantic Versioning](https://semver.org/). `0.1.0` is the first release
(signed tag `0.1.0`, no `v` prefix) and covers everything on `main` up to 2026-11-29.
The detailed, dated record (with measurements) is [`BUILD_LOG.md`](BUILD_LOG.md); the PR
numbers refer to
[MikeSherman/qbasic-gorillas-port](https://github.com/MikeSherman/qbasic-gorillas-port).

## [Unreleased]

## [0.5.2] - 2026-12-31

Patch release: the browser tests also run on Firefox and WebKit, two documentation fixes and five development-dependency bumps. No change to play or frames, no `src/` change (issue #305).

### Changed
- `docs/how-it-was-built.md` records the gravity catch (#259, PR #289) as a mistake found in review of agent-written work: what was wrong, why the tests missed it, and which tests now catch it (issue #295).
- The browser tests run on Firefox and WebKit as well as Chromium, in the same pinned Playwright image and in the same required `browser` job. The pixels, keys and full screen match on all three. Two audio checks state a per-engine difference: Firefox with no sound device (the CI container) keeps the context suspended, and the audio tests record no Playwright trace because of a WebKit side effect. The negative controls and the oracle mode stay on Chromium. No change to play or frames (issue #225).
- `docs/agents/testing.md` gives the real cause of Playwright's Firefox failing at launch on a macOS 27 host ("Could not find profile folder"): the folder `~/Library/Application Support/Firefox` is missing, and opening regular Firefox once creates it. It also names the stale `node_modules` error (issue #297).
- Dependencies: `minimatch` 11.0.12 -> 11.0.31 (transitive, #304), `vite` 8.4.2 -> 8.4.6 (#301), `trufflesecurity/trufflehog` action 3.100.2 -> 3.101.0 (#299; the scanner version in `secrets-scan.yml` stays 3.100.1), `@vitejs/plugin-react` 6.3.1 -> 6.4.0 (#303) and `@typescript-eslint/eslint-plugin` 8.75.0 -> 8.77.0 (#300; the lockfile also moves `@typescript-eslint/parser` to 8.77.0, so #302 was closed as no longer needed). Each was checked by CI and by the browser tests before its merge.

## [0.5.1] - 2026-12-23

Patch release: one parity fix on the `qbasic` target (an empty gravity entry), two tool fixes (`ui-screens`, `make-readme-gif`) and Playwright 1.66.1. No other change to play or frames (issue #292).

### Fixed
- `node tools/make-readme-gif.mjs` works on ffmpeg 9.1: the GIF call no longer passes `-r 100 -vsync vfr` (`-vsync` is gone, and `-r` with `-fps_mode vfr` is refused). On the README match it gives the same 258 frames and delays as the tracked `docs/images/gameplay.gif`, on ffmpeg 4.4, 5.1, 6.1 and 9.1. An ffmpeg failure now names the ffmpeg version (issue #288).
- `npm run ui-screens` no longer hangs after screen 07: the script now waits for the GorillaIntro view pose to end (about 15.9 s of Flow time) before screen 05, and a stuck game-over loop throws instead of spinning. A new test runs it and expects 14 PNGs (issue #287).
- On the `qbasic` target, an empty gravity entry on the page now uses SINGLE 9.8 like real QBasic's `gravity# = 9.8`; the page used the double, so one banana frame (`ban-050`) was 18 px off for some throws (seed 42, angle 30, velocity 58; seed 2024, 30, 100). A typed `9.8` and the `qb64` target stay double. README images and GIF frames are unchanged (issue #259).

### Changed
- Bump `@playwright/test` to 1.66.1 and pin the browser-test image to `playwright:v1.66.1-noble` (#264).

## [0.5.0] - 2026-12-23

The developer tooling is now Node only and runs on macOS, Linux and Windows: every PowerShell script is replaced by an `.mjs` tool, and `tools-macos` runs the tool tests weekly and gates releases. Also new browser tests for full games and dependency bumps. No change to play or frames (issue #285).

### Added
- Node campaign runner: `tools/campaign/run-campaign.mjs` (same options as kebab-case flags: `--seed --count --first --ban-every --min-free-mb --retry-errors --edge --frac --target --dos-timeout`) and `banana-hex.mjs --regen <oracle dir>`. Its tests (`tools/campaign/run-campaign.test.ts`, 13 tests, no emulator) replace the 10 Pester cases and run in `npm test`. Free memory is read per platform (`vm_stat` on macOS, `MemAvailable` on Linux) so the wait does not block on a Mac with reclaimable memory (issue #277).
- Node versions of the DOS tools: `tools/dos/run-dos.mjs`, `run-dos-oracle.mjs`, `run-probes.mjs` and `run-qb64.mjs` (same flags as kebab-case options), tested with stub emulators on macOS, Linux and Windows. They run on macOS: QBasic 1.1 under DOSBox-X 2026.12.01 gives the same `.attr` hashes as the Windows runs (issue #274).
- Node versions of the four patch builders (`tools/oracle/make-oracle.mjs`, `make-match-oracle.mjs`, `tools/dos/make-dos-oracle.mjs`, `make-text-oracle.mjs`) and a shared `tools/lib/`, tested on a synthetic source; the `.ps1` builders they replace are deleted (#269). CI job `tools-os` runs the tool tests on Windows; `tools-macos` runs them on macOS (see Changed).
- Node versions of the QB64 oracle scripts (`tools/oracle/capture.mjs`, `capture-match.mjs`, `verify.mjs`, `run-edge.mjs`, `run-endless.mjs`; `attr-to-png.mjs` exports `attrToPng` and `convertMatch`), tested with a stub QB64 on Windows, macOS and Linux (issue #273). On a Mac, `capture-match.mjs --match a_crater` with an x86_64 QB64 (x87 sin/cos) gave 374 of 374 `.attr`, `events.json` and `.pal` byte-identical to the Windows capture; `tools/oracle/README.md` says which QB64 build to use on macOS.
- Browser tests for full games (`e2e/games.pw.ts`): on `qbasic` and `qb64`, a two-round match to GAME OVER, "play again?" answered y and n, and an AI vs AI round started with Tab. Each canvas picture is matched in order with the page's own `Flow` run headless on the same keys and clock (`e2e/game-twin.ts`), with a negative control for each check. Tests only; no change to play or frames (issue #224).

### Changed
- CI: `tools-os` runs on Windows only for PRs and `main`. The macOS tool tests moved to `.github/workflows/tools-macos.yml` (Mondays 05:41 UTC and by hand, 60-minute timeout), because GitHub often gave no macOS runner within 15 minutes. `release.yml` now fails before building unless a `tools-macos` run on the tagged commit succeeded; CONTRIBUTING.md's release steps say to run it first. No `src/` change (issue #281).
- The tooling is Node only. AGENTS.md, README.md, ARCHITECTURE.md, CONTRIBUTING.md, SECURITY.md and the docs under `docs/` now name the `.mjs` tools and say they run on macOS, Linux and Windows; `docs/agents/oracle-tooling.md` has a "QB64 on macOS" section (x86_64 under Rosetta with the x87 sin/cos header). `tools/no-powershell.test.ts` fails if a `.ps1` or `.psd1` file is tracked. Stale `.ps1` names in comments and in the `compare` error message are updated. Tooling and docs only; no change to play or frames (issue #279, closes #227: the campaign tests are vitest now and run in `tools-os` on Windows).
- `npm run test:browser:local` is now a Node script (`e2e/run-local.mjs`): it runs every browser-test mode on a macOS or Linux host, or in the pinned Playwright image with `--docker` (the only route on a Windows host, where Playwright still never runs directly; without Docker it stops with a message). `npm run test:browser` sets `TZ=UTC` itself, so it passes on a Mac with no `TZ` set. `tools/make-readme-gif.mjs` replaces `tools/make-readme-gif.ps1` (same frames, `--ui --match <move-file>`). `e2e/run-local.ps1` and `tools/make-readme-gif.ps1` are deleted. Tooling only; no change to play or frames (issue #270).
- Docs: Playwright browser tests may run directly on a macOS or Linux host with a project-local install; Docker stays an option and the only route on Windows. No script or CI change (issue #255).
- Dependency updates since 0.4.1: vite 8.4.2, @typescript-eslint/parser 8.76.0 and eslint-plugin 8.75.0, @types/node 26.6.12, @types/react 19.3.4, tsx 4.23.16 and eslint 10.17.0 (devDependencies); github/codeql-action/upload-sarif 4.39.7, actions/upload-pages-artifact 5.0.1 and trufflesecurity/trufflehog 3.100.2 (workflows) (#250-#254, #261-#263, #265-#268).

### Fixed
- `tools/no-powershell.test.ts` failed in the copy without `.git` that `npm run test:browser:local` checks (`git ls-files`: not a git repository). Without `.git` it now walks the tree and skips the folders in `.gitignore`; with `.git` it still reads the tracked files. Test and tooling only; no change to play or frames (issue #283).

### Removed
- `PSScriptAnalyzerSettings.psd1`, the `psscriptanalyzer.yml` workflow (not a required check) and `docs/agents/powershell.md`, since the repo has no PowerShell file left (issue #279).
- The campaign PowerShell files (`run-campaign.ps1`, `run-campaign.Tests.ps1`, `test-stubs/`, `banana-hex.ps1`), the `npm run test:runner` script, and the `.ps1` kept only for them: `capture-match.ps1`, `make-match-oracle.ps1`, `run-dos-oracle.ps1`, `make-dos-oracle.ps1`, `run-dos.ps1` (issue #277).
- `tools/dos/run-probes.ps1`, `run-qb64.ps1` and `make-text-oracle.ps1` (replaced by Node), and `scan-dosbox-mem.ps1` with `probes/wait.bas` and `probes/verscan.bas` (a Windows-only memory reader used once to read QBasic's banner; not ported).
- Six oracle PowerShell scripts: `capture.ps1`, `verify.ps1`, `run-edge.ps1`, `run-endless.ps1`, `sidebyside.ps1` (now `capture.mjs` calling `tools/dos/side-by-side.mjs`) and `make-oracle.ps1` (replaced by the `.mjs` builder from #269). `run-endless.mjs` no longer prints the peak working set. The two campaign-only scripts `capture-match.ps1` and `make-match-oracle.ps1` went with `run-campaign.ps1` (issue #273).
- `RESUME.md`, the cold-start guide from the initial build. Its rules are in `AGENTS.md` and `docs/agents/`, its state in the issues, milestones and `BUILD_LOG.md`, and its tool notes in `docs/oracle-and-targets.md` and `docs/agents/oracle-tooling.md`. The few lines that had no other home moved there: the cold-start steps are now "Starting work" in `docs/agents/git-workflow.md`. The docs-before-merge rule now covers `README.md` and `BUILD_LOG.md`. Docs only (issue #248).

## [0.4.1] - 2026-12-09

Tooling and docs only: ESLint 10, lint and CI checks for the determinism and fixture rules, a lint fix for working checkouts, more precise docs, and agent instructions split by topic. No change to play or frames: the four `src/` edits are mechanical lint fixes, and every parity gate gives the same result (issues #244 and #246).

### Added
- Rules that used to be prose only now fail a check. ESLint bans clock, randomness, DOM and host APIs (`Date`, `performance`, timers, `requestAnimationFrame`, `window`, `document`, `globalThis`, `Math.random` and more) and imports of the page, audio, CLI, `node:*` and React modules in `src/sim` and `src/render` (tests exempt; `Date` stays allowed in `src/sim/game.ts` for the `timerSeed` default), with `tools/lint-determinism.test.ts` proving each ban. The new `fixture-guard` workflow fails a PR that changes a parity-gate fixture or gate test unless it has the `fixture-change` label (`tools/check-fixture-change.mjs`). `AGENTS.md` gains a table of each load-bearing rule and what turns red when it is broken. No change to play or frames (issue #242).

### Changed
- `AGENTS.md` is now a short root file (setup, the gate, and the table of each rule and what turns red) that links to topic files in `docs/agents/`. The rules now say that a pushed branch is brought up to date with `gh pr update-branch` or a merge of `main`, never a rebase plus force-push; that the maintainer merges changes to the supported Node version, releases, `LICENSE` and repository settings; that outside contributors need not sign; that `npm run build` passes before a PR and `npm ci` is the install command; and that "supported browsers" means the current Chrome, Firefox and Safari, with CI testing Chromium only. `fixture-guard` is listed as the required check it is, `src/demo/dos-gate.test.ts` joins the parity-gate list (PR template too), and a PR that improves the qbasic target may lower the DOS ratchet baseline. No change to play or frames (issue #246).
- ESLint 9 (end of life) -> ESLint 10, with `@eslint/js` 10 as a declared devDependency. Four `no-useless-assignment` hits fixed mechanically in `src/render/sun.ts`, `src/sim/play-shot.ts` and `tools/dos/`; no change to play or frames. Dependabot no longer ignores eslint majors (issue #238).

### Fixed
- `npm run check` no longer fails lint on a working checkout: ESLint now ignores every folder in `.gitignore` (`evidence/`, `e2e-out/`, `test-results/` and the rest), and a test keeps the two lists in step. `package.json` `allowScripts` approves esbuild's install script by name, so npm 11 no longer warns on `npm ci` and esbuild bumps stay covered (issue #236).
- `.gitignore` now lists `QBASIC.EXE` and `*.exe`, so real QBasic and compiled oracle binaries cannot be committed by mistake; the README already said they were ignored (issue #246).
- Docs claims made precise and stale figures refreshed: the README TL;DR (and the `package.json` description) states the frame claim and the banana-position claim separately and says the 159 real-QBasic campaign games differed in banana or impact bits; `docs/how-it-was-built.md` lists the current CI jobs and a dated 2026-12-09 GitHub count; out-of-date `RESUME.md` bullets and the `npm run demo` Quick start in `BUILD_LOG.md` are fixed (issue #239).

## [0.4.0] - 2026-12-09

Node 26 is now the minimum supported Node. Node 22 and every Node version older than 26 are no longer supported. No change to play or frames (issue #234).

### Changed
- Node 26 (Active LTS) is now the supported Node: `engines.node` is `>=26` (was `>=22.12`), `.nvmrc` is 26, so CI, Pages, release and the local browser run all use Node 26, and `@types/node` is `^26.6.11` (supersedes Dependabot #217). This is a support change under `docs/stability.md`: the developer commands are no longer promised on Node 22. The built `dist/` is byte-identical to the Node 22 build, and every test and parity gate gives the same result (issue #223).

## [0.3.0] - 2026-12-09

Browser tests for the page and the dependency updates they checked. No change to play or frames (issue #231).

### Added
- Playwright browser tests in the pinned `mcr.microsoft.com/playwright` image (`@playwright/test` 1.65.2): `e2e/smoke.pw.ts` plays a seeded opening and one throw on `qbasic` and `qb64` and checks every flight picture against the port's own frames, that F, Alt+Enter, double-click and M draw nothing, and that sound starts on the first key with the target's wave. `e2e/oracle.pw.ts` compares the canvas with the oracle frames of the 9 scripted matches the page's clock can seed, only when `ORACLE_DIR` is set. CI job `browser`; `pages.yml` runs the smoke on the built `dist/` before upload, so a red smoke stops the deploy. `npm run test:browser:local` runs every mode and the negative controls in one container. `e2e/check-image-pin.mjs` keeps the image tag and the package version together, and `e2e/check-dist-hooks.mjs` fails a `dist/` that contains a test hook (issue #221).
- `npm run test:coverage` (`@vitest/coverage-v8`, report only, no threshold) and CI job `coverage`, which writes the `src/` figures to the job summary (issue #221).

### Changed
- Dependencies: `actions/setup-node` 7.1.0 -> 7.2.0 (#215), `vite` 8.4.0 -> 8.4.1 (#216), `@vitejs/plugin-react` 6.3.0 -> 6.3.1 (#218), `minimatch` 11.0.9 -> 11.0.12 (transitive, Dependabot alert 17, #222). Each was checked by CI and by the browser tests before its merge. `@types/node` 26 (#217) waits for the Node 26 move (#223).
- `ci.yml` and `pages.yml` take Node from `.nvmrc` (still 22) (issue #221).
- `index.html` description and `og:description` now say the port is a source-level translation written by AI coding agents in Kiro Crew under Mike Sherman's direction and verified frame by frame against QB64 and real QBasic, with the repo address. The head gets `rel="author"` and `rel="code-repository"` links, and the `noscript` line links the repo and `docs/how-it-was-built.md`. Nothing new is drawn with JavaScript on; `src/ui/index-html.test.ts` checks it (issue #219).
- README "Verify this release" and CONTRIBUTING say to download release files with `gh release download -p` into an empty folder, not the browser's "Source code (zip)", which has the same file name but fails both checks. README notes that 0.1.0 now has the zip, signature and bundle (issue #213).
- `release.yml` also has a manual `workflow_dispatch` trigger with a required `tag` input. It builds that existing tag and uploads the zip and the `.sigstore.json` bundle to its published (non-draft) release with `--clobber`; it never creates a release and never moves a tag. The tag-push path is unchanged. Meant for 0.1.0, which predates the workflow (issue #211).

## [0.2.0] - 2026-11-30

First release made with the release workflow: signed tag, zip of the built page, build-provenance attestation, and a GPG signature added by the maintainer (issue #209).

### Added
- `.github/workflows/release.yml`: a bare semver tag builds, zips `dist/`, attests the zip (build provenance, `.sigstore.json` bundle) and creates a draft release; the maintainer adds the `.asc` signature and publishes. README gets "Verify this release", CONTRIBUTING gets "Cutting a release" (issue #207).
- Page metadata in `index.html` (description, Open Graph, `twitter:card`, a `noscript` line) and an `aria-label` on the game canvas. Nothing extra is drawn with JavaScript on (issue #205).
- `docs/stability.md`: what 1.x promises and what it does not, and how a break is handled. `SECURITY.md` now says the latest release and `main` get fixes, older 0.x releases do not, and links to it (issue #203).
- OpenSSF Best Practices badge (passing, bestpractices.dev project 17313) in the README.
- `.github/workflows/scorecard.yml` (OpenSSF Scorecard, results to code scanning and the public Scorecard API), `.github/workflows/psscriptanalyzer.yml` and `PSScriptAnalyzerSettings.psd1` (lint of `tools/**/*.ps1`), and a Scorecard badge in the README.
- README gameplay GIF (`docs/images/gameplay.gif`), built by `src/demo/gif-frames.ts` and `tools/make-readme-gif.ps1` with an external ffmpeg (not a dependency).

### Changed
- `pages.yml` also runs when a release is published, so the hosted demo is the tagged version (issue #207).
- `@types/node` is `^22.20.7` (was `^26.6.6`) to match the `engines` floor of Node 22.12 (issue #205).
- GitHub Actions in `ci.yml` and `pages.yml` are pinned to full commit SHAs with the version as a trailing comment (OpenSSF Scorecard Pinned-Dependencies); Dependabot keeps them current.
- `tools/oracle/verify.ps1` writes its failure line with `Write-Output`, and `tools/oracle/run-endless.ps1` no longer has an empty `catch` (PSScriptAnalyzer findings).
- README links to the hosted demo (GitHub Pages) first; docs no longer say Pages is off (issue #191).
- `SECURITY.md` lists the supported versions (0.1.0 and `main`) instead of calling the project unversioned. Docs now record that Mike Sherman played the hosted demo by hand under `?target=qbasic` and `?target=qb64` on 2026-11-30 (not a measured comparison) (issue #199).

## [0.1.0] - 2026-11-29

### Changed
- Issue #187 (pre-public review 2): RESUME and BUILD_LOG no longer say the owner must write a role or reason sentence (he left them out on purpose); fixed a duplicated fragment in the README layout list; removed internal research tags from code comments; `rng.ts` now says what is tested against real QBasic (single-precision TIMER seeds); the src/sim wording in CONTRIBUTING, AGENTS and README says it imports pure render helpers; removed the unused `randomPlayer`; the slowest unit test file runs about 20 s instead of 51 s (hit-rate check against a fixed threshold instead of a random baseline); long paragraphs in RESUME and docs/oracle-and-targets.md split.
- Pre-public code tidy (issue #184): removed the unused `step()` turn engine, `src/sim/trajectory.ts` and the `npm run demo`, `match` and `ai-match` tools; ESLint config in flat `defineConfig` form; `npm run typecheck` also covers `tools/**/*.ts` and `vite.config.ts` (`tsconfig.tools.json`); PR and issue numbers dropped from code comments; `package.json` metadata; page title `QBasic Gorillas port` and a favicon.
- Pre-public docs and provenance fixes (issue #183): NOTICE and README credits name the reproduced screen text, tune strings and sprite DATA; README first screen reworded (measured claim, plain glosses, keyboard note); README sections moved to `docs/fidelity-and-status.md` and `docs/oracle-and-targets.md`; new `docs/project-history.md`; CONTRIBUTING exempts outside contributors from the three-docs rule and lists what needs no oracle files; `Assisted-by:` trailer convention in CONTRIBUTING and AGENTS.md; `credit-soak` wording removed.
- Dependencies (issue #175): added `.github/dependabot.yml` (npm and github-actions, weekly; eslint and typescript majors ignored). vitest 2 -> 5, vite 6 -> 8, @vitejs/plugin-react 4 -> 6, in-range updates in the lockfile; `npm audit` 12 -> 0 vulnerabilities. `vite.config.ts` sets `test.testTimeout` to 120 s (vitest 5 fails synchronous tests over 5 s). `engines.node` is `>=22.12` (vite 8 and vitest 5 need it). Workflows use checkout@v7 and setup-node@v7. Left out: eslint 10 (new no-useless-assignment errors in `src/sim/play-shot.ts` and two tools files) and typescript 7 (typescript-eslint does not support it).
- Tab title is now `qbasic-gorillas-port`. `pages.yml` keeps only `contents: read` at top level; `pages: write` and `id-token: write` moved to the deploy job. `package.json` has `engines.node >=22` and there is a `.nvmrc` (22). Removed `docs/dos/dosbox-x.mike.conf` (only docs mentioned it; `dosbox-x.pinned.conf` and `docs/dos/dosbox-x-settings.md` stay) (issue #173).
- The live game plays through the same `doShot` path that the oracle comparison checks
  (#61).
- The `qbasic` target follows real QBasic's TIMER, SINGLE `.1` and `9.8`, and 64-bit
  intermediates in the banana path (#140, #148).
- Throws that stay above the screen are bounded in the live display; this is a documented
  deviation (#150).

### Added
- OpenSSF Best Practices badge (passing, bestpractices.dev project 17313) in the README.
- CI now runs `npm run build` after `npm run check`. New `.github/workflows/pages.yml` builds with Vite (base `/qbasic-gorillas-port/`, set only in that workflow) and deploys to GitHub Pages; it is `workflow_dispatch` only, so it does nothing until Pages is enabled and the workflow is run by hand (issue #171).
- docs/how-it-was-built.md (an account of the method, the oracle edits, the gates, the campaigns, the independent reviewers, signing and what is not verified) and ARCHITECTURE.md (layers, target setting, data flow, tools and gates; the README's UI internals list moved into it), linked from the README and the reports index (issue #169). Docs only.
- README TL;DR, UI section folded into How to play, Quick start shrunk (issue #167): a four-bullet summary under the title, one description of keys and target, the dropped UI facts kept as a UI internals list, README line 16 reworded, and 9 broken UTF-8 sequences in BUILD_LOG.md repaired (none elsewhere in tracked text files). Docs only.
- Honest method wording (issue #165): the check is differential verification against instrumented copies of the original, not black box; the project is titled qbasic-gorillas-port everywhere; sound and page pacing are recorded as played by Mike by ear.
- README first screen (pitch, picture, why it is hard, what it demonstrates, who did what, what is and is not verified), a How to play section, six headless screenshots in `docs/images/` (`npm run readme-shots`), `docs/reports/README.md` (reports index) and a "needs oracle files" column in the npm scripts table (issue #163).
- `NOTICE` and a README Credits section (Microsoft/IBM, QB64 MIT notice, DOSBox-X, Galleon's SaveImage); credit comments in the QB64-derived files.
- Provenance wording: the port is a faithful translation of GORILLA.BAS, no longer called clean-room (issue #161).
- MIT LICENSE (Copyright (c) 2026 Mike Sherman); README, CONTRIBUTING, AGENTS and RESUME now say the port's code is MIT and GORILLA.BAS is not covered.
- Repository conventions: `AGENTS.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`,
  `SECURITY.md`, this changelog, issue and pull request templates, a CI workflow and
  `.editorconfig`.
- Deterministic simulation core: QBasic RNG, skyline and gorilla placement, pixel-buffer
  collision, turn engine, headless demo and snapshot tools (2026-10-30, #2 to #40).
- Pixel-diff tooling against the original: `npm run compare` and `compare-match`
  (#43, #54, #56), a QB64 oracle with scripted matches and named frame hooks (#58), and
  a drift gate over the frames of all 20 scripted matches (#59, #82).
- Original drawing routines ported to 0 px parity: level generation, gorillas, sun, HUD
  with the 8x14 font, banana flight, explosions and craters (#47 to #57).
- Full game rules: gravity, names, rounds, game over, scoring, fractional seeds and the
  TIMER seed (#64 to #86).
- Whole-game campaigns that play random full matches against the oracle, 486 QB64 games with
  identical results (#80, #84, #88; `docs/campaigns/README.md`) and 159 real-QBasic games (#134).
- Original pacing on the Rest/PLAY wait schedule and the original's 12 `PLAY` tunes through
  Web Audio (#98, #100, #128, #130).
- Real QBasic 1.1 under DOSBox-X as a second oracle: probes, a DOS frame oracle, exact
  LINE, CIRCLE and PAINT models, text-screen capture, and a `-Target qbasic` campaign
  mode (#110 to #136).
- Render target setting `qbasic` | `qb64` (`--target`, `?target=`), `qbasic` by default
  (#118 to #126).
- Original-style UI: one canvas that shows what GORILLA.BAS shows, typed input in the
  canvas, Tab for AI vs AI, full screen and mute keys that draw nothing (#69).
- Pester tests for the campaign runner (#142, #144).

### Fixed
- Banana x and y are bit-exact against QB64 using x87-style cos and sin (#59, #70).
- Compare tools fail on zero frames, duplicate frames, blank frames and missing oracle
  frames instead of passing (#91, #96).
- Audio notes end after their last whole cycle, which removed the end-of-note click
  (#128).
- The banana is erased at once when it leaves the top of the screen (#132).

### Known limits
- Sound is built and compared as waveforms. Mike played full games in a browser with sound
  on and says it sounds fine (by ear on his machine, not measured).
- The original reseeds from `TIMER` every round, so the port derives round seeds.
- CGA mode is out of scope; the target is EGA `SCREEN 9`, 640x350.
- `GORILLA.BAS` is Microsoft's and is not in this repository.

[Unreleased]: https://github.com/MikeSherman/qbasic-gorillas-port/compare/0.5.2...main
[0.5.2]: https://github.com/MikeSherman/qbasic-gorillas-port/compare/0.5.1...0.5.2
[0.5.1]: https://github.com/MikeSherman/qbasic-gorillas-port/compare/0.5.0...0.5.1
[0.5.0]: https://github.com/MikeSherman/qbasic-gorillas-port/compare/0.4.1...0.5.0
[0.4.1]: https://github.com/MikeSherman/qbasic-gorillas-port/compare/0.4.0...0.4.1
[0.4.0]: https://github.com/MikeSherman/qbasic-gorillas-port/compare/0.3.0...0.4.0
[0.3.0]: https://github.com/MikeSherman/qbasic-gorillas-port/compare/0.2.0...0.3.0
[0.2.0]: https://github.com/MikeSherman/qbasic-gorillas-port/compare/0.1.0...0.2.0
[0.1.0]: https://github.com/MikeSherman/qbasic-gorillas-port/releases/tag/0.1.0
