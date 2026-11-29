# qbasic-gorillas-port

[![CI](https://github.com/MikeSherman/qbasic-gorillas-port/actions/workflows/ci.yml/badge.svg)](https://github.com/MikeSherman/qbasic-gorillas-port/actions/workflows/ci.yml)

[Contributing](CONTRIBUTING.md) | [For AI agents](AGENTS.md) | [Changelog](CHANGELOG.md) | [Build log](BUILD_LOG.md) | [Resume guide](RESUME.md) | [Security](SECURITY.md) | [Reports index](docs/reports/README.md)

## TL;DR

- **What:** QBasic Gorillas (GORILLA.BAS, 1991) rebuilt in TypeScript for the browser. It looks, plays and sounds like the original.
- **How close:** checked against two real originals, QB64 and QBasic 1.1 under DOSBox-X. 20 scripted matches and 645 random full games, every frame at 0 differing pixels.
- **Play it:** `npm ci` then `npm run dev`. Type the angle and velocity; Tab at the intro starts AI vs AI.
- **How it was built:** AI coding agents wrote the code and tests under Mike Sherman's direction. Every change went through an issue, a pull request and a signed squash merge.

A TypeScript/React port of IBM QBasic **GORILLAS** (GORILLA.BAS, 1991) that is checked pixel by pixel against the original binaries.

![The GorillaIntro screen, "STARRING: Alice AND Bob", with the two gorillas](docs/images/02-starring.png)

*Rendered headlessly by the port's own code under the `qbasic` target, with the names typed through the real prompts.*

**Why this is hard.** The original has no specification. The port has to match its floating-point maths and its random numbers bit for bit, because the collision test reads the pixels that were drawn, so a one-bit difference changes who wins. The two original runtimes also disagree with each other: QB64 and real QBasic 1.1 draw lines and circles differently and use different fonts, TIMER and sound. So the port is checked against both binaries, and it has a render target for each (`qbasic`, the default, and `qb64`).

**What this demonstrates.**
- Differential verification against an oracle: a source-level translation of the original, checked by running instrumented copies of the original in QB64 and real QBasic, capturing every frame, and committing hashes and fixtures so the test suite fails on any drift.
- Deterministic simulation: a pure, headless `src/sim` with a QBasic-compatible RNG and x87 long-double arithmetic.
- Test design: 20 scripted matches, whole-game campaigns of random matches (159 against real QBasic, 486 against QB64), and event checks on banana positions as hex bits, because pixel equality can hide float drift.
- An AI-agent workflow with a paper trail: every change has an issue, a branch, a pull request and a signed squash merge, and the build log and resume guide let a cold session continue.

**Who did what.** Mike Sherman directed the work, set the rules, made the decisions and reviewed the results. AI coding agents (Kiro Crew, working under a conductor session) wrote the code and the tests. The agents also read the original GORILLA.BAS source while doing it; see the credits section at the end.

**What is and is not verified.**

| claim | reproduce it from a clone with `npm run check` | needs local material (GORILLA.BAS, QB64, DOSBox-X, QBASIC.EXE) |
|---|---|---|
| Opening frames, 0 differing pixels | yes, against committed fixtures (seeds 2024 and 7) | re-capturing the oracle frames; the other seeds |
| 20 scripted matches, frame hashes and banana and impact bits | yes, the hashes are committed (QB64 and real QBasic) | re-capturing the 8,785 QB64 and 10,019 DOS frames |
| Real-QBasic banana arithmetic, TIMER seeds, RNG | yes, against committed numeric fixtures | re-running the probes |
| UI text screens and page frames | the `src/ui` tests only | the 0 px comparison with real QBasic's text memory (55 frames) |
| Whole-game campaigns (159 and 486 games) | no, only the summary tables in `docs/campaigns/` | all of it |
| Sound heard on the page, page pacing in a browser | no | Mike played full games in a browser with sound on and says it sounds fine; by ear on his machine, not measured |

Details and the known deviations are under "How faithful is it?" below.

## How to play

There is no hosted demo yet. You need Node 22 or newer and npm.

```bash
npm ci
npm run dev        # http://127.0.0.1:5173
```

One canvas and nothing else: no forms, hints or overlays. Everything is typed into the canvas as in the original: the intro, names, points and gravity, angle and velocity (type the angle, press Enter, type the velocity, press Enter), GAME OVER and "Would you like to play again?".

| Differs from the original | Why |
|---|---|
| **Tab** at the intro starts AI vs AI | the one visible addition |
| **F**, **Alt+Enter** or a double-click toggles full screen; **M** mutes | both draw nothing |
| **n** at "play again" returns to the intro | the original ends the program, which a web page can't |
| Sound starts on the first key press | browsers block sound until then |

**Which original.** `?target=qbasic` (default) copies real QBasic 1.1: EGA 8x14 text, QBasic's line and circle drawing, square-wave sound. `?target=qb64` copies QB64: 8x16 text, its own drawing, triangle-wave sound. The target is fixed for the match and has no on-screen control.

**For developers.** The whole program flow is headless in `src/ui/flow.ts`, and the React page only draws it. `npm run ui-screens` saves a PNG of each screen. `npm run ui-frames -- <move-file>` plays a scripted match through the page's own flow for `compare-match`; 19 of the 20 matches work, because `p_x87_corners` throws faster than the prompt accepts. Test reports: [ui-oracle-test](docs/reports/ui-oracle-test.md), [ui-oracle-retest](docs/reports/ui-oracle-retest.md). The internals are listed under "UI internals" in "Project layout".

| | |
|---|---|
| ![Intro screen](docs/images/01-intro.png) | ![Opening scene, Alice's turn](docs/images/03-opening-scene.png) |
| ![A banana in flight](docs/images/04-banana-flight.png) | ![The banana reaches Bob](docs/images/05-banana-at-target.png) |
| ![Bob is hit, Alice dances, the building has a crater](docs/images/06-hit-and-dance.png) | |

All six images come from `npm run readme-shots` (headless, `qbasic` target, seed 2024, Alice and Bob typed through the real prompts). No GIF: nothing installed here writes one and a new dependency was not worth it.

> **Attribution and licence:** a faithful TypeScript translation of QBasic's
> GORILLA.BAS (IBM/Microsoft, 1991), checked pixel by pixel against QB64 and real
> QBasic. The original `.BAS` source is **not** in this repository and must never be
> committed (`*.BAS`, `*.bas` and `qb64/` are gitignored, as is `evidence/`). Some
> code was ported from QB64's source. See [NOTICE](NOTICE) and "Credits and licence"
> at the end of this file.

## How faithful is it?

Measured against the original compiled with QB64 V2.1 (the "oracle"), not by eye:

- **Opening screen:** 0 differing pixels over the full 640x350 frame on 6 seeds
  (0, -5, 1, 31337, 123456, 2024), HUD on. See `docs/reports/first-compare.md`.
- **Mid-game:** 20 scripted matches (`a_crater` to `t_timer_seed`; `tools/oracle/matches/` also holds `offtop_probe` and the four `ofs*` off-screen cases, 25 move files in all), 8785 frames (the lines of the 20 drift-gate fixtures) (banana flight, explosions, craters,
  gorilla explosion, victory dance, sun shock, round 2 and 3), 0 differing pixels in
  every frame, and all 20 are in the drift gate (frame hashes plus banana and flight-end impact bits). Banana positions and impact points are bit-exact in every captured match (`g_negwind_3rounds`, `h_p2_sun_lob` and `i_extremes` joined the drift gate in PR #70, `k_top_return`, 437 frames with bananas leaving through the top and returning, in PR #72; gravity 5 and 20, velocity 0/1 and decimal angles in PR #74; names, rounds and the game-over event in PR #76).
  See `docs/reports/midgame-compare.md`.
- **Live game:** the canvas plays throws through the same verified `doShot` path
  (`src/sim/play-shot.ts`) that the mid-game comparison uses, so what you see in the
  browser is what was compared. The page itself (rAF pacing, keys) has not been
  checked by a person; an automated Chromium run (Docker) is in section 3 of docs/reports/ui-oracle-test.md.
- Committed regression gates: `src/render/oracle-frame-gate.test.ts` (opening frames,
  seeds 2024 and 7, with and without HUD) and `src/demo/midgame-oracle-gate.test.ts`
  (frame hashes of the mid-game matches, each fixture with a capture header).
- Whole-game campaigns (320 + 120 + 46 random games, identical to the oracle; campaign 1's 320 games ran at ban-every 2, so odd banana steps were not compared there; some games use stress values outside the original's input range (velocity > 360, seeds outside 0..86400), see `docs/campaigns/README.md`; one campaign-2 game was flagged by an oracle name-wrap artifact, fixed and re-run clean): run arguments and
  tables in `docs/campaigns/README.md`; the reports that back these numbers are copied to `docs/reports/`
  (`evidence/` itself is gitignored). `timerSeed(now, target)` is tested against 80 committed QB64 TIMER readings (qb64) and against real QBasic TIMER values across midnight and noon (qbasic: DOS time in hundredths, `src/sim/timer-seed-edges.test.ts`).

### Status, known deviations and what is not done

- **Sound is built and has been played by ear.** The game's 12 `PLAY` calls (no `SOUND`) play through Web Audio (`src/audio/`) at the times of the wait schedule; M mutes. Mike has listened to the WAVs and has played full games in a browser with sound on (2026-11-29): by ear on his machine, not a measured comparison. Each note now ends after its last whole cycle, as QB64 does, so the notes no longer click at the end (issue #127). Recordings of real QBasic under DOSBox-X confirm the octave and that N0 is a rest. The wave shape follows the render target (issue #129): `qbasic` (default) plays the PC speaker's square wave, as in real QBasic and a YouTube recording of the original; `qb64` keeps QB64's triangle. Timing and note lengths are the same in both. See `docs/reports/sound-parity.md` and `docs/reports/sound-waveform-compare.md`.
- **Text-mode UI** (intro screen, SparklePause, name and points prompts, game-over
  screen) is the live game (PR #69, see "How to play" above). Its text screens equal real QBasic's
  text memory at 0 px on 55 frames (`docs/reports/ui-text-qbasic-capture.md`). An independent test of the
  page's board frames (19 of the 20 scripted matches, both targets) found every frame at 0 px, with only a
  1 to 4 ULP banana y remainder in the qbasic events: `docs/reports/ui-oracle-test.md` and the retest after
  fixes `docs/reports/ui-oracle-retest.md`. A Chromium run in Docker (full-screen keys, nothing extra drawn) is in the same report; that report did not cover audible sound (Mike later played full games with sound on, by ear, not measured).
  See `docs/reports/feature-gap-audit.md` for the full gap list (a snapshot from 2026-11-26; most items are closed, see `BUILD_LOG.md`).
- **Real QBasic is a second target (`qbasic`), matched on the scripted matches.** The port has a render target setting (`qbasic` default since issue #125, `qb64`; see "Render target" below). Real QBasic 1.1 under DOSBox-X differs from QB64 in the HUD font, sloped LINE, CIRCLE (aspect, arcs) and so the gorilla sprite and sun; the `qbasic` target reproduces QBasic's font, LINE and CIRCLE (PAINT is the same flood fill) and equals every DOS frame (10,019 frames of the 20 scripted matches) at 0 px. That is the 20 scripted matches, not the 486-game QB64 campaigns (a DOS capture takes 6 to 130 s per match). `qbasic` is the default; QB64 stays selectable with `--target qb64` (CLI), `target: 'qb64'` (GameConfig, `LiveOptions`) or `DEFAULT_TARGET` in `src/sim/target.ts`.
- The original calls `RANDOMIZE (TIMER)` every round, so its round seeds cannot be
  reproduced. The port derives them (`nextRoundSeed`); the oracle matches use explicit
  per-round seeds. Other gaps are listed in `docs/reports/feature-gap-audit.md` (one of its findings, the scoring rule, was disproved by the oracle in PR #65; the port was right).
- CGA mode is out of scope; the target is EGA `SCREEN 9`, 640x350.
- **Deliberate deviation: throws that stay above the screen** (issue #149, PR #150; section "Throws that stay above the screen" below). The original has no top exit: the banana keeps flying unseen until it hits, leaves a side or reaches the bottom. The port fast-forwards after 2000 steps above the top, reports at most 65536 waits (about an hour, `OFFTOP_WAIT_STEPS_CAP`) and ends a flight still above the screen after 250 million steps (`OFFTOP_MAX_STEPS`) as if it had left a side. QB64 finishes the 72 million steps of gravity 0.0001 in about 20 s; real QBasic would raise Overflow (error 6) in `(t# * 10) MOD 4` after 2147483647 steps (shown by a MOD probe, not by a full game).

## Quick start

Needs Node 22 or newer and npm. No other tools are needed to run the tests or work on `src/`. To run the game, see "How to play".

```bash
npm ci
npm run check      # typecheck + lint + vitest (the green gate; it prints the file and test counts)
```

On Windows PowerShell, use `npm.cmd` instead of `npm` when passing flags after `--`
(`npm.ps1` drops the `--`).

### npm scripts

| script | what it does | needs oracle files |
|---|---|---|
| `npm run dev` | Vite dev server on 127.0.0.1 (the original-style canvas game) | no |
| `npm run build` | `tsc -b` then `vite build` into `dist/` | no |
| `npm run preview` | serve the production build | no |
| `npm test` | `vitest run` | no |
| `npm run test:watch` | vitest in watch mode | no |
| `npm run lint` | ESLint | no |
| `npm run typecheck` | `tsc --noEmit` | no |
| `npm run check` | typecheck + lint + test | no |
| `npm run test:runner` | Pester tests of `tools/campaign/run-campaign.ps1` (Windows PowerShell 5.1, built-in Pester 3.4; stub capture and npm, no QB64/DOSBox-X; about 20 s, so not part of `check`) | no (Windows PowerShell 5.1 only) |
| `npm run demo [-- seed angle velocity]` | headless ASCII picture of one throw (default seed 2024, 45 deg, v55) | no |
| `npm run timing [-- <move-file>]` | wall time per throw of a scripted match under the original's Rest/PLAY pacing (headless) | no |
| `npm run sound-wavs` | renders the original's tunes to `evidence/compare/audio/*.wav` (`<tune>-qbasic.wav` square wave and `<tune>-qb64.wav` QB64 triangle) so they can be listened to | no |
| `npm run ui-screens` | writes a PNG per text screen of the original-style UI (headless) | no |
| `npm run readme-shots [-- out dir]` | writes the README screenshots to `docs/images/` (headless, qbasic target, names Alice and Bob typed through the real prompts) | no |
| `npm run match` | full-match replay printed as text | no |
| `npm run ai-match` | two AIs play a match, printed as text | no |
| `npm run snapshot [-- seed] [--target qb64\|qbasic]` | headless PNG and `.attr` of the opening scene into `evidence/` (default seed 2024); qbasic writes `scene-qbasic-<seed>.*` | no |
| `npm run match-frames -- <move-file> [--ban-every k] [--out dir] [--target qb64\|qbasic] [--strict] [--top]` | plays a move file (see `tools/oracle/FRAMES.md`; labels stress values the original cannot produce, `--strict` rejects them) and writes every named frame (`--top` adds the `top-<S>` frames while the banana is above the screen) as `evidence/scene-<match>-<frame>.attr` plus events JSON | no |
| `npm run ui-frames -- <move-file> [--target qb64\|qbasic] [--ban-every k] [--top] [--out dir]` | same frame files as `match-frames`, but the pixels come from the page's `Flow` driven with typed keys (`src/ui`); refuses a match with velocity above 360; fails if its frame names differ from `match-frames` | no |
| `npm run compare -- <seed> [--nohud] [--target qb64\|qbasic]` | pixel diff of one oracle opening frame against the port's, with per-region counts | yes (`evidence/oracle` or `evidence/dos/frames`) |
| `npm run compare-match -- <match> [--target qb64\|qbasic] [--oracle-dir dir]` | pairs the oracle and port frames of a match, prints a per-frame table and an events diff; exit 1 on any difference | yes (`evidence/oracle` or `evidence/dos/frames`) |
| `npm run gen-matches -- --seed S --count N --out dir` | writes random whole-game move files for the campaign (see below) | no |

`npx tsx src/demo/live-frames.ts [seed] [out dir]` renders PNGs of the live canvas
path headlessly (no npm script).

## Throws that stay above the screen

PlotShot has no top exit: above the top (y <= 0) the banana is not drawn but keeps flying until it lands or leaves a side, and the original waits one 55 ms tick per step. With a tiny gravity that is weeks. The live display (and `match-frames` without `--top`) bounds it with three constants in `src/sim/play-shot.ts`; the result of every flight that ends within them is the original's:

- `OFFTOP_FASTFORWARD_AFTER` (2000 steps): after that many steps above the screen the loop skips the exact math while a cheap bound proves the step is still above the top (`t#` is still accumulated step by step) and stops reporting the identical `top-<S>` frames.
- `OFFTOP_WAIT_STEPS_CAP` (65536 steps, about an hour): at most this many waits are reported for one such flight.
- `OFFTOP_MAX_STEPS` (250 million, about 5 months at the original pace): a flight still above the screen then ends like a shot that left a side (no impact, next turn). Deliberate deviation; real QBasic raises Overflow in `(t# * 10) MOD 4` once such a flight comes back after 2147483647 steps.

`match-frames --top` stays exact and unbounded. Report: `docs/reports/offscreen-never-returns.md`.

## Render target (qb64 | qbasic)

The port reproduces one of two originals, chosen by a setting: `qbasic` (real QBasic 1.1, the default since issue #125) or `qb64` (QB64 V2.1). Every QB64 gate pins `qb64` explicitly (the QB64 hash and frame gates, the sprite/sun/HUD parity tests, the campaign runner and generator, `sidebyside.ps1`), so none of them changes meaning with the default. CLI defaults follow the target: `snapshot`, `match-frames`, `compare` and `compare-match` without `--target` use `qbasic`, and `compare`/`compare-match` then compare against the real-QBasic frames in `evidence/dos/frames`; add `--target qb64` for the QB64 oracle. It is `GameConfig.target` (`src/sim/target.ts`) and a plain parameter through the renderer, the shot layer (`doShot`, `LiveOptions.target`) and `aimingPlayer`; there is no global. It changes gameplay as well as pixels, because collision reads drawn pixels and the AI searches through the raster, so it belongs in any replay or campaign key. The per-target rules live in `src/render/target.ts`. `qbasic` differs from `qb64` in these rules: the HUD font (`src/render/font8x14-qbasic.ts`, generated by `tools/font/gen-font-qbasic.mjs` from the QBasic font probe image `tools/dos/fixtures/qbasic-raster/IMG7.BIN.gz`; no third-party font dump), the sloped LINE (`lineQBasic` in `src/render/sun.ts`), and CIRCLE with aspect and arcs (`src/render/qbasic-circle.ts`, the rule of `tools/dos/qbasic-circle.mjs`, checked against the committed raster fixtures at 0 px). The gorilla sprite mask is built from the circle arcs, so it follows the circle rule; the sun body PAINT is the same 4-connected flood fill in both targets.

Timing differs too: under `qbasic`, background (MB) PLAY blocks once real QBasic's music queue is full (`PlayQueue` in `src/sim/timing.ts`; 1 sounding note + 17 queued, a rest takes no entry, a note with its own length such as `B9` takes 2). The GorillaIntro tunes then wait 1.9 to 3.2 s each, as measured in QBasic, instead of 0 s. In-game tunes are too short to fill the queue, so match pacing and the victory dance are the same on both targets. The sound itself is the same; only the program waits. `qb64` timing is unchanged.

CLI: `--target qbasic|qb64` on `snapshot`, `match-frames`, `compare` and `compare-match` (default qbasic). qb64 file names are the historic ones; qbasic ones carry the target (`scene-qbasic-<match>-<frame>.attr`, `match-qbasic-<match>.json`). `npm run compare-match -- <match>` pairs the real-QBasic frames in `evidence/dos/frames` by default (`--oracle-dir` overrides). The campaign runner takes `-Target qb64` (default, QB64 oracle) or `-Target qbasic` (real QBasic in DOSBox-X) and passes the same value to `--target`.

Committed DOS fixtures: `src/demo/__fixtures__/dos-<match>.hashes` (frame and sha256 prefix, made by `npx tsx src/demo/oracle-hashes.ts --dos <match>...` from `evidence/dos/frames`; the header names QBasic, DOSBox-X 2026.10.01 and the pinned conf) and small crops `src/render/__fixtures__/dos-crop-*.rle` (`src/demo/dos-crops.ts`). `src/demo/dos-gate.test.ts` records the residual per frame kind and per crop as a ratchet (now all 0): it fails only when something gets worse (`npx tsx src/demo/dos-ratchet.ts` rewrites `dos-ratchet.json`). The DOS capture of f_floor uses BanEvery 1 (its qb64 capture uses 4); the DOS fixture header records its own value. Repeat captures of two matches were byte-identical, so the hashes are repeatable.

## Comparing against the QB64 oracle

Everything generated goes under `evidence/` (gitignored). You must bring your own
`GORILLA.BAS` and QB64; see `tools/oracle/README.md` for details.

- Put the original at `evidence\oracle\GORILLA.BAS` (or set `GORILLA_BAS`).
- QB64 V2.1 at `qb64\qb64.exe` (or set `QB64_EXE`).

Opening frame, one seed (Windows PowerShell 5.1, from the repo root):

```
powershell -File tools\oracle\capture.ps1 -Seed 2024    # QB64 side: writes evidence\oracle\oracle-2024.*
npm run snapshot -- 2024 --target qb64                   # port side: evidence\scene-2024.attr
npm run compare -- 2024 --target qb64                    # report + evidence\compare\diff-2024.png
```

Mid-game match (move files are in `tools\oracle\matches\`):

```
powershell -File tools\oracle\capture-match.ps1 -Match a_crater   # QB64 side
npm run match-frames -- tools/oracle/matches/a_crater.txt --target qb64   # port side
npm run compare-match -- a_crater --target qb64                           # per-frame table, events diff
```

Use the same `--ban-every k` on both sides (`capture-match.ps1 -BanEvery k`). Run
`match-frames` before `compare-match`, or every frame shows `missing-port`.

### Whole-game campaign (random full matches, oracle vs port)

```
powershell -File tools\campaign\run-campaign.ps1 -Seed 1 -Count 60 [-BanEvery 2] [-MinFreeMB 1024] [-RetryErrors]
```

`npm run gen-matches -- --seed S --count N --out dir` writes N whole-game move files
(2 to 4 rounds, seeds positive, negative, 0 and large, throws chosen by trial through
`doShot` to cover misses, building hits, sun shots, off-screen, self-hits and gorilla
hits). The runner plays each one at a time through `capture-match.ps1 -MoveFile`,
`match-frames` and `compare-match`, appends a row to `evidence\campaign\<seed>\summary.jsonl`
and writes `summary.md`. Re-running skips finished matches (resumable); it waits while
free memory is under `-MinFreeMB`; frame files are deleted after the compare unless the
match diverged. `node tools/campaign/analyze.mjs evidence/campaign/<seed>...` classifies
event mismatches (ULP size, wind, player, round). Two runners with different `-Seed`
values can run side by side when memory allows. Needs the same QB64 and `GORILLA.BAS` as above.
A match that fails is recorded in `summary.jsonl` with a status other than `ok`: `oracle-error` (capture exit
code not 0, note carries the oracle's error text), `port-error` (`match-frames`), `compare-error` (`compare-match`
exit code not 0 or 1, no compare json, or 0 frames) or `diverged`. Each path was forced once on 2026-11-27
(`docs/reports/runner-smoke.md`). `-RetryErrors` re-runs the `*-error` rows.

**`-Target qbasic`** (issue #133): the original is real QBasic 1.1 under DOSBox-X (`tools\dos\run-dos-oracle.ps1 -MoveFile`; needs `evidence\dos\QBASIC.EXE` and `evidence\oracle\GORILLA.BAS`, one emulator at a time, about 40 s per game) and the port runs with `--target qbasic`. Output goes to `evidence\campaign\qbasic-<seed>\`; frames land in `evidence\dos\frames`; the failure rules are the same (no events file or no frames = `oracle-error`). `node tools/campaign/analyze-events.mjs evidence/campaign/qbasic-<seed>...` sizes the event differences. The first campaign (159 games) is in `docs/reports/qbasic-whole-game-campaign.md`; run settings and per-game tables are in `docs/campaigns/qbasic/`. `-Target qb64` is unchanged.

Campaign 2 (`-Edge`, i.e. `gen-matches --edge`): gravity, names, 1 to 8 rounds, velocity 0/1/>200,
angles 0/90/180/270/360 and decimals; `node tools/campaign/coverage.mjs <moves dir>...` tallies
what a set of games covered. Two runners at once need two checkouts (worktrees): the oracle exe
`evidence\oracle\gorilla_match.exe` is shared inside one checkout. Result: `evidence/compare/whole-game-campaign-2.md`.

Campaign 3 (`-Edge -Frac`, i.e. `gen-matches --edge --frac`; `--frac` has its own random stream, so campaign 1 and 2 files stay byte for byte): fractional, above-2^32 and TIMER-form round seeds and decimal velocities. Leftovers: move files take fractional and large `round seed` values and decimal velocities (QB64 rounds a velocity to the INTEGER half to even, `cint`); `timerSeed()` returns a QB64 TIMER value (1/18.2 s tick stored as a SINGLE); the oracle's `ZmPad`$ no longer wraps frame names at step 1000 (`ban-1000`); the live `LiveMatch.throwShot` and the canvas velocity box accept decimals. `timerSeed()` seeds every round of the live game (`src/ui/flow.ts`).

## Project layout

- `src/sim/`: pure, deterministic simulation (no DOM). QBasic RNG with the QB64
  constants (`rng.ts`), skyline and gorilla placement (`cityscape.ts`), pixel-buffer
  collision (`collision.ts`), turn engine (`game.ts`), `doShot` and the frame hooks
  (`play-shot.ts`), x87 long-double arithmetic (`long-double.ts`), AI players
  (`player.ts`), the `GetNum#` keystroke reducer (`get-num.ts`, used by the UI's number entry).
- `src/render/`: EGA palette, scene rasteriser, gorilla sprite, sun, banana,
  explosion, 8x14 HUD font, the live match driver (`live-match.ts`), the React canvas
  which replays each throw on the original's Rest/PLAY wait schedule
  (`src/sim/timing.ts`, PLAY grammar in `src/sim/play-music.ts`, report `docs/reports/timing-parity.md`).
- `src/ui/` and `src/audio/`: the original-style canvas page (`flow.ts` is the whole program flow, headless; `OriginalUi.tsx` draws it; it replaced `GorillaCanvas.tsx`) and the Web Audio player for PLAY.
- `src/demo/`: command-line tools (`cli`, `match`, `ai-match`, `snapshot`, `match-frames`, `live-frames`,
  `ui-frames`, `ui-screens`, `timing-report`, `sound-wavs`, `oracle-hashes`, `dos-crops`, `dos-ratchet`).
- `src/tools/`: `compare` and `compare-match` (oracle vs port).
- `src/tools/gen-matches.ts`: random whole-game move-file generator for the campaign.
- `tools/oracle/`: PowerShell and node scripts that build and run the QB64 oracle,
  the frame-name contract `FRAMES.md`, and the match move files. `tools/dos/`: real QBasic under DOSBox-X (probes, frame and text oracles, raster rules; set `DOSBOX_X`, `QBASIC_EXE`). `tools/campaign/`: whole-game campaign runner and analysers. `tools/font/`: font table generators. The `.bas` sources under `tools/` are the project's own probe and harness programs and are force-added despite the `*.bas` ignore rule; only `GORILLA.BAS` and copies of it are forbidden.
- `docs/`: `docs/reports/` (committed copies of the reports a resumer needs), `docs/campaigns/`, `docs/dos/` (DOSBox-X record). `.github/`: CI, issue and PR templates. `LICENSE`: MIT.
- `evidence/` (gitignored): oracle captures, port snapshots, and `evidence/compare/*.md`
  reports of each comparison.
- `BUILD_LOG.md`: dated record of what was built, with issue and PR links.
  `RESUME.md`: rules and how a cold session picks the work up.

### UI internals

Details of `src/ui/` that the "How to play" section leaves out (a later change moves them into ARCHITECTURE.md):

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

## Conventions

- Test-driven; `main` stays green (`npm run check`).
- Feature branch, then a pull request linked to an issue, then squash-merge. Never push
  to `main` directly.
- Before a PR is merged its author reviews and updates `README.md`, `BUILD_LOG.md`
  and `RESUME.md` in that PR.
- Portable: Node and npm only; the oracle scripts are Windows PowerShell.

## DOS comparison (real QBasic under DOSBox-X)

DOSBox-X 2026.10.01 is installed outside the repo. The install's settings, the render-affecting ones and a pinned comparison profile are recorded in docs/dos/dosbox-x-settings.md (with docs/dos/dosbox-x.mike.conf and docs/dos/dosbox-x.pinned.conf). Real QBasic (QBASIC.EXE, supplied by the owner, gitignored, never committed) now runs under DOSBox-X: the probe programs in `tools/dos/probes/` (floats, RND, rounding, TIMER and more) run in QBasic and QB64 and a TypeScript twin for the port, a runner (`powershell -File tools\dos\run-probes.ps1`) and a comparer. Findings (evidence/compare/qbasic-dos-probes.md, gitignored): RND is bit-identical in QBasic, QB64 and the port; real QBasic treats the literal `.1` in `t# = t# + .1` as SINGLE (the port under qb64 and QB64 use the double 0.1, no probe coordinate changed pixel; the qbasic target uses SINGLE, see below); INTEGER assignment overflow raises error 6 in QBasic but wraps in QB64. See `tools/dos/README.md`. A DOS frame oracle now exists (`tools/dos/make-dos-oracle.ps1`, `run-dos-oracle.ps1`): all 20 scripted matches (10,017 frames at that time) were run on real QBasic and compared with QB64 and the port (`evidence/compare/qbasic-dos-frames.md`, gitignored). First result (2026-11-27, before the qbasic target): the port equalled QB64 on every frame, but real QBasic differed from both on every frame (HUD text, sun rays, gorilla sprite arcs, and every CIRCLE-drawn explosion); banana positions landed on the same pixels. That gap is what the `qbasic` target ("Render target" above) closed. The causes are pinned down in `evidence/compare/qbasic-raster-causes.md`: QBasic uses the IBM 8x14 ROM font (QB64 a cropped 8x16), a LINE rule and a CIRCLE rule that `tools/dos/raster-rules.mjs` and `circle-rules.mjs` reproduce exactly (arc end points exact since the arc-rule PR; PAINT is a plain flood fill; models and fixtures in `tools/dos/qbasic-*.mjs` and `tools/dos/fixtures/qbasic-raster/`), and none of it depends on the DOSBox-X machine or FPU setting.


**qbasic banana arithmetic.** Under the qbasic target the banana path uses SINGLE `.1` and `9.8` and 64-bit intermediates like real QBasic; 5,384 of 5,426 stored real-QBasic banana positions match bit for bit (the rest are 1 ULP in y). `node tools/campaign/banana-hex.mjs` counts them; pinned by `src/sim/qbasic-banana.test.ts`.

## Credits and licence

The game, its design and its source are Microsoft's: **GORILLA.BAS** shipped with QBasic (IBM/Microsoft, 1991). It is **not in this repository** and must not be committed; the oracle and DOS tooling expect you to supply it (and `QBASIC.EXE`) locally, and both are gitignored. This project is a faithful translation of GORILLA.BAS into TypeScript, not an independent rewrite. The author agents read the original source: the banana DATA, the gorilla sprite routine and the game flow were translated (as new TypeScript, not by copying the file), and its line numbers are cited in comments. The translation is verified differentially, not as a black box: instrumented copies of GORILLA.BAS (the harness scripts in `tools/oracle` and `tools/dos` patch a copy of the source to read scripted moves, fix the seed, skip the intro and sound, and dump every frame and banana position) run in QB64 and in real QBasic 1.1 under DOSBox-X, and the port's frames and positions are compared with theirs pixel by pixel. The harness edits only add input, seeding and read-only dump hooks; they were reviewed by reading, and not checked by running the unmodified original side by side (see the Provenance section of `BUILD_LOG.md`, 2026-11-29).

### Credits

Full detail and licence texts are in [NOTICE](NOTICE).

- **Microsoft / IBM**: GORILLA.BAS (QBasic, 1991): game design, DATA and sprite routine. Translated, never committed. Not covered by this repo's licence.
- **QB64** (Galleon and the QB64 Team, MIT licence): the CIRCLE rasteriser, PUT behaviour and RNG constants were ported from QB64 V2.1 `libqb.cpp`; the 8x16 font table (and the 8x14 table derived from it) comes from QB64's built-in charset. Notice text is reproduced in NOTICE.
- **DOSBox-X**: used as a local tool to run real QBasic. Not distributed or modified here.
- **Galleon's `SaveImage` SUB** (QB64 wiki, https://qb64.com/wiki/SAVEIMAGE.html): kept in `tools/oracle/saveimage-sub.bas`. No licence is stated on that page.
- **Kiro Crew** (AI coding agents) wrote the code under Mike Sherman's direction; see [BUILD_LOG.md](BUILD_LOG.md).

### Licence

The port's own code is released under the MIT licence: see [LICENSE](LICENSE) (Copyright (c) 2026 Mike Sherman), matching the `license` field in `package.json`. **That licence covers only the port's own code.** **GORILLA.BAS is Microsoft's, is not in this repository and is not covered by this licence.** The QB64-derived parts remain under QB64's MIT licence (see NOTICE), and the MIT licence does not extend to DOSBox-X or QBasic, which remain under their own terms. See [CONTRIBUTING.md](CONTRIBUTING.md) before sending changes.
