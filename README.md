# qbasic-gorillas-port

[![CI](https://github.com/MikeSherman/qbasic-gorillas-port/actions/workflows/ci.yml/badge.svg)](https://github.com/MikeSherman/qbasic-gorillas-port/actions/workflows/ci.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/MikeSherman/qbasic-gorillas-port/badge)](https://scorecard.dev/viewer/?uri=github.com/MikeSherman/qbasic-gorillas-port)
[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/17313/badge)](https://www.bestpractices.dev/projects/17313)

[Architecture](ARCHITECTURE.md) | [How it was built](docs/how-it-was-built.md) | [Contributing](CONTRIBUTING.md) | [Project history](docs/project-history.md) | [Stability](docs/stability.md)

## TL;DR

- **Play it: [https://mikesherman.github.io/qbasic-gorillas-port/](https://mikesherman.github.io/qbasic-gorillas-port/)** (desktop browser and keyboard; type the angle and velocity; Tab at the intro starts AI vs AI). To run it locally: `npm ci` then `npm run dev`.
- **What:** GORILLAS is a two-player artillery game that shipped with QBasic (the BASIC interpreter that came with MS-DOS) in 1991. Two gorillas stand on a city skyline and throw exploding bananas at each other; you type an angle and a velocity. This project rebuilds the game (GORILLA.BAS) in TypeScript for the browser.
- **How close, frames:** every compared frame (640x350) has 0 differing pixels against two running originals, QB64 and real QBasic 1.1 under DOSBox-X: all frames of 20 scripted matches (8,785 QB64 and 10,019 real-QBasic frames) and of 645 recorded full games (486 against QB64, 159 against real QBasic).
- **How close, banana positions:** compared as exact floating-point bits, separately from the pixels. Against QB64, every banana position and flight-end impact point is bit-exact in the 20 scripted matches and the 486 games (the first 320 games compared every second banana step). Against real QBasic, 5,384 of the 5,426 stored positions of the 20 scripted matches are bit-exact and the other 42 are within 1 ULP (the smallest possible difference between two floating-point numbers). The 159 real-QBasic games ran before that arithmetic fix and every one differed in banana or impact bits, by at most 2.3e-4 px and with no pixel changed; they were not re-run. The sound matches by ear only; it has not been measured.
- **How it was built:** AI coding agents wrote the code and tests under Mike Sherman's direction, and every change went through an issue, a pull request and a signed squash merge. [How it was built](docs/how-it-was-built.md) says who did what, how the port was checked and what is not verified.

A TypeScript/React port of IBM QBasic **GORILLAS** (GORILLA.BAS, 1991), checked pixel by pixel against the running original.

![Gameplay: a banana passes through the sun and its face turns surprised, then the next throw hits a gorilla and the winner dances](docs/images/gameplay.gif)

*The GIF is a whole short game played through the page's own `Flow` (`qbasic` target, seed 2024, 26 s, 640x350, the exact EGA colours): the names Alice and Bob, the points and gravity prompts typed key by key, then two throws with Angle and Velocity typed before each. Throw 1 (55, 57) crosses the sun's face (surprised face at about 8 s) and craters a building; throw 2 (45, 70, Bob) hits Alice (explosion at about 20 s) and Bob dances. Typing speed (170 ms a key) is an assumption; the play frames keep the original's pacing. It is the `b_sun` match with throw 1 changed, so it is the port's own rendering with no oracle capture. `node tools/make-readme-gif.mjs --ui --match <move-file>` rebuilds it with any ffmpeg on `PATH`; ffmpeg is not a dependency of the repo.*

**Why this is hard.** The original has no specification. The port has to match its floating-point maths and its random numbers bit for bit, because the collision test reads the pixels that were drawn, so a one-bit difference changes who wins.

The two original runtimes also disagree with each other: QB64 and real QBasic 1.1 draw lines and circles differently and use different fonts, TIMER and sound. So the port is checked against both, and it has a render target for each (`qbasic`, the default, and `qb64`).

**What this demonstrates.**
- Differential verification against a reference: the port is a source-level translation of the original, checked by running edited copies of the original in QB64 and real QBasic (the "oracle": the original game with a few lines added so it can read scripted moves and dump every frame and banana position). Hashes and fixtures of those dumps are committed, so the test suite fails if the port's output drifts.
- Deterministic simulation: a pure, headless `src/sim` with a QBasic-compatible random number generator and x87 long-double arithmetic (the 80-bit floating-point format the original's maths used).
- Test design: 20 scripted matches, whole-game campaigns of random matches (159 against real QBasic, 486 against QB64), and event checks on banana positions as hex bits, because pixel equality can hide small floating-point drift.
- An AI-agent workflow with a paper trail: every change has an issue, a branch, a pull request and a signed squash merge, and the dated build log and the issue and pull request trail record why each change was made.

**Who did what.** Mike Sherman directed the work, set the rules, made the decisions and reviewed the results. AI coding agents wrote the code and the tests. They ran in Kiro Crew, an agent tool in which one coordinating session hands each task to its own agent session. The agents also read the original GORILLA.BAS source while doing it; see the credits section at the end.

**What is and is not verified.**

| claim | reproduce it from a clone with `npm run check` | needs local material (GORILLA.BAS, QB64, DOSBox-X, QBASIC.EXE) |
|---|---|---|
| Opening frames, 0 differing pixels | yes, against committed fixtures (seeds 2024 and 7) | re-capturing the oracle frames; the other seeds |
| 20 scripted matches, frame hashes and banana and impact bits | yes, the hashes are committed (QB64 and real QBasic) | re-capturing the 8,785 QB64 and 10,019 DOS frames |
| Real-QBasic banana arithmetic, TIMER seeds, RNG | yes, against committed numeric fixtures | re-running the probes |
| UI text screens and page frames | the `src/ui` tests only | the 0 px comparison with real QBasic's text memory (55 frames) |
| Whole-game campaigns (159 and 486 games) | no, only the summary tables in `docs/campaigns/` | all of it |
| The built page in a browser: typed names and one throw paint the same frames as `ui-frames` on both targets; a two-round match to GAME OVER, "play again?" answered y and n, and an AI vs AI round (Tab) paint the same pictures as the page's own `Flow` run headless; F, Alt+Enter, double-click and M draw nothing, sound starts on the first key with the target's wave | no; `npm run test:browser` in the Playwright Linux image (CI job `browser`, and the Pages build before upload), or on a macOS or Linux host, or `npm run test:browser:local` (host, or Docker) | the browser canvas against the oracle frames of the 9 scripted matches whose round seeds the page's clock can produce: 8 under qbasic (real-QBasic frames) and `t_timer_seed` under qb64 (`npm run test:browser:local` with `evidence/`; never in CI). The other 11 matches cannot run in the browser; the reasons are in [ARCHITECTURE.md](ARCHITECTURE.md#tests-and-gates) |
| Sound heard on the page, page pacing in a browser | no (the browser tests use a fake clock and check the wave type only) | Mike played full games in a browser with sound on and says it sounds fine; by ear on his machine, not measured. On 2026-11-30 he also played the hosted demo by hand under `?target=qbasic` and `?target=qb64`; a play-through, not a measured comparison |

Measured results and the known deviations are in [docs/fidelity-and-status.md](docs/fidelity-and-status.md).

## How to play

The game is hosted at [https://mikesherman.github.io/qbasic-gorillas-port/](https://mikesherman.github.io/qbasic-gorillas-port/). To run it locally you need Node 26 or newer and npm, a desktop browser and a keyboard (the page has no touch input).

```bash
npm ci
npm run dev        # http://127.0.0.1:5173
```

One canvas and nothing else: no forms, hints or overlays. (The page head carries a description and links to the author and this repo for readers that do not run JavaScript; the `noscript` line links the repo and [how it was built](docs/how-it-was-built.md). None of it is drawn.) Everything is typed into the canvas as in the original: the intro, names, points and gravity, angle and velocity (type the angle, press Enter, type the velocity, press Enter), GAME OVER and "Would you like to play again?".

| Differs from the original | Why |
|---|---|
| **Tab** at the intro starts AI vs AI | the one visible addition |
| **F**, **Alt+Enter** or a double-click toggles full screen; **M** mutes | both draw nothing |
| **n** at "play again" returns to the intro | the original ends the program, which a web page can't |
| Sound starts on the first key press | browsers block sound until then |

**Which original.** `?target=qbasic` (default) copies real QBasic 1.1: EGA 8x14 text, QBasic's line and circle drawing, square-wave sound. `?target=qb64` copies QB64: 8x16 text, its own drawing, triangle-wave sound. The target is fixed for the match and has no on-screen control.

**For developers.** The whole program flow is headless in `src/ui/flow.ts`, and the React page only draws it. `npm run ui-screens` saves a PNG of each screen. `npm run ui-frames -- <move-file>` plays a scripted match through the page's own flow for `compare-match`; 19 of the 20 matches work, because `p_x87_corners` throws faster than the prompt accepts. The browser tests (`e2e/`, issue #221) load the built page in Chromium, Firefox and WebKit (issue #225) inside the pinned Playwright image, type the same keys and compare the canvas pixels with `ui-frames`, or (full games, play again and AI vs AI, issue #224) with the page's own `Flow` run headless on the same keys and clock; they run in CI, in the Pages build before upload, and locally on a macOS or Linux host or with `npm run test:browser:local` (on the host, or in Docker).

Test reports: [ui-oracle-test](docs/reports/ui-oracle-test.md), [ui-oracle-retest](docs/reports/ui-oracle-retest.md). The internals are in [ARCHITECTURE.md](ARCHITECTURE.md#ui-internals).

| | |
|---|---|
| ![Intro screen](docs/images/01-intro.png) | ![The GorillaIntro screen, "STARRING: Alice AND Bob", with the two gorillas](docs/images/02-starring.png) |
| ![Opening scene, Alice's turn](docs/images/03-opening-scene.png) | ![A banana in flight](docs/images/04-banana-flight.png) |
| ![The banana reaches Bob](docs/images/05-banana-at-target.png) | ![Bob is hit, Alice dances, the building has a crater](docs/images/06-hit-and-dance.png) |

All six images come from `npm run readme-shots` (headless, `qbasic` target, seed 2024, Alice and Bob typed through the real prompts).


> **Attribution and licence:** a faithful TypeScript translation of QBasic's
> GORILLA.BAS (IBM/Microsoft, 1991), checked pixel by pixel against QB64 and real
> QBasic. The original `.BAS` source is **not** in this repository and must never be
> committed (`*.BAS`, `*.bas` and `qb64/` are gitignored, as is `evidence/`). The game's
> screen text (including the IBM copyright line), its tune strings and its sprite and
> banana DATA reproduce the original's. Some code was ported from QB64's source. See
> [NOTICE](NOTICE) and "Credits and licence" at the end of this file.

## How faithful is it?

Measured against the original compiled with QB64 V2.1, and against real QBasic 1.1 under DOSBox-X, not by eye. The summary is the TL;DR above. The measurements, the status of sound and the UI, the known deviations and what is not done are in [docs/fidelity-and-status.md](docs/fidelity-and-status.md).

The render target setting, the oracle capture commands, the whole-game campaign runner and the DOS comparison are in [docs/oracle-and-targets.md](docs/oracle-and-targets.md).

## Quick start

Needs Node 26 or newer and npm. No other tools are needed to run the tests or work on `src/`. To run the game, see "How to play" above.

```bash
npm ci
npm run check      # typecheck + lint + vitest (the green gate; it prints the file and test counts)
```

In a Windows PowerShell, use `npm.cmd` instead of `npm` when passing flags after `--`
(`npm.ps1` drops the `--`). The tools under `tools/` are Node scripts and run the same on macOS, Linux and Windows.

### npm scripts

| script | what it does | needs oracle files |
|---|---|---|
| `npm run dev` | Vite dev server on 127.0.0.1 (the original-style canvas game) | no |
| `npm run build` | `tsc -b` then `vite build` into `dist/` | no |
| `npm run preview` | serve the production build | no |
| `npm test` | `vitest run` | no |
| `npm run test:watch` | vitest in watch mode | no |
| `npm run lint` | ESLint | no |
| `npm run typecheck` | `tsc --noEmit` for `src/`, then for `tools/**/*.ts`, `vite.config.ts`, `vitest.mutation.config.ts`, `e2e/**/*.ts` and `playwright.config.ts` (`tsconfig.tools.json`) | no |
| `npm run check` | typecheck + lint + test | no |
| `npm run test:coverage` | vitest with V8 coverage of `src/` (text summary, `coverage/coverage-summary.json` and an HTML report in `coverage/`); report only, no threshold, and not part of `check` (about 4 minutes, against 1 for `npm test`). CI job `coverage` publishes the figures | no |
| `npm run test:mutation` | Stryker mutation testing of `src/sim` against the `src/sim` tests (`stryker.config.json`, `vitest.mutation.config.ts`); report only, no threshold, not in `check` or CI. Split it with `--mutate` so each run stays well under 2 hours; `MUTATION_GATES=1` adds the QB64 and real-QBasic fixture gates. Results and times: [`docs/reports/mutation-src-sim.md`](docs/reports/mutation-src-sim.md) | no |
| `npm run test:browser` | Playwright Test (`e2e/*.pw.ts`, `playwright.config.ts`) against `vite preview` of `dist/` (run `npm run build` first; `PW_BASE=/qbasic-gorillas-port/` for the Pages base path). CI runs it in the pinned `mcr.microsoft.com/playwright` image; on macOS or Linux it can run on the host after `npx playwright install chromium firefox webkit`; never directly on a Windows host. Three projects, `chromium`, `firefox` and `webkit` (`--project=<name>` runs one). The oracle tests run only with `ORACLE_DIR` set, on Chromium | no (macOS or Linux host, or the Playwright image) |
| `npm run test:browser:local` | every browser-test mode in sequence (`e2e/run-local.mjs` starts `e2e/run-local.sh`), directly on a macOS or Linux host, or in one container of the pinned Playwright image (`--docker`; the only route on a Windows host, where Playwright never runs directly), on the `.nvmrc` Node: the image-pin check, `npm run check`, the PR smoke, the negative controls, the oracle mode when `evidence/` exists (mounted read-only, else skipped with a message) and the Pages base-path build with `dist/` hashed before and after; writes `e2e-out/local/summary.md`. Flags after `--`: `--docker`, `--host`, `--out <folder>`, `--evidence <folder>` | the oracle steps only (a host run on macOS or Linux, or Docker) |
| `npm run timing [-- <move-file>]` | wall time per throw of a scripted match under the original's Rest/PLAY pacing (headless) | no |
| `npm run sound-wavs` | renders the original's tunes to `evidence/compare/audio/*.wav` (`<tune>-qbasic.wav` square wave and `<tune>-qb64.wav` QB64 triangle) so they can be listened to | no |
| `npm run ui-screens` | writes a PNG per text screen of the original-style UI (headless) | no |
| `npm run readme-shots [-- out dir]` | writes the README screenshots to `docs/images/` (headless, qbasic target, names Alice and Bob typed through the real prompts) | no |
| `npm run snapshot [-- seed] [--target qb64\|qbasic]` | headless PNG and `.attr` of the opening scene into `evidence/` (default seed 2024); qbasic writes `scene-qbasic-<seed>.*` | no |
| `npm run match-frames -- <move-file> [--ban-every k] [--out dir] [--target qb64\|qbasic] [--strict] [--top]` | plays a move file (see `tools/oracle/FRAMES.md`; labels stress values the original cannot produce, `--strict` rejects them) and writes every named frame (`--top` adds the `top-<S>` frames while the banana is above the screen) as `evidence/scene-<match>-<frame>.attr` plus events JSON | no |
| `npm run ui-frames -- <move-file> [--target qb64\|qbasic] [--ban-every k] [--top] [--out dir]` | same frame files as `match-frames`, but the pixels come from the page's `Flow` driven with typed keys (`src/ui`); refuses a match with velocity above 360; fails if its frame names differ from `match-frames` | no |
| `npm run compare -- <seed> [--nohud] [--target qb64\|qbasic]` | pixel diff of one oracle opening frame against the port's, with per-region counts | yes (`evidence/oracle` or `evidence/dos/frames`) |
| `npm run compare-match -- <match> [--target qb64\|qbasic] [--oracle-dir dir]` | pairs the oracle and port frames of a match, prints a per-frame table and an events diff; exit 1 on any difference | yes (`evidence/oracle` or `evidence/dos/frames`) |
| `npm run gen-matches -- --seed S --count N --out dir` | writes random whole-game move files for the campaign (see [docs/oracle-and-targets.md](docs/oracle-and-targets.md)) | no |

`npx tsx src/demo/live-frames.ts [seed] [out dir]` renders PNGs of the live canvas
path headlessly (no npm script).

## Verify this release

From 0.2.0, each GitHub release has `qbasic-gorillas-port-<version>.zip` (the built page, `dist/`), a detached GPG signature `qbasic-gorillas-port-<version>.zip.asc`, and a build-provenance attestation bundle `qbasic-gorillas-port-<version>.sigstore.json`. 0.1.0 predates the release workflow; its zip, signature and bundle were added afterwards (the zip is built from the 0.1.0 tag, but its attestation names the workflow run on `main`, not the tag). Check the zip either way. Download the assets with `gh release download <version> -R MikeSherman/qbasic-gorillas-port -p "qbasic-gorillas-port-<version>.zip*"` into an empty folder. Do not use the browser's "Source code (zip)" link: it has the same file name but is a different, larger file and fails both checks.

```bash
# GPG signature, made by hand by the maintainer
curl -sL https://github.com/MikeSherman.gpg | gpg --import
gpg --verify qbasic-gorillas-port-<version>.zip.asc qbasic-gorillas-port-<version>.zip

# Build attestation: proves the zip was built by this repo's release workflow from the tag
gh attestation verify qbasic-gorillas-port-<version>.zip -R MikeSherman/qbasic-gorillas-port
```

The signing key fingerprint is `4CB884C4E7AF3B14` (public key: https://github.com/MikeSherman.gpg). `gpg --verify` should say `Good signature` and show that key. The zip is built with the default Vite base, so serve it from a site root. The hosted demo is built separately with base `/qbasic-gorillas-port/` and redeploys when a release is published.

## Project layout

How the layers fit together, the data flow and the gates: [ARCHITECTURE.md](ARCHITECTURE.md). How the port was built and checked, and what is not verified: [docs/how-it-was-built.md](docs/how-it-was-built.md).

- `src/sim/`: deterministic simulation (no DOM, no clock; it imports pure helpers from `src/render/`). QBasic RNG with the QB64
  constants (`rng.ts`), skyline and gorilla placement (`cityscape.ts`), pixel-buffer
  collision (`collision.ts`), game setup and round helpers (`game.ts`), `doShot` and the frame hooks (`play-shot.ts`, the verified path the page uses), x87 long-double arithmetic (`long-double.ts`), the aiming AI
  (`player.ts`), the `GetNum#` keystroke reducer (`get-num.ts`, used by the UI's number entry).
- `src/render/`: EGA palette, scene rasteriser, gorilla sprite, sun, banana,
  explosion, 8x14 HUD font, the live match driver (`live-match.ts`),
  which replays each throw on the original's Rest/PLAY wait schedule
  (`src/sim/timing.ts`, PLAY grammar in `src/sim/play-music.ts`, report `docs/reports/timing-parity.md`).
- `src/ui/` and `src/audio/`: the original-style canvas page (`flow.ts` is the whole program flow, headless; `OriginalUi.tsx` draws it; it replaced `GorillaCanvas.tsx`) and the Web Audio player for PLAY.
- `src/demo/`: command-line tools (`snapshot`, `match-frames`, `live-frames`,
  `ui-frames`, `ui-screens`, `timing-report`, `sound-wavs`, `oracle-hashes`, `dos-crops`, `dos-ratchet`).
- `src/tools/`: `compare` and `compare-match` (oracle vs port).
- `src/tools/gen-matches.ts`: random whole-game move-file generator for the campaign.
- `tools/oracle/`: Node scripts that build and run the QB64 oracle,
  the frame-name contract `FRAMES.md`, and the match move files. `tools/dos/`: real QBasic under DOSBox-X (probes, frame and text oracles, raster rules; set `DOSBOX_X`, `QBASIC_EXE`). `tools/campaign/`: whole-game campaign runner and analysers. `tools/font/`: font table generators. The `.bas` sources under `tools/` are the project's own probe and harness programs and are force-added despite the `*.bas` ignore rule; only `GORILLA.BAS` and copies of it are forbidden.
- `docs/`: `docs/reports/` (committed copies of the reports a resumer needs), `docs/campaigns/`, `docs/dos/` (DOSBox-X record). `.github/`: CI, issue and PR templates. `LICENSE`: MIT.
- `evidence/` (gitignored): oracle captures, port snapshots, and `evidence/compare/*.md`
  reports of each comparison.
- Stability ([docs/stability.md](docs/stability.md)): what 1.x promises (frames and results for a given target, seed and input; the URL option and keys; the npm commands) and what it does not (`src/` as a library, the Windows-only tools, touch, CGA, sound beyond checking by ear).
- Project history ([docs/project-history.md](docs/project-history.md)): `BUILD_LOG.md` (dated record of what was built, with issue and PR links), `CHANGELOG.md` and the reports index. The rules for AI agents are in `AGENTS.md` and `docs/agents/`.

### UI internals

See [ARCHITECTURE.md](ARCHITECTURE.md#ui-internals).

## Conventions

- Test-driven; `main` stays green (`npm run check`).
- Lint keeps `src/sim` and `src/render` free of clock, randomness and DOM use, and a PR that
  changes a parity-gate fixture fails unless it has the `fixture-change` label. `AGENTS.md`
  lists each rule and what turns red when it is broken.
- Feature branch, then a pull request linked to an issue, then squash-merge. Never push
  to `main` directly.
- Before a PR is merged, `README.md` and `BUILD_LOG.md` are checked in that PR:
  each is updated or noted in the PR as unchanged. Outside contributors are exempt; the
  maintainer folds their change into these files at merge (see `CONTRIBUTING.md`).
- Portable: Node and npm only, including the oracle scripts (macOS, Linux and Windows).

## Credits and licence

The game, its design and its source are Microsoft's: **GORILLA.BAS** shipped with QBasic (IBM/Microsoft, 1991). It is **not in this repository** and must not be committed; the oracle and DOS tooling expect you to supply it (and `QBASIC.EXE`) locally, and both are gitignored. This project is a faithful translation of GORILLA.BAS into TypeScript, not an independent rewrite.

The author agents read the original source: the banana DATA, the gorilla sprite routine and the game flow were translated (as new TypeScript, not by copying the file), and its line numbers are cited in comments. The translation is verified differentially, not as a black box: instrumented copies of GORILLA.BAS (the harness scripts in `tools/oracle` and `tools/dos` patch a copy of the source to read scripted moves, fix the seed, skip the intro and sound, and dump every frame and banana position) run in QB64 and in real QBasic 1.1 under DOSBox-X, and the port's frames and positions are compared with theirs pixel by pixel.

The harness edits only add input, seeding and read-only dump hooks; they were reviewed by reading, and not checked by running the unmodified original side by side (see the Provenance section of `BUILD_LOG.md`, 2026-11-29).

### Credits

How the work was split between Mike Sherman and the AI agents, and how it was checked: [docs/how-it-was-built.md](docs/how-it-was-built.md).

Full detail and licence texts are in [NOTICE](NOTICE).

- **Microsoft / IBM**: GORILLA.BAS (QBasic, 1991): game design, DATA and sprite routine. Translated, never committed. Not covered by this repo's licence. The on-screen text (including the IBM copyright line), the tune strings and the sprite and banana DATA reproduce the original's.
- **QB64** (Galleon and the QB64 Team, MIT licence): the CIRCLE rasteriser, PUT behaviour and RNG constants were ported from QB64 V2.1 `libqb.cpp`; the 8x16 font table (and the 8x14 table derived from it) comes from QB64's built-in charset. Notice text is reproduced in NOTICE.
- **DOSBox-X**: used as a local tool to run real QBasic. Not distributed or modified here.
- **Galleon's `SaveImage` SUB** (QB64 wiki, https://qb64.com/wiki/SAVEIMAGE.html): kept in `tools/oracle/saveimage-sub.bas`. No licence is stated on that page.
- **Kiro Crew** (the agent tool whose AI coding agents wrote the code under Mike Sherman's direction); see [docs/how-it-was-built.md](docs/how-it-was-built.md) and [BUILD_LOG.md](BUILD_LOG.md).

### Licence

The port's own code is released under the MIT licence: see [LICENSE](LICENSE) (Copyright (c) 2026 Mike Sherman), matching the `license` field in `package.json`. **That licence covers only the port's own code.** **GORILLA.BAS is Microsoft's, is not in this repository and is not covered by this licence.** The QB64-derived parts remain under QB64's MIT licence (see NOTICE), and the MIT licence does not extend to DOSBox-X or QBasic, which remain under their own terms.

See [CONTRIBUTING.md](CONTRIBUTING.md) before sending changes.
