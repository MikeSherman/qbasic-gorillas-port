# How faithful is it? Measurements, status and known deviations

Moved out of the README on 2026-11-29 (issue #183). The summary is in the README TL;DR; the text below is the detail.

Measured against the original compiled with QB64 V2.1 (the "oracle"), not by eye:

- **Opening screen:** 0 differing pixels over the full 640x350 frame on 6 seeds
  (0, -5, 1, 31337, 123456, 2024), HUD on. See `docs/reports/first-compare.md`.
- **Mid-game:** 20 scripted matches (`a_crater` to `t_timer_seed`; `tools/oracle/matches/` also holds `offtop_probe` and the four `ofs*` off-screen cases, 25 move files in all), 8785 frames (the lines of the 20 drift-gate fixtures) (banana flight, explosions, craters,
  gorilla explosion, victory dance, sun shock, round 2 and 3), 0 differing pixels in
  every frame, and all 20 are in the drift gate (frame hashes plus banana and flight-end impact bits). Banana positions and impact points are bit-exact in every captured match (`g_negwind_3rounds`, `h_p2_sun_lob` and `i_extremes` joined the drift gate in PR #70, `k_top_return`, 437 frames with bananas leaving through the top and returning, in PR #72; gravity 5 and 20, velocity 0/1 and decimal angles in PR #74; names, rounds and the game-over event in PR #76).
  See `docs/reports/midgame-compare.md`.
- **Live game:** the canvas plays throws through the same verified `doShot` path
  (`src/sim/play-shot.ts`) that the mid-game comparison uses, so what you see in the
  browser is what was compared. Since issue #221 the built page is tested in Chromium, and since issue #225 also in Firefox and WebKit (Playwright, in CI and
  before each Pages upload) against the `ui-frames` pixels (since issue #224 also a two-round match to GAME OVER,
  play again y and n, and an AI vs AI round, against the page's own `Flow` run headless), and locally against the oracle frames of the
  9 scripted matches the browser can reproduce (8 under qbasic, `t_timer_seed` under qb64; see ARCHITECTURE.md,
  "Tests and gates"). Real-time rAF pacing is still not measured (the tests use a fake clock); an earlier
  one-off Chromium run (Docker) is in section 3 of docs/reports/ui-oracle-test.md.
  Mike Sherman played the hosted demo by hand under `?target=qbasic` and `?target=qb64` on
  2026-11-30 (a play-through, not a measurement).
- Committed regression gates: `src/render/oracle-frame-gate.test.ts` (opening frames,
  seeds 2024 and 7, with and without HUD) and `src/demo/midgame-oracle-gate.test.ts`
  (frame hashes of the mid-game matches, each fixture with a capture header).
- Whole-game campaigns (320 + 120 + 46 random games, identical to the oracle; campaign 1's 320 games ran at ban-every 2, so odd banana steps were not compared there; some games use stress values outside the original's input range (velocity > 360, seeds outside 0..86400), see `docs/campaigns/README.md`; one campaign-2 game was flagged by an oracle name-wrap artifact, fixed and re-run clean): run arguments and
  tables in `docs/campaigns/README.md`; the reports that back these numbers are copied to `docs/reports/`
  (`evidence/` itself is gitignored). `timerSeed(now, target)` is tested against 80 committed QB64 TIMER readings (qb64) and against real QBasic TIMER values across midnight and noon (qbasic: DOS time in hundredths, `src/sim/timer-seed-edges.test.ts`).
- **Unit-test coverage of `src/`** (`npm run test:coverage`, vitest with `@vitest/coverage-v8`, 2026-12-08, 47 files and 478 tests): lines 75.77% (2,090 of 2,758), branches 70.95% (1,246 of 1,756), functions 80.96% (336 of 415), statements 73.97% (2,425 of 3,278). Report only, no threshold; CI job `coverage` publishes the figures on every PR as the job summary and an artifact. The figures count only the vitest run: the browser tests and the oracle tooling are not included.

## Status, known deviations and what is not done

- **Sound is built and has been played by ear.** The game's 12 `PLAY` calls (no `SOUND`) play through Web Audio (`src/audio/`) at the times of the wait schedule; M mutes. Mike has listened to the WAVs and has played full games in a browser with sound on (2026-11-29): by ear on his machine, not a measured comparison.

  Each note now ends after its last whole cycle, as QB64 does, so the notes no longer click at the end (issue #127). Recordings of real QBasic under DOSBox-X confirm the octave and that N0 is a rest. The wave shape follows the render target (issue #129): `qbasic` (default) plays the PC speaker's square wave, as in real QBasic and a YouTube recording of the original; `qb64` keeps QB64's triangle.

  Timing and note lengths are the same in both. See `docs/reports/sound-parity.md` and `docs/reports/sound-waveform-compare.md`.
- **Text-mode UI** (intro screen, SparklePause, name and points prompts, game-over
  screen) is the live game (PR #69, see the README "How to play"). Its text screens equal real QBasic's
  text memory at 0 px on 55 frames (`docs/reports/ui-text-qbasic-capture.md`). An independent test of the
  page's board frames (19 of the 20 scripted matches, both targets) found every frame at 0 px, with only a
  1 to 4 ULP banana y remainder in the qbasic events: `docs/reports/ui-oracle-test.md` and the retest after
  fixes `docs/reports/ui-oracle-retest.md`. A Chromium run in Docker (full-screen keys, nothing extra drawn) is in the same report; that report did not cover audible sound (Mike later played full games with sound on, by ear, not measured).
  See `docs/reports/feature-gap-audit.md` for the full gap list (a snapshot from 2026-11-26; most items are closed, see `BUILD_LOG.md`).
- **Real QBasic is a second target (`qbasic`), matched on the scripted matches.** The port has a render target setting (`qbasic` default since issue #125, `qb64`; see "Render target" in [oracle-and-targets.md](oracle-and-targets.md)). Real QBasic 1.1 under DOSBox-X differs from QB64 in the HUD font, sloped LINE, CIRCLE (aspect, arcs) and so the gorilla sprite and sun; the `qbasic` target reproduces QBasic's font, LINE and CIRCLE (PAINT is the same flood fill) and equals every DOS frame (10,019 frames of the 20 scripted matches) at 0 px.

  That is the 20 scripted matches, not the 486-game QB64 campaigns (a DOS capture takes 6 to 130 s per match). `qbasic` is the default; QB64 stays selectable with `--target qb64` (CLI), `target: 'qb64'` (GameConfig, `LiveOptions`) or `DEFAULT_TARGET` in `src/sim/target.ts`.
- The original calls `RANDOMIZE (TIMER)` every round, so its round seeds cannot be
  reproduced. The port derives them (`nextRoundSeed`); the oracle matches use explicit
  per-round seeds. Other gaps are listed in `docs/reports/feature-gap-audit.md` (one of its findings, the scoring rule, was disproved by the oracle in PR #65; the port was right).
- CGA mode is out of scope; the target is EGA `SCREEN 9`, 640x350.
- **Deliberate deviation: throws that stay above the screen** (issue #149, PR #150; section "Throws that stay above the screen" in [oracle-and-targets.md](oracle-and-targets.md)). The original has no top exit: the banana keeps flying unseen until it hits, leaves a side or reaches the bottom. The port fast-forwards after 2000 steps above the top, reports at most 65536 waits (about an hour, `OFFTOP_WAIT_STEPS_CAP`) and ends a flight still above the screen after 250 million steps (`OFFTOP_MAX_STEPS`) as if it had left a side.

  QB64 finishes the 72 million steps of gravity 0.0001 in about 20 s; real QBasic would raise Overflow (error 6) in `(t# * 10) MOD 4` after 2147483647 steps (shown by a MOD probe, not by a full game).
