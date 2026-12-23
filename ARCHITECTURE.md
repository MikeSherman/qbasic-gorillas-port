# Architecture

How the code of qbasic-gorillas-port is laid out and how a keystroke becomes pixels, timing and sound. For how the project was built and checked, see [`docs/how-it-was-built.md`](docs/how-it-was-built.md). For the commands, see the [README](README.md).

The port is a TypeScript translation of IBM QBasic GORILLA.BAS (1991). Its design follows from one constraint: the original decides hits by reading the pixels it drew, so the port has to draw the same pixels, and everything that touches those pixels has to be deterministic.

## Layers

The layers are separated by what they may touch (DOM, clock, browser APIs), not by a strict import order. `src/sim` has no DOM and reads the clock only as the default argument of `timerSeed`, but the shot layer (`play-shot.ts`) and the AI (`player.ts`) import the drawing routines from `src/render`, because the original draws and tests on the same pixels. Nothing in `src/sim`, `src/render` or `src/audio/scheduler.ts` imports `src/ui`.

| layer | directory | rule | what is in it |
|---|---|---|---|
| simulation | `src/sim/` | pure and deterministic: no DOM, no global RNG; the clock enters only as the `now` argument of `timerSeed` (default: the current time) | QBasic RNG (`rng.ts`), skyline and gorilla placement (`cityscape.ts`), pixel-buffer collision (`collision.ts`), game setup and round helpers (`game.ts`), the shot layer `doShot` and its frame hooks (`play-shot.ts`), x87 long-double arithmetic (`long-double.ts`, `qb-math.ts`), AI players (`player.ts`), the `GetNum#` keystroke reducer (`get-num.ts`), the pacing model (`timing.ts`), the PLAY grammar (`play-music.ts`), the target type (`target.ts`) |
| rendering | `src/render/` | draws into an attribute buffer (one EGA colour index per pixel, 640x350) | palette, scene rasteriser, gorilla sprite, sun, banana, explosion, HUD fonts, CIRCLE rasterisers, per-target rules (`target.ts`), and the live match driver (`live-match.ts`) |
| audio | `src/audio/` | a pure scheduler plus a thin Web Audio player | `scheduler.ts` turns PLAY note events into timed tones; `player.ts` plays them and returns `null` outside a browser, so headless tools are silent; `wav.ts` renders WAV files for listening |
| UI | `src/ui/` | `flow.ts` is headless; only `OriginalUi.tsx` touches the DOM | the whole program flow as a state machine, the SCREEN 0 text console, the original's pauses, and the one React component |
| tools | `src/demo/`, `src/tools/` | command-line only | the scripts behind the `npm run` commands, and the compare and move-file generator libraries |

`src/main.tsx` renders `App`, which renders `OriginalUi` and nothing else.

## The target setting

The port reproduces one of two originals, chosen once per match and recorded with it:

- `qbasic` (the default): real QBasic 1.1 under DOSBox-X.
- `qb64`: QB64 V2.1, the first oracle.

It is `GameConfig.target` (`src/sim/target.ts`) and a plain parameter through the renderer, the shot layer and the AI. There is no global, because the tests run both targets in one process. The per-target rules (HUD font, LINE, CIRCLE, gorilla mask) are one record per target in `src/render/target.ts`. On the page the target comes from `?target=qb64|qbasic` in the URL and has no on-screen control. The CLI takes `--target`.

**Why it changes gameplay and not only pixels.** The original finds a hit by reading the colour at the banana's sample points (`POINT`). The two originals draw lines and circles differently, so the gorilla sprite and the sun cover different pixels, so the same throw can hit in one and miss in the other. The AI aims by searching through the raster too. The target therefore belongs in every replay and campaign key. Other things that differ by target: the text font and screen size (qbasic 8x14 at 640x350, qb64 8x16 at 640x400), the banana's constants (SINGLE `.1` and `9.8` under qbasic), the `TIMER` form used for seeds, the shape of the sound wave, and whether background `PLAY` blocks once QBasic's queue is full (`PlayQueue` in `src/sim/timing.ts`).

Every QB64 gate pins `qb64` explicitly, so changing the default never changes what a gate means.

## Data flow

### From a key to a frame

```
key / time  ->  Flow (src/ui/flow.ts)  ->  LiveMatch (src/render/live-match.ts)  ->  doShot (src/sim/play-shot.ts)
                                                                                         |
                                       OriginalUi paints  <-  Playback: start buffer + write journal + named markers
```

1. `OriginalUi` forwards key presses to `Flow.key`, and elapsed time to `Flow.advance`, and paints whatever `Flow.frame()` returns onto one canvas. It adds nothing of its own.
2. `Flow` is GORILLA.BAS's main program (Intro, GetInputs, GorillaIntro, PlayGame, GAME OVER, play again?) as one state machine. Text screens go through the SCREEN 0 console in `console.ts`. Typed numbers go through the `GetNum#` reducer in the sim, so entry behaves like the original's.
3. When a throw is entered, `LiveMatch.throwShot` calls `doShot`, the line-for-line port of PlotShot, on the same attribute buffer that the collision test reads. The banana is drawn and erased on that buffer, as in the original, so craters persist and the sun is redrawn in place.
4. `doShot` calls frame hooks with the names in `tools/oracle/FRAMES.md`. `LiveMatch` records the buffer writes as a journal instead of copying the buffer, and returns a `Playback`: the buffer before the throw, the journal and one marker per named hook. Applying the journal up to a marker reproduces the frame that `npm run match-frames` writes for that name. That equality is what makes the page testable against the oracle.
5. Each round is seeded from the clock with `timerSeed(now, target)`, like `RANDOMIZE (TIMER)`. `new Flow({ seed })` pins the seed for tests and tools.

### Timing

The original paces itself with `Rest` (a busy wait on `TIMER`) and blocking `PLAY`. The port models this in `src/sim/timing.ts` without a machine: `Rest t` waits `t` seconds, quantised to the 18.2 Hz BIOS tick. A `WaitAccumulator` records the waits and `PLAY` calls during a shot. `frameTimes(playback)` gives the time of each frame and `playTimes(playback)` the start of each `PLAY`. `PLAYBACK_SPEED` is the one knob. `OriginalUi` replays the journal on those times with `requestAnimationFrame`.

### Sound

`parsePlay` (`src/sim/play-music.ts`) turns a `PLAY` string into note events and keeps the persistent state (tempo, length, octave, mode) in a `PlayState` that lasts the whole program, so the intro's `MB` and `T160` carry into the game as in the original. Tools never play sound. The page passes a Web Audio player to `new Flow({ sound })`, which receives every `PLAY` call. `src/audio/scheduler.ts` turns them into timed tones, ending each after its last whole cycle as QB64 does. The wave follows the target: square under `qbasic`, triangle under `qb64`. Audio never affects frames or waits. It unlocks on the first key or click, and M mutes.

### Keys and full screen

Everything is typed into the canvas. Tab at the intro starts AI vs AI. F, Alt+Enter and a double click toggle full screen and M mutes; none of them draws anything.

## UI internals

Details of `src/ui/` that the README's "How to play" leaves out:

- The page replaced `GorillaCanvas.tsx` and the old web forms (both stay in git history).
- Screen sizes: text screens are SCREEN 0, 80x25. Under `qbasic` that is the EGA 8x14 font at 640x350. Under `qb64` it is the 8x16 font at 640x400. The game itself is SCREEN 9, 640x350, 8x14.
- Setup prompts feed the sim's own APIs: names go through `normalizeName` (`LEFT$` 10), points through `parseRounds`, and gravity into the match's `GameConfig` (HUD, shot physics and the AI use it). GAME OVER shows `finalScores`.
- Every round is seeded from the clock with `timerSeed`, like `RANDOMIZE (TIMER)`. Under `qb64` the TIMER form is a 1/18.2 s tick as a SINGLE. Under `qbasic` it is DOS time in hundredths.
- Typed velocities are `CINT`-rounded (half to even). `GetNum#` clears any value above 360 on Enter, in the original and the UI alike, so a velocity above 32767 cannot be typed.
- Typed text is ASCII 32..126. F is a normal letter while a name is typed. On the Intro, V/P and play-again screens it is the full-screen shortcut.
- `new Flow({ seed })` keeps a match reproducible for tests and tools. `new Flow({ target: 'qb64' })` selects the QB64 look, the same as `?target=qb64`.
- Sound: `new Flow({ sound })` receives every `PLAY` (Intro 1391, the GorillaIntro tunes 1289-1339, then the game tunes through `playTimes()`). `OriginalUi` passes the Web Audio player from `src/audio/`; M mutes. One `PlayState` runs through the whole program, so the Intro's `MB` and `T160` carry into the game as in QB64.
- Under `qbasic` the View Intro follows QBasic's PLAY queue. `ui-frames` writes board frames as `evidence/scene[-qbasic]-<match>-<frame>.attr` (names in `tools/oracle/FRAMES.md`) and fails if its frame names differ from `match-frames`.
- Reports: `docs/reports/ui-merge-prep.md` (kept differences from the original), `ui-test-fixes.md` (fixes after the independent test), `ui-oracle-test.md`, `ui-oracle-retest.md`.

## The oracle and DOS pipelines (`tools/`)

Developer tooling lives in three places, for historical reasons. They are kept apart because moving them would touch every `npm run` script, many docs and the oracle scripts that call them:

- `src/demo/`: the TypeScript command-line tools behind the `npm run` scripts (`snapshot`, `match-frames`, `ui-frames`, `ui-screens`, `readme-shots`, `timing`, `sound-wavs`), the oracle hash tools, and two drift-gate tests with their fixtures.
- `src/tools/`: the TypeScript compare tools (`compare`, `compare-match`) and the whole-game move-file generator (`gen-matches`), with their tests.
- `tools/` (repository root): the Node scripts (`.mjs`) that build and run the oracles and campaigns, plus two TypeScript probes (`tools/dos/port-probes.ts`, `tools/dos/text-compare.ts`).

`npm run typecheck` checks `src/` with `tsconfig.json`, and `tools/**/*.ts`, `vite.config.ts`, `e2e/**/*.ts` and `playwright.config.ts` with `tsconfig.tools.json`. The `.mjs` scripts under `tools/` are linted by ESLint but not type-checked.

The oracle pipelines do not run in CI. They need the original `GORILLA.BAS`, QB64, DOSBox-X and `QBASIC.EXE`, which are not in the repository (all gitignored, and so is `evidence/`, where every output goes).

| directory | what it does |
|---|---|
| `tools/oracle/` | `make-oracle.mjs` and `make-match-oracle.mjs` patch a copy of GORILLA.BAS (scripted input, fixed seed, intro and sound skipped, frame and event dump hooks, an `ON ERROR` handler and a kill timeout); `capture.mjs` and `capture-match.mjs` compile it with QB64 and run it; `matches/` holds the move files; `FRAMES.md` is the frame-name contract |
| `tools/dos/` | the same idea for real QBasic under DOSBox-X: `make-dos-oracle.mjs`, `run-dos-oracle.mjs`, `make-text-oracle.mjs` (text memory of the intro and prompts), probes in `probes/` (floats, RND, rounding, TIMER), and the executable raster rules (`raster-rules.mjs`, `qbasic-circle.mjs`, `qbasic-line.mjs`) with fixtures in `fixtures/`. DOSBox-X settings are recorded in `docs/dos/` |
| `tools/campaign/` | `run-campaign.mjs` plays random whole games through an oracle and the port, one at a time, resumable, with a memory check; `analyze*.mjs` and `coverage.mjs` classify differences; `run-campaign.test.ts` is its vitest test, which needs no emulator |
| `tools/font/` | generators for the font tables (the qbasic 8x14 table is generated from real QBasic's own output) |

The comparison loop, for one scripted match:

1. `capture-match.mjs` (QB64) or `run-dos-oracle.mjs` (real QBasic) runs the edited original on a move file and writes one `.attr` pixel dump per named frame plus an events JSON (banana positions, impact points).
2. `npm run match-frames -- <move-file> --target <t>` writes the port's frames with the same names, or `npm run ui-frames` does it through the page's own `Flow`.
3. `npm run compare-match -- <match> --target <t>` pairs the frames, prints a per-frame table and an events diff, and exits 1 on any difference, on a frame missing on one side, or on a frame that is one flat colour on both.

The oracle's edits to GORILLA.BAS are described in [`docs/how-it-was-built.md`](docs/how-it-was-built.md#the-oracles-are-edited-copies-of-the-original).

## Tests and gates

`npm run check` runs `tsc --noEmit`, ESLint and vitest. CI runs it on every PR and on `main` (Ubuntu, Node from `.nvmrc`). CI job `coverage` runs `npm run test:coverage` (vitest with `@vitest/coverage-v8`, `src/` only) and publishes the line, branch and function figures as the job summary (`tools/coverage-summary.mjs`) and the `coverage` artifact; there is no threshold. `npm run test:runner` (Pester, Windows only) tests the campaign runner and is not part of `check`.

Browser tests (issue #221) are an addition, not part of `check`. `npm run test:browser` runs Playwright Test (`e2e/*.pw.ts`; vitest never picks them up) against `vite preview` of `dist/` in Chromium, Firefox and WebKit (issue #225; three Playwright projects), inside `mcr.microsoft.com/playwright` pinned by digest. A fake clock fixes the round seed and steps the animation 16 ms at a time; `e2e/make-expected.ts` hashes the `ui-frames` frames as the page paints them, and the test hashes `getImageData` of the one canvas, so no screenshot is compared and the page has no test hook.

- `e2e/smoke.pw.ts`: on `?target=qbasic` and `?target=qb64`, typed names and one throw: the canvas changes and every flight picture is a `ui-frames` frame, in order, from the first frame to the last; F, Alt+Enter, double-click and M draw nothing.
- `e2e/audio.pw.ts`: the one `AudioContext` is suspended until the first key, the first key calls `resume()` and starts it, and View Intro makes square (qbasic) or triangle (qb64) tones. Two per-engine notes are in the file and in `docs/agents/testing.md`: Firefox with no sound device stays suspended, and the file records no trace because of WebKit.
- `e2e/games.pw.ts` (issue #224): on both targets, what a visitor reaches after the first throw. `game`: a two-point match to GAME OVER (four throws in two rounds), "Would you like to play again?" answered y (back to the setup), a one-point match, GAME OVER again, then answered n (back to the intro). `ai`: Tab at the intro, the AI vs AI match's first round up to its hit. The keys and clock instants are scripts in `e2e/games.ts`; `e2e/make-expected.ts` plays the same scripts through the page's own `Flow` headless (`e2e/game-twin.ts`: 16 ms steps, a dirty `Flow` painted after each step as `OriginalUi` paints it, `Date` fixed so `timerSeed` gives every round its seed) and stores every picture. Each throw must show the headless pictures in order from first to last and then the same next screen (the next prompt, the next round's board, or GAME OVER); each text screen (GAME OVER, play again, the setup after y, the intro after n) must start on the headless first picture and stay in its order. `e2e/game-twin.test.ts` (vitest, in `check`) ties the twin to the gates: every board picture of the first match is the `ui-frames --top` frame of the same name. The round-ending throws (angle 10, velocity 10) land on the thrower on both targets. Negative controls: `game-seed` (the clock is not moved, so round 2 gets round 1's seed), `gameover-first`, `again-y` and `again-n` (answered in upper case, which the original ignores), `ai-mid`.
- `e2e/oracle.pw.ts`: the same comparison against the oracle frames, only with `ORACLE_DIR` (local `evidence/`); never in CI. It runs every scripted match the page can reproduce: under qbasic `a_crater`, `b_sun`, `d_selfhit`, `e_offscreen`, `f_floor`, `h_p2_sun_lob`, `k_top_return` and `l_gravity5` (real-QBasic frames), under qb64 `t_timer_seed` (QB64 frames). The page seeds every round from the clock, so `Date` is fixed at an instant whose `timerSeed` is that round's seed before the round starts, and the test waits for the next round's `rN-open` frame. Frames the oracle capture did not dump (off-top holds, and the banana steps `f_floor`'s `-BanEvery 4` capture skipped) are taken from the page's own `Flow` (`ui-frames --top`) and counted in the report; a throw must reach the last frame the page holds for 20 ms or more, since shorter ones can share an animation frame with the next screen.
- Which matches cannot run, and why (`e2e/oracle-cases.ts`; a test checks that the runnable set is exactly the 9 above and writes the full list to `e2e-out/oracle-cannot-run.md`): a round seed that the target's TIMER never produces, so no clock instant gives it. Under qbasic: `c_hit_round2`, `j_selfhit_2rounds` and `m_gravity20` (seed 7), `g_negwind_3rounds` (5, 123, 2468), `n_vel01_decimal` and `o_names_rounds` (7, 99), `q_decimal_velocity` (7, 99, 5, 11, 12, 13), `i_extremes` (-77), `r_frac_seed` (43200.57), `s_big_seed` (4294967296.5), `t_timer_seed` (10629.06640625, a QB64 value), and `p_x87_corners` (seeds, and velocities above 360, which the page's prompt refuses). Under qb64: every match except `t_timer_seed` (integer seeds such as 2024 are not n/18.2 values). No multi-round match qualifies today, so the per-round clock step has only run for round 1.
- `e2e/check-dist-hooks.mjs` (one-canvas guard): after each build in the `browser` job, the Pages build and `npm run test:browser:local`, it fails if `dist/` contains a test-hook name (`NEG_CONTROL`, `VITE_NEG_CONTROL`, `ORACLE_DIR`, `PW_BASE`, the audio probe's `__ctx` and `__osc`, `neg-extra-first`).
- CI job `browser` (`ci.yml`) runs them on every PR. The Pages `build` job runs them on its own base-path `dist/` before `upload-pages-artifact` and compares the sha256 of every `dist/` file before and after the test, so a red smoke stops the deploy and the uploaded files are the tested files.
- `e2e/check-image-pin.mjs` fails both jobs when the image tag and `@playwright/test` in `package-lock.json` differ. `npm run test:browser:local` runs every mode, the negative controls (each check shown to fail on its own message) and the oracle mode in one local container.

Committed fixtures let a plain clone run the parity gates without any original:

- `src/render/oracle-frame-gate.test.ts`: opening frames at 0 differing pixels.
- `src/demo/midgame-oracle-gate.test.ts`: frame hashes and banana and flight-end impact bits of the 20 scripted matches (QB64). `src/demo/dos-gate.test.ts`: the real-QBasic frame hashes and crops, as a ratchet that fails only when a number gets worse.
- `src/sim/qbasic-banana.test.ts`, `src/sim/timer-seed-edges.test.ts`, `src/sim/timer-seed-qb64-edges.test.ts`: numeric fixtures from real QBasic and QB64.
- `src/ui/` tests: the page draws only what the original draws, plus Tab for AI vs AI.

[`docs/agents/parity-gates.md`](docs/agents/parity-gates.md) says a change that turns one of these red is wrong until proven otherwise: no fixture or hash is updated to make a gate pass, and `src/` is not changed to fix the oracle. The workflow `fixture-guard.yml` fails a PR that changes a gate fixture (`src/**/__fixtures__/**`, `tools/dos/fixtures/**`) or one of the gate tests above unless the PR has the label `fixture-change` (`tools/check-fixture-change.mjs`, tested by `tools/check-fixture-change.test.ts`). It is its own workflow so that adding the label re-runs only this check, and it is a required check in the `main` ruleset.

Determinism is checked by lint: `eslint.config.js` bans clock, randomness, DOM and host globals, `Math.random`, and imports of `src/ui`, `src/audio`, `src/demo`, `src/tools`, `node:*` and React in `src/sim` and `src/render` (test files exempt). The one exception is `Date` in `src/sim/game.ts`, for the `timerSeed` default `new Date()`. `tools/lint-determinism.test.ts` lints probe snippets so a weakened ban fails `check`. `AGENTS.md` ("What turns red when a rule is broken") lists every load-bearing rule with the check that enforces it, or "nothing".

## Publishing a demo (GitHub Pages)

`.github/workflows/pages.yml` builds the page with `--base=/qbasic-gorillas-port/` and deploys it to GitHub Pages. It runs when a release is published (`release: published`), or by hand (`workflow_dispatch`: open the Actions tab and run the "Pages" workflow on the chosen ref). Before the upload, the build job runs the browser smoke on that same `dist/` (see "Tests and gates"). The repository's Pages source is set to GitHub Actions. The demo is at [https://mikesherman.github.io/qbasic-gorillas-port/](https://mikesherman.github.io/qbasic-gorillas-port/), and the README links to it first.
