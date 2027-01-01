# Build Log — qbasic-gorillas-port

Chronological record of the agent-built port, for analysis later. Most entries were written while AI coding agents worked largely without supervision, so later entries correct earlier ones.
Entries are dated snapshots: later entries override earlier ones, and files they name (for example `loop.ts`, `GorillaCanvas.tsx`, the web forms) may no longer exist. Paths under `evidence/` (including `evidence/compare/*.md` and `evidence/reference/`) are gitignored and exist only on the author's machine (local only); a fresh clone does not have them. The reports a resumer needs are copied to `docs/reports/`.
Correction (2026-11-29, issue #183): this line used to describe the project as a prototype and research base for a later rewrite. That described the first plan and is out of date. The project is now a finished faithful port with a documented verification method; see `README.md` and `docs/how-it-was-built.md`.

- Repo: https://github.com/MikeSherman/qbasic-gorillas-port
- Local: a clone of the repo (any path)
- Branch model: feature branch → PR (linked to a tracking issue) → merge to `main`
- Commits: **signed** locally with Mike's GPG key; GitHub signs squash merges. Main was re-signed once on 2026-11-29 (Mike's one-off history rewrite; old-to-new hashes in `docs/reports/resign-sha-map.tsv`). No other force-push or rewrite.
- Convention: TDD, `main` stays green (typecheck + vitest).

## Quick start (test it now, no browser needed)

```bash
cd qbasic-gorillas-port   # your clone
npm ci
npm test            # unit tests (the count is printed; 488 on 2026-12-09); see README.md for all scripts
npm run snapshot -- 2024    # headless opening scene of seed 2024 as a PNG in evidence/
npm run check       # typecheck + lint + test (the green gate)
```

The snapshot draws the seeded skyline headless. Same seed always draws the same picture;
that determinism is the whole point. The original-style canvas page is `npm run dev`; it was S3 and was rebuilt in PR #69.
(Updated 2026-12-09, issue #239: this block used to run `npm run demo`, an ASCII one-shot demo that PR B deleted in issue #184.)

---

## Settled decisions (S0)

| Decision | Choice |
| --- | --- |
| Target mode | EGA `SCREEN 9`, 640×350, 64-colour 6-bit RGB palette |
| Fidelity tier | Tier 1 (port-internal determinism) + QB64 as visual oracle |
| Speed model | Fixed `Δt = 0.1` pure sim + named display cadence constant |
| Aspect ratio | Square buffer for v1.0 (optional 4:3 display stretch later) |
| Licensing | Faithful translation of GORILLA.BAS (credits in `NOTICE`); original `.BAS` never committed |

**QB64 oracle scope (clarified):** QB64 is **review-only** for this run — a runnable
original for human comparison. An **agent-controlled, seed-locked QB64 oracle** (edit the
original to a fixed seed for deterministic side-by-side pixel diffing) is a
**future-version item, explicitly out of scope now**. See `gorilla-research-findings` artifact.
**Correction 2026-11-26:** this was superseded. The seed-locked oracle was built and the port is now compared
against it pixel by pixel (see "Oracle parity" below). QB64 stays the oracle; real QBasic under DOSBox is untested. (Superseded 2026-11-27: real QBasic under DOSBox-X is a second oracle and the default target; see "Real QBasic probes" onward.)

---

## Timeline

### 2026-10-30 — S1 scaffold
- Vite + React + TS + Vitest, strict tsconfig, flat ESLint.
- Deterministic sim core foundation committed on `main`:
  - `src/sim/qb-math.ts` — `cint` (banker's rounding), `idiv` (truncating).
  - `src/sim/rng.ts` — QuickBASIC LCG `(214013*seed + 2531011) mod 2^24`, `FnRan`.
  - `src/sim/trajectory.ts` — verbatim `PlotShot` physics, fixed `dt=0.1`.
- Root commit `02db9f8`. 24 tests green.

### 2026-10-30 — S2.1 skyline + gorilla generator
- `src/sim/cityscape.ts` — pure seed-deterministic `MakeCityScape` port: buildings,
  lit-window grid, two gorillas. RNG draw order matches the original (slope →
  per-building width/height/windows) so **same seed → same scene**.
- Issue: https://github.com/MikeSherman/qbasic-gorillas-port/issues/1
- PR: https://github.com/MikeSherman/qbasic-gorillas-port/pull/2 (merged `d421970`)
- 33 tests green overall (9 new). Typecheck clean.

---

### 2026-10-30 — S2.2 pixel-buffer collision
- `src/sim/collision.ts` — `AttrBuffer`/`DenseAttrBuffer` + `classifyPoint` reproducing
  the `POINT` colour-read model (0 sky/miss, 1 gorilla-hit, 3 sun passthrough above
  SunHt else impact, else building impact). Out-of-bounds = sky; integer-truncated reads.
- Issue: https://github.com/MikeSherman/qbasic-gorillas-port/issues/5
- PR: https://github.com/MikeSherman/qbasic-gorillas-port/pull/6 (merged `c8242d0`)
- 44 tests green overall (11 new).

### 2026-10-30 — S2.3 game state + reducer (step(move) turn API)
- `src/sim/game.ts` — pure deterministic turn engine tying rng→cityscape, trajectory,
  collision behind `step(state, move, buffer) → {state, outcome, path}`. P1 throws first,
  P2 angle mirror (180−angle), accumulating scores over N rounds, self-hit scores the
  opponent, velocity<2 self-hit, angle>360 invalid. `Player = (view)=>Move` seam for the
  future agent-vs-agent extension; whole match replays from (seed, moves[]).
- Issue/PR: see below.
- 59 tests green overall (15 new).

---

## Environment / provenance (recorded 2026-10-30 per request)

- **Kiro CLI harness:** `kiro-cli-chat 2.31.1`.
- **Kiro Crew version:** no readable version/VERSION file under the Kiro Crew data home; the
  `kirocrew` CLI is not on PATH in this shell, so an exact Crew release number could not
  be read here. (Known from prior research this session: current line is **0.9.x** — the
  0.9.0 "Crewmate Profiles, Dynamic Dashboards, Remote Crews" changelog was fetched
  2026-10-29. Treat 0.9.x as the working assumption, not a file-read fact.)
- **Model under "Auto":** `agent_model_state.json` shows `kirocrew` = `{model_managed: true}`
  — i.e. Auto is **server-managed**; the concrete model chosen per turn is **not exposed**
  in a readable local file, so it cannot be pinned from here (consistent with the known
  limitation that Auto hides the routed model). Sibling agents in that file use
  `claude-sonnet-4.6` (`kirocrew-heartbeat`, `kirocrew-lite`) — but that is **their** pin,
  not proof of what served this session's turns. The earlier read-only orchestration
  sub-agent reported **3.02 credits** for its run; per-turn model identity remains
  unavailable under Auto.
- **From 2026-12-31:** commits name the model in an `Assisted-by: Kiro:<model-id>` trailer (`Kiro:auto` when Auto was on). The id is the model that was picked, not proof of what ran. Older commits have no trailer.

## Next

- (Outdated, written 2026-10-30.) S4 and the comparison harness are done, see "Oracle parity". Next: sound, then the text-mode UI (merged later as PR #69, see "Merge of the original-style UI").

### 2026-10-30 — S3 React canvas renderer

- `src/render/ega-palette.ts` — EGA 64-colour 6-bit RGB decode + GORILLA.BAS
  `SetScreen` remap. Issue #13 / PR #14 (merged `8fd9c21`).
- `src/render/scene.ts` — scene rasterizer stamping cityscape/gorillas/sun into an
  `AttrBuffer` (collision-consistent: gorilla silhouette = OBJECTCOLOR) + `attrBufferToRGBA`.
  Same PR #14. Also fixed ESLint to ignore the gitignored `qb64/` oracle.
- `src/render/loop.ts` — fixed-timestep accumulator with `STEP_HZ` named cadence constant
  (replaces the original `Rest/SPEEDCONST` hardware pacing). Caught + fixed a float-drift
  step-count bug. Issue #15 / PR #16 (merged `34ac2d6`).
- `src/render/GorillaCanvas.tsx` + `src/App.tsx` + `src/main.tsx` + `index.html` +
  `vite.config.ts` — React canvas renders the EGA scene as ImageData and animates a throw
  along the sim path. `npm run dev` serves it (127.0.0.1); `npm run build` bundles clean.
  Same PR #16.
- **86 tests green**, `npm run check` + `npm run build` both clean.

## QB64 oracle (review-only, host)

- QB64 Phoenix Compiler **V2.1** at `./qb64` (gitignored, never committed). Headless compile
  confirmed: `qb64.exe -x -c <file.bas> -o <out.exe>` (first run warms the C++ backend;
  `.bas` needs a trailing newline + `SYSTEM` terminator; programs open a graphics window so
  observe via screenshot, not stdout).

## Reference ground truth (added 2026-10-30 — should have anchored S3 from the start)

Three real QBasic-Gorillas screenshots saved under `evidence/reference/` (gitignored):
`ref1-closeup-gorilla-sun.png`, `ref2-full-game-hud.png`, `ref3-lowres-scene.png`. These are
the authoritative visual target. Key facts they establish (cross-checked vs GORILLA.BAS):

- **Gorilla is TAN/peach** (`PALETTE OBJECTCOLOR, 46` -> rgb(255,170,85)), with raised bent
  arms as the standing pose. (Fixed a palette bit-order bug that had rendered it magenta —
  EGA 6-bit order is R G B r g b with primary bits 2/1/0, secondary 5/4/3.)
- **Sky is mid-blue** (`PALETTE 0,1` -> rgb(0,0,170)), not near-black.
- **Buildings** come in three hues: teal/cyan, grey, dark-red. Windows are **bright yellow
  (lit)** or dark-grey (unlit).
- **Sun** is a smiling face (two eyes + smile) with radiating line rays, ~12px radius.
- **HUD**: player names top-left/top-right, `Angle:`/`Velocity:` under the active player,
  `n>Score<n` centre-bottom.
- Buildings show **explosion craters** (dark divots) where prior shots landed.

### Fidelity gaps still open vs the references (all closed by 2026-10-30, see "Fidelity + gameplay complete")
1. Building palette: match teal/grey/red hues + **yellow lit windows** (currently dark-red windows).
2. Gorilla default pose = arms raised (sprite supports it; wire it as the standing pose).
3. Sun face (eyes + smile) + rays.
4. HUD (names, angle/velocity, score).
5. Explosion craters (destructible building tops).

### Palette fix
- `src/render/ega-palette.ts` EGA 6-bit decode corrected to `R G B r g b` order; master 46
  now tan (gorilla), master 1 mid-blue (sky). 14 palette tests updated to the verified values.


## QB64 live oracle — working procedure (review-only, gitignored under evidence/oracle/)

Confirmed end-to-end 2026-10-30. Produces a clean seed-locked render of the REAL GORILLA.BAS.

1. `make-oracle.ps1` edits a COPY of the source into `GORILLA_oracle.BAS`:
   - `RANDOMIZE (TIMER)` becomes `RANDOMIZE 2024` (fixed seed)
   - skip `Intro`/`GetInputs`/`GorillaIntro` (hardcode names + NumGames=3)
   - inject `SaveImage 0` + `SYSTEM` right after `DoSun SUNHAPPY`
   - convert the single-line `DEF FnRan` to a proper `FUNCTION` (QB64 rejects single-line DEF FN)
   - append Galleon's `SaveImage` SUB (QB64 has no native save-image; source in
     `qb64/internal/help/SAVEIMAGE.md`)
2. Compile: `qb64.exe -x -c GORILLA_oracle.BAS -o gorilla_oracle.exe` (first compile warms
   the C++ backend ~1-2 min; later compiles fast).
3. Run the exe in its dir; it writes `oracle-scene.bmp` (640x350) then exits.
4. Convert BMP to PNG with System.Drawing for viewing.

### Findings
- **Corrected 2026-11-26: the two findings below were wrong about their cause.** The raw palette and missing
  gorillas came from the harness skipping `GorillaIntro` (it holds the only `SetScreen` call and builds the gorilla
  sprites) and `Intro` (sets `MaxCol=80`). The skyline mismatch came from the port's LCG constants, not from
  Tier 1 vs Tier 2 as a design limit. Both are fixed; see "Oracle parity". Original text kept for the record:
- The saved BMP shows the RAW/default EGA palette (brown/magenta/grey/cyan), NOT the
  `SetScreen`-remapped palette the reference screenshots show: `SaveImage` reads the palette
  colour, which does not reflect the game's `PALETTE` remap. So the BMP is authoritative for
  LAYOUT/geometry, while the user's reference screenshots remain the COLOUR oracle.
- Tier-1 vs Tier-2 confirmed empirically: the port's seed-2024 skyline (12 buildings, slope 6)
  does NOT byte-match QB64's seed-2024 skyline, because QBasic's RANDOMIZE-to-RND seed mixing
  differs from the port's LCG. The port is Tier-1 (internally deterministic) by design;
  Tier-2 byte-identical would require replicating QB64's exact RNG seeding (deferred).


## Fidelity + gameplay complete (2026-10-30) — paused at the SOUND boundary for review

All visual/gameplay fidelity done *by eye against reference screenshots*; SOUND is the only remaining piece (deferred per user).
(2026-11-26 note: "done" here meant visually close. Pixel parity was only proven later, see "Oracle parity".)

- Palette bit-order fix (gorilla tan, blue sky) — PR #27
- Per-building colour grey/red/teal + bright-yellow lit windows — PR #30
- Sun with rays + smiling face (DoSun port) — PR #32
- Both-arms-raised standing gorilla pose — PR #34
- HUD overlay (names, Angle/Velocity, n>Score<m) — PR #36
- Explosion frames + destructible crater carve (DoExplosion port) — PR #38
- Live animated match in canvas (banana flight, explosion on hit, Watch AI vs AI) — PR #40

Scene now closely matches the reference screenshots (evidence/reference/). Runnable:
`npm run dev` (play / Watch AI vs AI), `npm run snapshot -- <seed>`, `npm run demo`,
`npm run match`, `npm run ai-match`, `npm test`, `npm run check`.
(Note 2026-12-09: `npm run demo`, `match` and `ai-match` were deleted in issue #184; this list is history.)

### Remaining (deferred): SOUND (2026-11-27 note: built and merged, see "Original sound")
- `PLAY "MBO0L32EFGEFDC"` (explosion) + victory tune via a Web Audio PLAY-macro parser.
- This is the only unported subsystem; everything else (physics, RNG, skyline, collision,
  render, HUD, explosion/crater, AI, match loop) is implemented and tested.

### G8: GetNum# reducer (2026-11-26)
- `src/sim/get-num.ts`: pure port of GORILLA.BAS `GetNum#` (lines 1097-1175); 15 new tests, 214 total. Issue [#63](https://github.com/MikeSherman/qbasic-gorillas-port/issues/63), PR [#64](https://github.com/MikeSherman/qbasic-gorillas-port/pull/64). Not wired into the UI yet; no oracle text-mode hook exists, so verified by source reading only.
- G2 score rule (issue [#62](https://github.com/MikeSherman/qbasic-gorillas-port/issues/62), PR [#65](https://github.com/MikeSherman/qbasic-gorillas-port/pull/65)): the audit's "thrower always scores, even on a self-hit" is WRONG. The oracle match `j_selfhit_2rounds` (P1 self-hit, round 2) prints `0>Score<1` at `r2-open`: DoShot's `PlayerNum = 3 - PlayerNum` (source 667) changes the caller's Tosser (QBasic by-reference), so UpdateScores sees the opponent. Port kept; match added to the mid-game drift gate (296 frames, 0 px).

---

## Oracle parity (2026-11-26): PR #43 to #61

Goal: prove the port equals the original, pixel by pixel, using GORILLA.BAS compiled with QB64 V2.1. Reports for each step are in `evidence/compare/` (gitignored, local).

- Pixel-diff tool: [issue #42](https://github.com/MikeSherman/qbasic-gorillas-port/issues/42), [PR #43](https://github.com/MikeSherman/qbasic-gorillas-port/pull/43). First measurement, seed 2024: 90501 differing pixels (40.40%); seed 7: 40.32%.
- Gorilla sprite: [issue #44](https://github.com/MikeSherman/qbasic-gorillas-port/issues/44), [PR #45](https://github.com/MikeSherman/qbasic-gorillas-port/pull/45). `DrawGorilla` plus QB64's `CIRCLE` rasteriser ported; arms-down mask 0 differing pixels.
- Level parity: [issue #46](https://github.com/MikeSherman/qbasic-gorillas-port/issues/46), [PR #47](https://github.com/MikeSherman/qbasic-gorillas-port/pull/47). QB64 RNG constants, `MakeCityScape`, `PlaceGorillas` and wind arrow; 11 seeds deep-equal; 40.4% -> 0.68% differing.
- Standing pose: [PR #48](https://github.com/MikeSherman/qbasic-gorillas-port/pull/48). Gorillas are stamped in the original's `GorD` (arms down) pose explicitly.
- Sun: [issue #49](https://github.com/MikeSherman/qbasic-gorillas-port/issues/49), [PR #50](https://github.com/MikeSherman/qbasic-gorillas-port/pull/50). `DoSun` ported, shared circle code in `src/render/qb-circle.ts`; sun region 118 -> 0 px (seeds 2024, 7, 42).
- HUD glyphs: [issue #51](https://github.com/MikeSherman/qbasic-gorillas-port/issues/51), PR #52 (merge 5ac84c3). Original 8x14 font; 1530 px (0.68%) -> 0 px on whole frame.
- Compare hardening: [issue #53](https://github.com/MikeSherman/qbasic-gorillas-port/issues/53), [PR #54](https://github.com/MikeSherman/qbasic-gorillas-port/pull/54). Seed 0 no longer becomes 2024, gorilla boxes use x as left edge, per-region provenance, committed RLE oracle fixtures and `oracle-frame-gate.test.ts`.
- Oracle error handler: [PR #55](https://github.com/MikeSherman/qbasic-gorillas-port/pull/55). `ON ERROR` re-armed inside `PlayGame`. Independent check of 6 seeds (0, -5, 1, 31337, 123456, 2024): 0 px, 0 bytes differ.
- `compare-match` batch mode: [PR #56](https://github.com/MikeSherman/qbasic-gorillas-port/pull/56). Pairs frames by name, per-frame table, events diff.
- `playShot` layer and `match-frames` CLI: [PR #57](https://github.com/MikeSherman/qbasic-gorillas-port/pull/57). PlotShot, banana PUT, explosions, dance.
- Scripted-match oracle: [PR #58](https://github.com/MikeSherman/qbasic-gorillas-port/pull/58). `make-match-oracle.ps1` / `capture-match.ps1`, named frame hooks (`tools/oracle/FRAMES.md`).
- Mid-game fixes: [PR #59](https://github.com/MikeSherman/qbasic-gorillas-port/pull/59). Banana path bit-exact (x87 long double), frame selection, events fields; 2533 frames in 6 matches at 0 px, then an independent run of 9 matches / 4960 frames at 0 px.
- Live canvas through `doShot`: [issue #60](https://github.com/MikeSherman/qbasic-gorillas-port/issues/60), [PR #61](https://github.com/MikeSherman/qbasic-gorillas-port/pull/61). Browser plays what was compared; integer AI moves; 199 tests.

### Oracle findings

- **GorillaIntro / SetScreen:** the first oracle skipped `GorillaIntro`, which holds the only `SetScreen` call (palette remap) and builds the gorilla sprites. It also skipped `Intro`, which sets `MaxCol = 80`. Restoring those inits (dropping only the key wait) fixed the palette and sprites. Do not recolour output to hide a missing init.
- **ON ERROR re-arm:** `SetScreen` runs `ON ERROR GOTO 0`, disarming the harness handler, so it is re-armed at the `RANDOMIZE` line in `PlayGame` ([PR #55](https://github.com/MikeSherman/qbasic-gorillas-port/pull/55)). A runtime error then logs err and line to a file and exits nonzero with no dialog.
- **QB64 RNG:** `RND` is `seed = (seed * 16598013 + 12820163) mod 2^24` (`libqb.cpp`). `RANDOMIZE n` sets bits 8..23 from the high word of the double and keeps the low byte of the previous state. The port's old LCG (214013, 2531011) was a different generator.
- **Gravity:** the oracle sets `gravity# = 9.8` itself, because `GetInputs` (which sets it) is skipped.
- **Round-2 RNG carry:** `RANDOMIZE (TIMER)` runs once per round and the low byte carries over, so round 2 of seed 7 is not the same scene as round 1 of seed 7 (match `c_hit_round2`). Oracle matches use explicit per-round seeds.
- **Building floor:** the original draws buildings to `BottomLine = 335`, not 350.
- **Banana arithmetic:** QB64 compiles `t# ^ 2` to an x87 long double; matching it removed 1 ULP errors.
- **Fixed (G9):** the `g_negwind_3rounds` 1 ULP was cos(55 deg): QB64 uses the x87 libm, V8's Math.cos is 1 ULP off. See the G9 entry below.

### Lesson: reference screenshots vs the oracle

The reference screenshots were the colour truth while the port was built by eye, and the project was declared "fidelity complete" on 2026-10-30 on that basis. The oracle then showed 40.4% of pixels differing. A visual match to screenshots does not show parity; only a diff against the running original does. The oracle (`.attr` POINT dumps) is authoritative for layout and colour; the screenshots are a sanity check.

### Correction to the 2026-10-30 entries

"Fidelity + gameplay complete" and the Tier-1/Tier-2 finding above were true only as far as the checks of that day went. Pixel parity of the opening screen (6 seeds) and of 9 mid-game matches was reached on 2026-11-26.

- G9 1-ULP banana x (issue [#68](https://github.com/MikeSherman/qbasic-gorillas-port/issues/68), PR [#70](https://github.com/MikeSherman/qbasic-gorillas-port/pull/70)): `initXVel = COS(angle) * v` with the angle 125 deg (P2 mirror) / 55 deg differs by 1 ULP between V8's `Math.cos` and QB64's x87 libm. New `cosSin` in `src/sim/long-double.ts` (300-bit Taylor, rounded to 64 then 53 bits) is used by `plotShot`. `g_negwind_3rounds` (643 frames) is now bit-exact (0 event mismatches, was 61); `g_negwind_3rounds`, `h_p2_sun_lob`, `i_extremes` joined the drift gate. All 9 captured matches stay identical.
- G7 top exit and return (issue [#71](https://github.com/MikeSherman/qbasic-gorillas-port/issues/71), PR [#72](https://github.com/MikeSherman/qbasic-gorillas-port/pull/72)): new oracle match `k_top_return` (seed 2024; throws 1 and 3 leave through y <= 0 and come back, the ban steps jump 31->84 and 30->85; throw 3 hits P2). 437 frames, 0 px, events bit-exact, no port change needed; added to the drift gate.
- G1+G4 gravity, velocity 0/1, decimal angles (issue [#73](https://github.com/MikeSherman/qbasic-gorillas-port/issues/73), PR [#74](https://github.com/MikeSherman/qbasic-gorillas-port/pull/74)): move-file line `gravity <n>` in `match-frames` and `make-match-oracle.ps1`. Oracle matches `l_gravity5` (663 frames), `m_gravity20` (383), `n_vel01_decimal` (480): 0 px and bit-exact events, no port physics change needed; all three joined the drift gate.
- G3+G5+G6 names, rounds, game over, startRound (issue [#75](https://github.com/MikeSherman/qbasic-gorillas-port/issues/75), PR [#76](https://github.com/MikeSherman/qbasic-gorillas-port/pull/76)): `GameConfig` has `player1Name`/`player2Name` (`normalizeName`: LEFT$ 10, default) and `rounds` (`parseRounds` ports the GetInputs loop); `startRound` (RANDOMIZE + level + RNG carry + J carry) is used by `createGame`, `finishThrow` (a hit now opens the next round for the opponent of the thrower), `runMatch` and `LiveMatch.openRound` (minimal change, same behaviour). `GameConfig.roundSeed` is the injectable seed source, `timerSeed()` a TIMER-like one; `nextRoundSeed` stays as the reproducible default. Oracle: move-file lines `name1`/`name2`/`rounds`, new frame `r<R>-gameover` with a `final` event (scores, names); all 15 matches re-captured, 0 px and events identical, `o_names_rounds` added to the gate. Not wired into the UI (GorillaCanvas/App belong to the UI branch).
- hud P2 prompt column (issue [#77](https://github.com/MikeSherman/qbasic-gorillas-port/issues/77), PR [#78](https://github.com/MikeSherman/qbasic-gorillas-port/pull/78)): the Player 2 `Angle:`/`Velocity:` prompt is at column 66 (`LocateCol = 66`, DoShot 603), not 67. `P2_PROMPT_COL` in `hud.ts`, test pins 66. No oracle frame shows the prompt (the hook is after the input erase), so this rests on the source only.

### Whole-game campaign (2026-11-27): [issue #79](https://github.com/MikeSherman/qbasic-gorillas-port/issues/79)
- `src/tools/gen-matches.ts` (`npm run gen-matches`) writes random whole games (2 to 4 rounds, seeds positive, negative, 0, large; throws picked by trial through `doShot` for hits, self-hits, sun shots, off-screen and building misses). `tools/campaign/run-campaign.ps1` runs each game through the QB64 oracle, `match-frames` and `compare-match`, resumable, with a summary table; `analyze.mjs` classifies event mismatches.
- Campaign on the code before the G9 fix (base e36b4a2): 320 games, 194357 frames. 203 identical, 117 with event mismatches (banana x/y or impact off by 1 to ~1000 ULP), and 1 game (cg2_019) with pixel differences (6 explosion frames, 2 px each). It showed the ULP drift was not limited to negative wind or round 2.
- Same 320 games after the G9 x87 cos/sin fix (origin/main fcf42d2): 320 of 320 identical, 0 differing pixels, 0 event mismatches (about 194000 frames).
- One oracle run hung once with no output (cg1_045, 15 min timeout) and passed on retry; not reproducible by hand. Runner records it as `oracle-error` and `-RetryErrors` reruns it.

### Docs and gates fix (2026-11-27): from the independent overnight review
- Drift gate now covers all 15 matches (added `a_crater`, `d_selfhit`, `e_offscreen`, `f_floor`; the last with banEvery 4 as captured) and hashes the flight-end impact x/y bits as well as the banana's; all fixtures regenerated from fresh oracle captures (existing frame hashes unchanged, only impact columns added). `tools/oracle/verify.ps1` exits 1 when the 2024 repeat differs or seed 7 does not. README, RESUME and `tools/oracle/README.md` state refreshed (15 matches, 6356 frames, 238 tests, PR #69 is a draft on origin). `npm run check`: 28 files, 238 tests.

### Whole-game campaign 2 (2026-11-27): [issue #83](https://github.com/MikeSherman/qbasic-gorillas-port/issues/83)
- `gen-matches --edge` / `run-campaign.ps1 -Edge` add gravity (0.5..100), custom names, 1 to 8 rounds, velocity 0/1/>200, angles 0/90/180/270/360 and .25/.333/.75 decimals; `tools/campaign/coverage.mjs` tallies coverage; new hand-written match `p_x87_corners` (841 frames, 0 px, events identical). 120 edge games (ban-every 1, 3, 5), about 111800 frames in all: 119 identical; 1 flagged game is an oracle frame-name artifact (steps >= 1000 wrap to 3 digits in `ZmPad$`), not a port difference. Report: `evidence/compare/whole-game-campaign-2.md` (local).

### Campaign 3 leftovers 1 (2026-11-27): fractional seeds, decimal velocity, frame-name wrap, gate
- QB64 `sub_randomize` mixes the high word of the seed double, which `QBasicRng.randomize` already did, so fractional and above-2^32 seeds only needed the move-file parser widened. 14 oracle captures, 13 identical and the 14th (1.797E+308) rejected by the parser as unsupported notation (43200.57, 0.5, 3000000000, 4294967296.5, -43200.57, 99999999999 ...) and 10 TIMER-form seeds: r1-open identical for the 13 and the 10. Decimal velocity: `Velocity = GetNum#` is a double to INTEGER assignment, QB64 uses x87 `fistp` (round half even), now `toIntegerVelocity` (`qb-math.ts`) in the parser and `LiveMatch.throwShot`; `q_decimal_velocity` (1277 frames) is identical, and a `Math.round` variant diverges at r1-t2-ban-001. `timerSeed()` now follows `func_timer`: `fround(cint(sec*18.2)/18.2)` (40 real QB64 TIMER readings reproduced). `ZmPad`$ pads to max(width, len): `cg13_002` pairs fully (6102 frames, 0 px). Gate: `p_x87_corners`, `q_decimal_velocity`, `r_frac_seed`, `s_big_seed`, `t_timer_seed` added.

### Campaign 3 leftovers 2 (2026-11-27): `gen-matches --frac`
- `--frac` (own RNG stream, 36 campaign-1/2 files regenerated byte for byte) writes fractional, above-2^32 and TIMER-form round seeds and decimal velocities; `run-campaign.ps1 -Frac`. 46 games (campaign seeds 31-34, ban-every 1 on 34, 3 on 12), 46,646 frames, all identical to QB64 with identical events: 555 throws, 161 decimal velocities, 111 fractional round seeds, 17 above 2^32. No divergence. Report: `evidence/compare/campaign-3-leftovers.md` (local).

### Review-3 fixes 1 (2026-11-27): compare and campaign gates (M1, M2, L5, L8)
- From `evidence/compare/round-review-3.md` (local). `compare-match` now fails (exit 1) on a match with zero frames, and reports a frame name that occurs twice in an events file as a `(duplicate)` mismatch instead of keeping the last one. `run-campaign.ps1` deletes the stale `match-<name>.json` and the scene/oracle files of a match before capturing it, treats a `compare-match` exit code other than 0 or 1 as `compare-error`, and records a compare json with 0 frames as `compare-error`. The drift gate rejects a `.hashes` fixture with no data lines (`parseHashes`). Red tests: zero frames (`compare-match.test.ts`), duplicate frame (same file), empty fixture (`midgame-oracle-gate.test.ts`). README match, frame and test counts corrected (20 matches, 8785 fixture frames, 250 tests). `npm run check`: 28 files, 250 tests.

### Review-3 fixes 2 (2026-11-27): evidence behind the numbers (M3, L4)
- M3: 40 real QB64 TIMER readings (`tools/oracle/timer-readings.bas`, which keeps a reading only when TIMER(.001) before and after agree on the 1/18.2 s tick) are committed as `src/sim/__fixtures__/qb64-timer.txt`; `src/sim/timer-seed.test.ts` checks `timerSeed()` bit for bit against them (the old test restated the formula). All 20 `.hashes` fixtures were regenerated from fresh QB64 captures of the 20 matches: identical hashes, and each file now has a header line with capture time, QB64 version and ban-every (`oracle-hashes.ts <match>:<ban-every>`). The campaign 2 and 3 `summary.jsonl` files no longer exist (their worktrees were removed); `docs/campaigns/README.md` has the exact run arguments per seed, and the campaign 1 per-seed tables are committed in `docs/campaigns/`. L4: `tools/campaign/coverage.mjs` now tallies fractional seeds, seeds above 2^32 and decimal velocities. `npm run check`: 29 files, 291 tests.

### Review-3 fixes 3 (2026-11-27): docs accuracy (M4, M5, M6)
- BUILD_LOG: the 2026-11-27 entries are back in PR order, and the fractional-seed entry now says 13 identical captures plus 1 (`1.797E+308`) rejected by the parser as unsupported notation (the PR #86 text said 14 identical). README counts were fixed in the gates PR (20 matches, 29 files and 291 tests now). RESUME has no pinned sha, says PR #69 is an unmerged draft that may need a rebase, lists campaigns 1 to 3, and a merged-PR trail. The reports a resumer needs are committed in `docs/reports/` (whole-game-campaign, whole-game-campaign-2, campaign-3-leftovers, feature-gap-audit, first-compare, midgame-compare, overnight-review, round-review-3). `timer-readings.bas` is force-added because `*.bas` is gitignored. Docs only, `npm run check`: 29 files, 291 tests.

### Runner smoke (2026-11-27, PR #94): `run-campaign.ps1` run end to end
- First real run of the hardened runner (review-3 PR #91): 10 `--frac` games, ban-every 1, seed 901: all `ok`, 6,619 frames at 0 px, `summary.jsonl` and `summary.md` written. Each failure path was forced once and recorded as not ok: oracle runtime error (patched oracle copy raising `ERROR 5`) gives `oracle-error`; a `compare-match` exit 7 gives `compare-error`; a stale `match-<name>.json` with the compare step writing nothing gives `compare-error: no compare json`; a compare json with 0 frames gives `compare-error`; an oracle capture with no frames is recorded as `diverged` (missing-oracle). One defect fixed: under `$ErrorActionPreference = 'Stop'` the first stderr line of the capture child became the note (it read `node:fs:562`), so the runner now reads stderr as text, judges by exit code and puts the last three output lines in the note. New test `src/tools/campaign-coverage.test.ts` runs `tools/campaign/coverage.mjs` on a temp moves dir (fractional seeds, seeds above 2^32, decimal velocities, angle and velocity classes; confirmed red by changing `2 ** 32`). Report: `docs/reports/runner-smoke.md`. `npm run check`: 30 files, 292 tests.

### Review-3 low findings (L1, L2, L3, L6, L7)
- L1: move files may still hold velocity > 360 and round seeds < 0 or >= 86400 (the oracle bypasses GetNum#), but they are now labelled as stress: `parseMoveFile` returns `stress`, `match-frames` prints it, `--strict` rejects it, `coverage.mjs` tallies `STRESS` lines, docs say so. Fixtures and the drift gate are unchanged. L2: the "runtime error 6" wording is dropped (unverified, unreachable behind GetNum#'s 360); the `toIntegerVelocity` throw stays as a guard. L3: the live canvas velocity max is 360 and typed angle and velocity are clamped to 0..360 by `clampGetNum` (`qb-math.ts`, tested). L6: `verify.ps1` uses Write-Host + exit 1 and is documented as an oracle determinism check. L7: docs state campaign 1 (320 games) used ban-every 2. `npm run check`: 30 files, 294 tests. Report: `docs/reports/review-3-low-fixes.md`.

### Review-4 fixes (2026-11-27): round-review-4 (R4-1 to R4-9)
- R4-2 (medium): `compare-match` paired frames by the files found, so a frame that is flat (all one colour) on both sides, or one an events file names with no `.attr` on either side, read as identical. `runMatch` now pairs by the union of files and events frame names: a missing file is `missing-oracle`/`missing-port` and an identical flat frame is `blank`, both failures. New tests in `compare-match.test.ts` (B blank, C events entry without a file) go red on the old code. R4-1: README no longer states a test count. R4-3: RESUME points at `docs/reports/` (committed) not gitignored `evidence/compare/`, adds #95, the 120 games (121 runs) note, and `review-3-fixes.md` and `round-review-4.md` are committed there. R4-4: RESUME says a #69 rebase is finished when `mergeable` is no longer CONFLICTING. R4-5: `run-campaign.ps1` also deletes old `match-<name>-*.png` diff images (the Pester test of the runner is not done, the manual smoke in `runner-smoke.md` stays the evidence). R4-6: the drift gate reads ban-every from each `.hashes` header (`hashesBanEvery`, throws when missing); the header time is documented as the events file mtime. R4-7: 40 more real QB64 TIMER readings captured at 04:39 (16772 s, above 2^14 s; the first 40 are at 14522 s), 80 in the fixture, so two SINGLE exponents; midnight and noon still not covered (needs a capture at that time of day). R4-8: `run-campaign.ps1` records `stress` per game (from the `match-frames: stress` line) and the table footer counts stress games; campaigns 1 to 3 have no such record (their rows are gone). R4-9: comment in `qb-math.ts` says the original rejects, the canvas clamps. `npm run check`: 30 files, 338 tests.

### Original timing (2026-11-27, issue #97): the live game waits like GORILLA.BAS
- The live canvas replayed one frame per 20 ms (`loop.ts`, STEP_HZ 50), ignoring the original's `Rest` and foreground `PLAY` waits. New pure module `src/sim/timing.ts`: Rest (2079) quantised to whole 18.2 Hz BIOS ticks (strict `>`) with MachSpeed assumed = SPEEDCONST, a PLAY duration parser (foreground blocks, `MB` does not), `SLEEP 1` after a round (1785), and one tunable `PLAYBACK_SPEED`. `doShot` reports the waits through an optional `pace` (no frame change; the drift gate and `live-match.test.ts` are untouched and green). `Playback` gains `waitBefore` per frame and `tailWait`; `frameTimes()` gives frame times; `GorillaCanvas` replays on them. `loop.ts` and its test are deleted. Banana step 54.9 ms, throw pose 109.9 ms, explosion steps 54.9 ms each, dance 8 x (0.4375 + 0.2197) s. A hit throw plus dance went from 4.1 s to 11.8 s (`npm run timing`). Tests: `timing.test.ts`, `live-timing.test.ts`. Report: `docs/reports/timing-parity.md`. Unverified: real CalcDelay speed, browser run.

### Timing research note (2026-11-27, issue #97)
- `docs/reports/timing-parity.md` now compares the model with the ports survey (`ports-speed-research.md`): same 54.9 ms banana step and about 0.66 s dance pose; the 20 ms step of gorillapy/BrowserGORILLAS is the faster option (`PLAYBACK_SPEED`). Docs only.

### Original sound (2026-11-27): PLAY tunes through Web Audio
- All 12 `PLAY` calls of GORILLA.BAS (547, 963, 1289, 1299, 1309, 1319, 1331, 1339, 1391, 1873, 2287, 2293; 2287 and 2293 are the dance) are sounded; there is no `SOUND` call. `src/audio/`: pure scheduler (QB64 queue semantics: MB returns at once, MF blocks until the queue drains, MN/ML/MS silent tail, amplitude 0.5), Web Audio player (triangle wave as QB64's `GenerateWaveform` makes, not square; M mutes; unlock on first key/click; absent in Node), WAV writer (`npm run sound-wavs`). `parsePlay` (timing.ts) gained note events and an optional `PlayState`; `WaitAccumulator` records PLAY calls with their offsets and `playTimes()` places them on the throw timeline, so sound uses the same waits and never changes a frame. Tests: `audio.test.ts`, `live-sound.test.ts`, `timing.test.ts`. Finding: QB64 keeps T/L/O/M in statics, so after the intro's `T160` (1331, 1391) every game tune runs at 160 (dance 0.328 s, not 0.4375 s); the live game has no intro yet so it still plays at T120. Unverified (correction 2026-11-29: Mike has since listened to the WAVs and played full games in a browser, by ear): octave table and N0 (rest) against DOS QBasic. Report: `docs/reports/sound-parity.md`.

### PLAY grammar in one module (2026-11-27, issue #97 follow-up)
- `src/sim/play-music.ts` (`parsePlayEvents`, `PlayState`) is now the one PLAY parser; `parsePlay` in `timing.ts` maps its events to the audio layer's `{freq, fullSeconds, soundSeconds}` and keeps its API. It follows QB64 `sub_play` more closely than the first version: T outside 32-255 becomes 120, note length 0 is the current L, V volume, O above 6 and N above 84 rejected, N uses number - 33, a per-event foreground flag for a mid-string MB. Frames, waits and the audio code are unchanged. Tests: `play-music.test.ts`.

### Timing report: intro PLAY mode, oracle isolation (2026-11-27, issue #97)
- `docs/reports/timing-parity.md` now decides the intro dance from source: QB64 keeps MB in a static and `Intro` plays `MBT160...` (1391) before `GorillaIntro`, so the intro tunes (1289-1341) are background and do not block (tested with one shared `PlayState`). The report also records why the oracle captures are unaffected (PLAY removed, CalcDelay skipped, Rest exits) and adds `FAST_PLAYBACK_SPEED` (20 ms banana step) as the named alternative. No behaviour change.

### Intro PLAY blocking measured in QB64 (2026-11-27, issue #97)
- A minimal QB64 probe (`evidence/oracle/play-block-probe.bas`, gitignored) ran the game's PLAY strings in order and logged TIMER around each. With line 1391's MB first, the intro-dance PLAYs take about 0 s (background, queued; a later foreground PLAY waited 15.5 s for the queue); without it they block for the tune length (0.3 s for 1331/1339, 2.5 to 3 s for 1289-1319). Recorded in `docs/reports/timing-parity.md`. QB64 only, not DOS. Docs only.

### Sound report after the #69 rebase (2026-11-27)
- `docs/reports/sound-parity.md` gains section 8 (how draft #69 sounds the Intro, GorillaIntro and game tunes) and the intro queue-backlog limit (QB64 makes the first foreground PLAY wait for queued background tunes, PR #104; the wait schedule does not). Docs only.
### DOSBox-X settings recorded (2026-11-27, issue #105)
- Mike's DOSBox-X 2026.10.01 conf equals the shipped reference.conf except output=ttf. Copy, settings table and a pinned profile (machine=ega, output=surface, core=normal, fixed cycles, fpu on) are in docs/dos/. Headless smoke run: exit code 0, no window, but no output file was written, so the DOS version printed is unconfirmed; -version hung and was killed. Still needs QBASIC.EXE. Report: evidence/compare/dosbox-x-settings.md (gitignored).

### Real QBasic probes (2026-11-27, issue #108)
- QBASIC.EXE (194,309 bytes, gitignored) runs headless in DOSBox-X with the pinned conf (marker files, kill on timeout). `tools/dos/` has floats/RND/rounding/TIMER probes for QBasic, QB64 and the port. RND matches in all three; the literal .1 is SINGLE in QBasic (t# differs, no probe pixel changed); INTEGER overflow by assignment is error 6 in QBasic, silent wrap in QB64. QBasic version string not found in memory, copyright 1987-1992 only. Report: evidence/compare/qbasic-dos-probes.md (gitignored). No game code changed.

### DOS frame oracle on real QBasic (2026-11-27, issue #111)
- tools/dos/make-dos-oracle.ps1 patches GORILLA.BAS for QBasic (BSAVE bit-plane dump, planes = POINT on r1-open). All 20 scripted matches (10,017 frames) run in 6-130 s each under DOSBox-X. Port = QB64 on all frames; QBasic differs from both on every frame: HUD text (306 px), sun rays (56), gorilla sprite arcs (42 each), CIRCLE explosions, gorilla explosion/dance. Banana x#/y# differ only in the last bits (single .1) and no step rounds to another pixel. fpu on/off gives identical frames. Report: evidence/compare/qbasic-dos-frames.md (gitignored). No game code changed.

### QBasic raster causes (2026-11-27, report only)
- New probes (tools/dos/probes/raster.bas, font.bas, play.bas) and rule checkers. Font: QBasic glyphs equal the IBM EGA and VGA 8x14 ROM dumps (spacerace/romfont) 95/95; QB64 differs in 81 glyphs. LINE: rule found that reproduces 576/576 grid lines and the sun/fan image at 0 px. CIRCLE: rule reproduces circles r 1..30 and 0.5..10, the explosion ring stack and 5 aspects at 0 px; aspect -1.57 behaves as 0.43 in QBasic (QB64: true circle); arcs within 9-26 px. machine=vgaonly/svga_s3 and fpu=false change nothing. PLAY MB blocks once QBasic's note queue is full. No game code changed.

### QBasic CIRCLE arc rule exact, PAINT, fixtures (2026-11-27, report only)
- CIRCLE follows Microsoft's published GW-BASIC algorithm (ADVGRP.ASM) except the start/end count, which in QBasic is octant*N + CINT(R*sin(phi)); with it every probe image (IMG3..6, ARC1..5, about 1,100 arcs incl. all game arcs) is 0 px. Aspect -1.57 = 8.8 fixed point low byte 110 (0.43). PAINT = plain 4-connected flood fill (PNT1 0 px). Fixtures: tools/dos/fixtures/qbasic-raster/. Repeatability: a_crater and c_hit_round2 captured twice, byte-identical. Frame-count gaps in n_vel01_decimal / q_decimal_velocity are real gameplay (banana collision samples the differing gorilla sprite and sun). QBasic MB PLAY returns at once for up to 18 notes, then blocks one note per extra note. Report: evidence/compare/qbasic-arc-rule.md.

### PR 0: render target plumbing (2026-11-27, issue #115)
- `RenderTarget = 'qb64' | 'qbasic'` (`src/sim/target.ts`), `GameConfig.target` (default qb64), per-target rules record (`src/render/target.ts`). The target is a parameter through rasterizeScene, HUD, sun, gorilla sprite and mask, circle, doExplosion, explodeGorilla, doShot, LiveOptions and aimingPlayer; no global. Gorilla masks are cached per target. 'qbasic' names the same rules as 'qb64', so there is no behaviour change: all 24 qb64 fixtures (20 .hashes, 4 .rle) are byte-identical (sha256 before/after in evidence/compare/target-plumbing.md).
- `--target` on snapshot, match-frames, compare, compare-match; compare-match takes `--oracle-dir` (pairs evidence/dos/frames, no third comparison path). qb64 names unchanged, qbasic names carry the target.
- DOS fixtures: `oracle-hashes.ts --dos` writes `dos-<match>.hashes` for the 20 matches from evidence/dos/frames (no DOSBox-X run); 5 RLE crops `dos-crop-*.rle`; `dos-gate.test.ts` ratchet per frame kind and per crop. Baseline: every frame kind differs on every frame (hash level); crops differ by hud 94, score 102, sun 56, gorilla 42, ring 8 px. The hashes assume the DOS capture is repeatable (QBasic probe chat is checking).
- font8x14.ts header corrected: QB64's SCREEN 9 font is rows 1..14 of the 8x16 VGA font, not the IBM 8x14 ROM.

### PR A: qbasic font and LINE (2026-11-27, issue #119)
- Target 'qbasic' now uses the real-QBasic EGA 8x14 font (`src/render/font8x14-qbasic.ts`, generated by `tools/font/gen-font-qbasic.mjs` from the committed probe image IMG7.BIN.gz; no ROM dump committed) and QBasic's LINE rule (`lineQBasic`, sun rays). qb64 output is unchanged: all 24 qb64 fixtures are sha256-identical.
- Result against the DOS frames (a_crater, b_sun, c_hit_round2 compared pixel by pixel): hud region 0 px in every frame kind (was 306 per frame), sun region 16 px per frame (was 56; the remainder is the body CIRCLE, PR B), gorillas unchanged (PR C). Crops: hud, score, score2 0 px. The line rule also changes gameplay: banana frames over the 20 matches are now 5,322, the DOS count (was 5,325).
- Ratchet: per-kind frame hashes still differ everywhere (gorillas, sun body); crop ratchet tightened (hud 0, score 0, score2 0, sun 16, sunshock 16, sunreset 16, gorilla 42, ring 8).

### PR B: qbasic CIRCLE (2026-11-27, issue #121)
- Target 'qbasic' uses QBasic's CIRCLE (`src/render/qbasic-circle.ts`, port of tools/dos/qbasic-circle.mjs): full circles, aspect (default word 187, the explosion's -1.57 = low byte 110/256 = 0.43), explosion rings, and arcs. The arc rule is the same algorithm, so the arcs (gorilla limbs, sun mouth) came for free and the gorilla mask follows the circle rule; PAINT is unchanged (same 4-connected flood fill as QBasic's, proven on PNT1). qb64 output and its 24 fixtures are sha256-identical. Test: `src/render/qbasic-circle.test.ts` replays IMG3, IMG4, IMG5 and ARC4 at 0 px.
- Result: the qbasic target equals all DOS frames of the 20 scripted matches (hash level, and pixel level checked with compare-match on b_sun): every frame kind 0 differing (was: all differing; ban 5,322 -> 5,320 frames, equal to DOS). The two frame-count gaps (n_vel01_decimal 478/480, q_decimal_velocity 1,276/1,277) are gone in the port because collision now reads QBasic's pixels. All crops are 0 px.
- Found while doing this: the DOS capture of f_floor was made with BanEvery 1 (the qb64 capture uses 4); the PR 0 fixture header wrongly inherited 4. Fixed: the DOS header now records the DOS value.

### PR D: qbasic background PLAY queue (2026-11-27, issue #123)
- Target 'qbasic' only: MB PLAY blocks once QBasic's queue is full (`PlayQueue`, `WaitAccumulator(state, target)`; `LiveMatch` passes its target). Queue: 17 entries plus the sounding note, from playq.bas (K <= 18 plain notes return at once, every further note blocks one note length; all 14 measured K values within one tick). Slot weights fitted to play.bas: rest 0, plain note 1, note with its own length 2 (`PlayEvent.queueSlots`, set by the PLAY parser).
- GorillaIntro waits (QBasic measured / port qbasic): 1289 1.922/1.875, 1299 3.238/3.194, 1309 2.973/2.944, 1319 3.020/2.944, 1331 1.098/1.222, 1339 1.203/1.222. Five within one 55 ms tick, 1319 1.4 ticks short, 1331 2.3 ticks long (unexplained; L32 notes at T160 are shorter than a tick). qb64 waits are all 0 as before.
- Not modelled: an MF PLAY under qbasic still waits only its own length; real QBasic waits for the queued background notes too (measured 1.648 s after the intro tunes vs 0.328 s). It does not affect the game: in-game MB tunes never fill the queue and the dance MF stays 0.4375 s on both targets (test).
- Audio: no scheduler change. Notes are appended to the end of the sound queue in both targets, so the tones are identical (test); only the program's waits differ.

### Default render target is qbasic (2026-11-27, issue #125)
- `DEFAULT_TARGET` is now 'qbasic' (GameConfig, LiveMatch/live game, every CLI). Mike's rule: the default moves once qbasic matches real QBasic at 0 px (PR #122; independent three-way compare confirmed). `QB64_TARGET` names the QB64 oracle target.
- QB64 gates pin 'qb64' explicitly: midgame-oracle-gate (20 .hashes), oracle-frame-gate (4 .rle), gorilla-sprite, sun and hud parity tests, compare-match tests, gen-matches (campaign games), run-campaign.ps1 (match-frames and compare-match `--target qb64`), sidebyside.ps1 (snapshot `--target qb64`). verify.ps1 only runs the QB64 capture, no port step. The 24 qb64 fixtures are sha256-identical; the qbasic DOS gate passes.
- `compare` and `compare-match` pick the reference from the target: QB64 captures for qb64, `evidence/dos/frames` for qbasic.

### Sound: no click at note ends (2026-11-27, issue #127)
- Mike heard clicks at the end of the port's sounds, not in the original. Waveforms were recorded from real QBasic 1.1 (DOSBox-X `DX-CAPTURE /A`, PC speaker, pinned conf), QB64 (scratch `audio.cpp` dumping the PLAY queue) and the port (`renderPcm`), for the throw, explosions, dance, intro dance, intro 1289 and 1391 tunes.
- Cause: the port stopped each triangle note at slot x 7/8, mid-cycle, so the wave jumped to 0 from up to 93 % of its peak. QB64 keeps samples only up to the last rising zero crossing (`GenerateWaveform` `waveend`). The PC speaker ends on an ordinary square edge. Neither original has an extra step at the end.
- Fix: `wholeCycleSeconds` in `src/audio/scheduler.ts` stops each tone after its last whole cycle, for both the Web Audio player and the WAVs. Port note lengths now equal QB64's to 0.1 ms, and end jumps are 1-2 sample steps. Slots, queue end and MF block times are unchanged (tests in `src/audio/audio.test.ts`). WAVs were re-rendered (`npm run sound-wavs`).
- Also found: real QBasic plays at the same octave as QB64, and `N0` is a rest there (QB64 sounds 65 Hz). Report: `docs/reports/sound-waveform-compare.md`, with plots and recordings in `evidence/compare/sound-waveform/`.

### Sound: square wave for the qbasic target (2026-11-27, issue #129)
- A YouTube recording of the original (emulator capture, odd harmonics only) showed a square wave; the port played QB64's triangle. Mike's decision: the render target decides the wave too. `qbasic` (default) = square, `qb64` = triangle.
- `scheduleCall(call, now, queueEnd, target = DEFAULT_TARGET)` puts `wave` on each `Tone`; the square uses `SQUARE_GAIN = NOTE_GAIN / sqrt(3)` (same RMS as the triangle, lower peak). `createPlayer(ctx, target)` / `createAudioPlayer(target)` set `osc.type`; `renderPcm` renders the square (+g first half cycle, -g second). Notes still end on whole cycles (#128), so a square switches off after its falling half. Timing is identical in both targets (test).
- Tests (`src/audio/audio.test.ts`): qb64 PCM of all 7 tunes hashes to the value rendered by 92880ee (byte-identical); default is square; two-level square at about the triangle's RMS; whole-cycle ends; player oscillator types; timing equal across targets. `npm run check` green (397 tests, all 0 px gates).
- `npm run sound-wavs` now writes `<tune>-qbasic.wav` and `<tune>-qb64.wav`. Report: `docs/reports/sound-square-wave.md`. Draft PR #69 needs this change (it creates its player with the default, which is now qbasic).

### Banana off the top stays drawn (2026-11-27, issue #131)
- Bug (Mike, dev game, seed 2024, round 2, 83/95): after the banana left through the top, the last banana stayed at the top edge until it came back. The original erases it on the first y <= 0 step (source 1947 NeedErase) and draws nothing until it returns.
- Cause: the erase was in the journal but no frame hook followed it (hooks fire only on plot steps), so the live display showed the previous frame, banana included, for the whole off-top time. The oracle captures also record only plot steps, so the 0 px tests could not see it.
- Fix: `plotShot` emits `top-<S>` on every on-screen y <= 0 step (same Rest waits). `match-frames` omits them unless `--top`, so the 20 committed hash gates are unchanged. The QB64 oracle got a `top` option; `offtop_probe` (83/95 and two more lobs, 314 frames, 163 of them `top-`) matches the port at 0 px on every frame, and shows the top clear. Gate and red-on-old test in `src/render/off-top.test.ts`; `live-match.test.ts` now expects the top frames. Report: `docs/reports/off-top-banana.md`.

### Whole-game campaign under the qbasic target (2026-11-27, issue #133)
- `run-campaign.ps1 -Target qbasic` (default stays qb64, unchanged): the original is real QBasic 1.1 in DOSBox-X via `run-dos-oracle.ps1 -MoveFile`, the port runs `--target qbasic`, same failure rules (no events file or no frames = `oracle-error`). `dos-frames-to-attr.mjs` now drops the internal `file` key from events and writes decimal x/y from the exact hex (QBasic and QB64 print the last digit differently). `analyze-events.mjs` sizes event differences.
- Result: 159 random whole games (seeds 101, 111-118, 121, 122; gravity, names, rounds, velocity 0/1/high, angles 0/90/180, fractional seeds), 119,282 frames, all at 0 px. Event bits differ in every game (banana/impact x,y up to 2.3e-4 px, no pixel effect). Causes: QBasic's `.1` step and `9.8` gravity literal are SINGLE, plus x87 1-ULP intermediates; the first two were confirmed in a scratch copy (not committed). Port code unchanged; whether to follow QBasic's single constants is a later decision. Report: `docs/reports/qbasic-whole-game-campaign.md`, tables in `docs/campaigns/qbasic/`.

### Text screens and typed input captured from real QBasic (2026-11-27, issue #135)
- New `tools/dos/make-text-oracle.ps1`: the original's SCREEN 0 screens cannot be read with POINT, so a patched copy stuffs keys into the BIOS keyboard buffer before each real INPUT/LINE INPUT/GetNum and dumps B800:0000 (and the bit planes for the SCREEN 9 prompts). One run takes about 4 s under DOSBox-X. Capture only; port code unchanged. Compare script and fixtures live on feat/original-ui (draft PR #69). Report: `docs/reports/ui-text-qbasic-capture.md`.

### Intro tune timing re-measured (2026-11-27, R4)
- Re-measured the intro tunes at lines 1319 and 1331 in real QBasic 5 times: the spread is at most 0.016 s, so their gaps (1.4 and 2.2 ticks) are real. New probes (`tools/dos/probes/plays.bas`, `playt.bas`, `playu.bas`, `playfg.bas`): 1319's extra 0.045 s comes from its mid-string `o1` (any mid-string O, once per statement), and 1331's 0.12 s shortfall comes from a full queue blocking short strings for fewer starts than notes. No queue model tried (capacity, weights, leave rules, hysteresis, tone+gap entries) fits the intro, playq and playu together within one tick, so `PlayQueue` is unchanged. Report: `evidence/compare/intro-tunes-timing.md` (gitignored, main checkout).

### TIMER seed at midnight and noon (2026-11-27, issue #139)
- Real QBasic under DOSBox-X (`tools/dos/probes/tedge.bas`, `run-dos.ps1 -Pre "TIME 23:59:59"`): TIMER is the DOS time in hundredths from the BIOS tick count, so it steps 0.05/0.06 s; the last value before midnight is 86399.79 (tick 1573039), then 0, .05, .10; around noon 43199.98 (tick 786521), then 43200.03. RANDOMIZE with every value and 8 edge constants gives the same RND values as `QBasicRng`. The port's `timerSeed` used QB64's n/18.2 for both targets (exact noon 43200, 23:59:59.99 gives 86400, values QBasic never reads). `timerSeed(now, target)` now follows DOSBox-X's INT 21h 2Dh/2Ch under qbasic; qb64 unchanged (checked against libqb.cpp `func_timer`). Test `src/sim/timer-seed-edges.test.ts` (35 of 38 fail on the old code). Report: `evidence/compare/timer-seed-edges.md`.

### Pester tests for the campaign runner (2026-11-27, issue #141)
- `tools/campaign/run-campaign.Tests.ps1` (Pester 3.4, built into Windows PowerShell 5.1): 9 tests run the real runner and `summarize.mjs` in a fake repo root with stub capture scripts (`test-stubs/capture-stub.ps1` at both capture paths) and a stub `npm.cmd` (`test-stubs/npm-stub.mjs`). Covered: oracle error, no frames, no events file, compare exit 2, stale compare json, duplicate frame names (not ok, frames kept), resume and -RetryErrors, -Target qb64/qbasic capture path and port `--target`. Each of 9 rule removals turns at least one test red. About 20 s (one powershell start per capture), so it is `npm run test:runner`, not part of `check`. Report: `evidence/compare/runner-pester-tests.md`.

### Runner wait-for-memory test (2026-11-27, issue #143)
- New Pester test in `tools/campaign/run-campaign.Tests.ps1` for the runner's wait path: Get-FreeMB is script-scoped in the runner, so the test mocks Get-CimInstance (500 MB for the first 2 reads, then 2000 MB) and Start-Sleep, runs with -MinFreeMB 1000, and asserts 3 memory reads, one Start-Sleep -Seconds 30, the waiting 30 s line, then the game ran (summary row ok, capture in calls.log) with no error row. With Wait-Memory removed from the runner the test fails (0 reads). Runner unchanged. Report: `evidence/compare/runner-memory-wait-test.md` (gitignored, main checkout).

### QB64 TIMER at midnight and noon run on real QB64 (2026-11-27)
- `tools/oracle/timer-edges.bas` and `run-edge.ps1` launch a real QB64 exe with a per-process `TZ` (the CRT honours it, system clock untouched) so the local clock is 23:59:50 / 11:59:50 at launch, and log every distinct TIMER value for 30 s plus the RND values after `RANDOMIZE TIMER`. QB64 reads 86400 at 23:59:59.973, then 0, and exactly 43200 at 11:59:59.973. The plan review's launch-second worry does not apply: libqb.cpp waits for a second tick before reading `localtime()`, so TIMER follows the wall clock to one tick. The port's qb64 `timerSeed` matched all 2,190 values and their RND values, so only a comment changed in `game.ts`. Test `src/sim/timer-seed-qb64-edges.test.ts`, fixture `src/sim/__fixtures__/qb64-timer-edges.txt`. Report: `evidence/compare/qb64-timer-edges-run.md` (gitignored, main checkout).
### qbasic banana bits (2026-11-27, issue #147)
- Under `--target qbasic` the banana now follows real QBasic's arithmetic: `t = t + fround(0.1)` and a default gravity of `fround(9.8)` (SINGLE literals; a typed gravity stays double), `Angle# / 180 * pi#` and `COS/SIN(Angle#) * Velocity` at 64 bits, and x#/y# fully at 64 bits (`bananaAtQbasic`). xHex/yHex mismatches against the stored real-QBasic events of the 20 scripted matches (5,426 positions): 5,320 before, 3,869 with SINGLE only, 42 now (all 1 ULP in y, late cancelling steps; likely the x87 FSIN/FCOS). The 159-game campaign events are not on disk, so only the 20 matches were compared. Pinned by `src/sim/qbasic-banana.test.ts` and `src/sim/__fixtures__/qbasic-banana.hex` (real-QBasic hex lines). qb64 untouched, qbasic frames still 0 px. Tools: `tools/campaign/banana-hex.{mjs,ps1}`, `banana-fixture.mjs`. Report: `evidence/compare/qbasic-banana-precision.md` (gitignored, main checkout).


### UI merge prep for PR #69 (2026-11-28)
- Rebased `feat/original-ui` on main 013a0bf (docs conflicts took main's text and the UI notes were re-applied). Audit of every screen against GORILLA.BAS: the page already drew nothing the original does not (one canvas, no forms); this pass hid the mouse pointer and text selection over the canvas, fixed stale font comments, and made the target a URL parameter only (`?target=qb64|qbasic`, default qbasic; no control). Differences kept on purpose: Tab = AI vs AI (allowed), F / Alt+Enter / double-click full screen and M mute (draw nothing), 'n' at play-again returns to the Intro (the original ENDs), velocity above 32767 asks again (the original dies with error 6). Table: `evidence/compare/ui-merge-prep.md` (gitignored, main checkout).
- New `npm run ui-frames -- <move-file> [--target t]` (`src/demo/ui-frames.ts`): types a scripted match into the page's `Flow` (names, points, gravity, P, each throw) and writes the board frames in the `match-frames` format via `Flow.onFrame`; events come from `runMatch`, and the tool fails if the UI's frame names differ. Test `src/demo/ui-frames.test.ts`: a_crater and o_names_rounds, both targets, byte-equal to `match-frames`. Smoke `compare-match`: 0 px on both targets (qb64 and real-QBasic references); 19 of the 20 matches run (`p_x87_corners` has velocities above 360, which GetNum# rejects).

### Play again takes lower-case y/n only (2026-11-28, PR #69)
- The page now matches INKEY$ = "y" / "n" (GORILLA.BAS 253-255): upper-case Y and N, like any other key, are ignored on the play-again screen. 'n' still returns to the Intro (the original ENDs). Test in `src/ui/flow.test.ts` (full-game flow). This removes the "accepts either case" row from the merge-prep audit (`evidence/compare/ui-merge-prep.md`).

### UI test fixes after the independent oracle test (2026-11-28, PR #69)
- D1: `OriginalUi` made the audio player before it read `?target=`, so `?target=qb64` played square waves. `src/ui/page-audio.ts` (`pageTarget`, `createPageAudio`) parses the target first and passes it to `createAudioPlayer(target)`. Test `src/ui/page-audio.test.ts` (qb64 page = triangle oscillators; default and qbasic = square; fails with the old `createAudioPlayer()`).
- D3: a context made before the first key stays suspended with a frozen clock, so notes queued then (the Intro tune) all started at once on resume. `createPlayer` now only advances its queue until the first `unlock()` (the block times, so game timing, are unchanged) and skips any tone whose end time is already past. Tests in `src/audio/audio.test.ts`.
- E: `compare-match` ignores the `file` key of real-QBasic events and compares a banana/impact by its exact `xHex`/`yHex` (decimal x/y rewritten with the port's `num16` rule, as `dos-frames-to-attr.mjs` does for new captures). Under `--target qbasic`: a_crater and q_decimal_velocity events identical; g_negwind_3rounds 4 mismatches, l_gravity5 1, o_names_rounds 1, c_hit_round2 1, all a 1-ULP y of the banana (the known #148 remainder). Frames 0 px on all six.

### Merge of the original-style UI (2026-11-28, PR #69)
- Squash-merged at the tested head 77e309f (Mike approved). The UI replaces `GorillaCanvas.tsx` and the web forms: one canvas showing what GORILLA.BAS shows plus Tab = AI vs AI, with `?target=qb64|qbasic` (default qbasic). Independent test: 19 matches x 2 targets, every frame 0 px; qbasic events only a 1 to 4 ULP banana y (the #148 remainder). Committed copies of the reports: `docs/reports/ui-merge-prep.md`, `ui-oracle-test.md`, `ui-oracle-retest.md`, `ui-test-fixes.md`. Not checked: audible sound. (Correction 2026-11-29: Mike has since played full games in a browser with sound on and says it sounds fine; by ear on his machine, not measured.) README, RESUME and this log were reviewed for the merge; the draft wording is gone.

### Flights that never come back (2026-11-28, [issue #149](https://github.com/MikeSherman/qbasic-gorillas-port/issues/149), [PR #150](https://github.com/MikeSherman/qbasic-gorillas-port/pull/150))
- Port bounds a flight above the screen in the live display and in match-frames without --top (constants in src/sim/play-shot.ts, see README). Measured before: gravity 0.001 = 7.2M frames, 1.7 GB, 60 s; 0.0001 would be about 16 GB. After: 0.9 s, about 2000 frames; gravity 1e-300 ends after 2.9 s. QB64 oracle runs 72M steps in 17 s; real QBasic does about 800 steps/s under DOSBox-X (not finishable); real QBasic MOD overflows at 2147483647.5. Cases ofs1/ofs2 (tools/oracle/matches) are 0 px vs QB64 (qb64) and real QBasic (qbasic). Harness: ban/top step names use CLNG (CINT overflowed at 32767 steps); tools/oracle/run-endless.ps1; probe tools/dos/probes/offtop.bas. The original has no top exit, so the banana keeps flying invisibly until it hits, leaves a side or reaches the bottom. Constants: `OFFTOP_FASTFORWARD_AFTER` 2000 steps (fast-forward), `OFFTOP_WAIT_STEPS_CAP` 65536 waits (about 1 hour), `OFFTOP_MAX_STEPS` 250 million (about 5 months at the original pace): a documented deliberate deviation, the flight then ends as if it left a side. QB64 finishes 72M steps; real QBasic's MOD raises Overflow after 2147483647 steps (probe only). `match-frames --top` stays exact. Report: `docs/reports/offscreen-never-returns.md` (README section "Throws that stay above the screen").

### Docs review (2026-11-28)
- Review of README, BUILD_LOG, RESUME and docs/ against main 6669b4b and the merged PRs: counts (47 test files, 503 tests), the off-screen flight notes of PR #150 (README known deviations, RESUME, this log), the draft-PR and web-form wording that was left over, pipes in README table cells, two lines whose backslash-t and backslash-r had become control characters, and links to gitignored report paths (now docs/reports). Issues were read, not edited; the proposed edits are in `evidence/compare/docs-issues-review.md` (gitignored, main checkout).

### Repository conventions (2026-11-28)
- One PR adds AGENTS.md, CONTRIBUTING.md, CODE_OF_CONDUCT.md (Contributor Covenant 2.1, contact is the owner via GitHub), SECURITY.md (GitHub private reporting), CHANGELOG.md (Keep a Changelog, unversioned, 0.1.0 baseline), issue templates (bug, parity difference, feature), a PR template with the docs-update rule and parity gates, .editorconfig, and a CI workflow (`npm ci` + `npm run check` on pull requests and pushes to main). README gains the CI badge, links and a Credits and licence note (GORILLA.BAS is Microsoft's and is not in the repo; no LICENSE file yet, Mike chooses). Report: evidence/compare/repo-conventions.md (gitignored, main checkout).

### Licence and repository metadata (2026-11-29)
- Mike approved the MIT licence: LICENSE added (Copyright (c) 2026 Mike Sherman), package.json keeps license: MIT. README Credits and licence, CONTRIBUTING, AGENTS, RESUME and CHANGELOG updated; the entry above that says 'no LICENSE file yet' is history and is superseded by this one.
- GORILLA.BAS stays Microsoft's, outside the repo and outside the licence.
- Repository description and topics set with gh repo edit (visibility, merge settings and branch protection untouched). Approved issue comments from docs-issues-review.md section 2 were posted. Report: evidence/compare/licence-meta-issues.md (gitignored, main checkout).

### Re-signed history and commit hash references (2026-11-29, issue #155)
- Mike force-pushed a re-signed main: all 118 commits now verify, new main is 356d929. Every commit hash changed; trees, authors and dates are the same. The old-to-new map is [docs/reports/resign-sha-map.tsv](docs/reports/resign-sha-map.tsv) (old full, new full, old short, new short, subject).
- Every old hash in tracked docs and comments (BUILD_LOG, RESUME, docs/reports, one test comment) was replaced by its new hash, same length. Mike's own PR bodies #102 and #151 were edited the same way. Hex strings that are not in the map (oracle and fixture hashes) were left alone.
- Old hashes still appear in archived PR pages and in GitHub's own "merged commit" lines. They still point at the old commits. Look them up in the map.

### Velocity above 32767: stale claim removed, dead clampGetNum deleted (2026-11-29)
- The entries above that say a velocity above 32767 asks again because the original dies with runtime error 6 (UI merge prep) were wrong: GetNum# (GORILLA.BAS 1135) clears any value above 360 on Enter, in the original and the UI alike, so such a velocity cannot be typed. README, ui-merge-prep.md, campaign-3-leftovers.md and overnight-review.md now say so. The check in src/ui/flow.ts and toIntegerVelocity's throw stay as unreachable guards with accurate comments.
- Deleted the dead `clampGetNum` and `GETNUM_MAX` (their only user, GorillaCanvas.tsx, went with the UI merge) and its test; fixed the src/sim/game.ts header. feature-gap-audit.md row 52 notes the 360 check now lives in src/sim/get-num.ts.

### Stale-information fixes, signing policy, home paths (2026-11-29, issue #159)
- All 50 findings of the stale-information review were handled (local report `evidence/compare/stale-info-review.md`; per-finding table in `evidence/compare/fixes-1-stale.md`, local only): default-target comments, dated RESUME sections marked done or historical, control characters from eaten escapes retyped, `--target qb64` added to the QB64 oracle recipes, DOSBox-X record updated, historical reports got a dated snapshot banner.
- Signing: commits are signed locally with Mike's key, GitHub signs squash merges; the repo-local `commit.gpgsign=false` is gone. RESUME, AGENTS, CONTRIBUTING and the header of this file say so. Mike's re-sign of 2026-11-29 stays the only history rewrite.
- Home paths and sibling worktree names are out of the tracked files; `tools/dos/run-dos.ps1` needs `DOSBOX_X` (no built-in path). Markdown files are LF now (`.editorconfig`), except the generated `docs/campaigns` summaries.
- The GitHub repository was renamed to MikeSherman/qbasic-gorillas-port; every URL in tracked files now uses the new name (resign-sha-map.tsv unchanged).

### Credits, NOTICE and provenance wording (2026-11-29, issue #161)
- Source: audience review blocker 1 (local report `evidence/compare/audience-review.md`). Every clean-room claim (8 lines in .gitignore, AGENTS, BUILD_LOG, CONTRIBUTING, README x2, RESUME, package.json) now says the port is a faithful translation of GORILLA.BAS, checked as a black box against QB64 and real QBasic (correction 2026-11-29, issue #165: "black box" was wrong, see the next entry). The author agents did read the original source and QB64's libqb.cpp. GORILLA.BAS is still never committed.
- New `NOTICE` and a README Credits section: Microsoft/IBM, QB64 (licence read in the local qb64/licenses/COPYING.TXT: MIT, Copyright 2007-2022 Galleon & The QB64 Team; the notice text is reproduced in NOTICE), DOSBox-X (tool only), Galleon's SaveImage SUB (QB64 wiki page https://qb64.com/wiki/SAVEIMAGE.html, no separate licence stated). Credit comments were added to the QB64-derived files (qb-circle, banana, gorilla-sprite, font8x14, font8x16, rng, play-shot, gen-font8x16.mjs) and to saveimage-sub.bas; comments only, no logic change. The MIT LICENSE covers only the port's own code.
- GitHub text: 161 issues and PRs, 22 issue comments, 0 review comments and all PR review bodies were scanned for the old repo name; none contained it (PR #160 had already moved the tracked files). No edits were needed.

### README front screen, how to play, screenshots, reports index (2026-11-29, issue #163)
- Source: audience review ranked suggestions 3, 4, 9, 11 and 12 (local report `evidence/compare/audience-review.md`). The README now opens with a one-line pitch, a picture, "why this is hard", "what this demonstrates", who did what (Mike directed, set the rules, decided and reviewed; AI agents wrote the code and tests) and a table of what `npm run check` reproduces from a clone versus what needs GORILLA.BAS, QB64, DOSBox-X and QBASIC.EXE. The evidence prose moved below it, unchanged.
- New "How to play" (`npm ci`, `npm run dev`, keys, `?target=`; no hosted demo yet) and six headless screenshots in `docs/images/` from the new `npm run readme-shots` (`src/demo/readme-shots.ts`): the page's own `Flow`, qbasic target, seed 2024, players Alice and Bob typed through the real prompts. No GIF: no installed tool writes one and no dependency was added.
- `docs/reports/README.md` indexes the 25 reports (what each answers, date). The npm scripts table has a "needs oracle files" column.

### Honest method wording and project title (2026-11-29, issue #165)
- Mike spotted that "black box" was wrong. The author agents read GORILLA.BAS and QB64's libqb.cpp and translated them. The oracles are edited copies of GORILLA.BAS, so the check is differential, not black box. README (first screen and Credits) now says so.
- What the oracle edits are (`tools/oracle/make-match-oracle.ps1`, `make-oracle.ps1`, `tools/dos/make-dos-oracle.ps1`, each edit checked against the expected source line first): scripted input (GetInputs and Intro skipped with fixed names and gravity 9.8, GetNum# replaced by the move file's angle and velocity, the end-of-game key wait removed), per-round `RANDOMIZE <seed>` instead of `RANDOMIZE (TIMER)`, every PLAY removed, `CalcDelay` skipped (MachSpeed = 1), `Rest` replaced by EXIT SUB, SLEEP 1 replaced by a final-frame hook, an ON ERROR handler that writes an error file and exits nonzero, plus read-only frame and event dump hooks (ZmDump; the DOS copy dumps VGA bit planes). QB64 also gets FnRan as a FUNCTION because QB64 lacks DEF FN, with the same RND formula.
- How the edits were guarded: every edit is an in-place line replacement after an Expect check, so original line numbers stay valid. The dump hooks call neither RND nor TIMER; they only read the screen and game variables. The tools prove once per run that the fast frame read equals POINT. Not checked: no run of the unmodified original was compared with an instrumented copy. The edits that could change behaviour in principle are the removed PLAY (in real QBasic PLAY blocks, so only timing changes) and the skipped Rest and CalcDelay (timing only; the physics step is fixed). Seeding is replaced on both sides with the same seed.
- The port's title is now qbasic-gorillas-port in README, AGENTS, BUILD_LOG, RESUME, `docs/dos/dosbox-x.pinned.conf`, `package.json` and `package-lock.json`; the clone instructions use that folder. Historical reports and `resign-sha-map.tsv` are unchanged. The mojibake em dashes in this file (32 lines) were repaired.
- Sound: Mike has played full games in a browser with sound on and says it sounds fine. It was his listening on his machine, not a measured comparison. README table and notes, RESUME and CHANGELOG are updated; the older entries above carry dated corrections.


### README TL;DR and UI section folded into How to play (2026-11-29, issue #167)
- Mike approved the wording. The README now has a four-bullet TL;DR under the title and link bar. Numbers checked before writing: 645 = 159 real-QBasic + 486 QB64 campaign games (320 + 120 + 46, `docs/campaigns/README.md`); 20 scripted matches; all 124 commits on `main` show `verified: true` in `gh api repos/MikeSherman/qbasic-gorillas-port/commits`.
- The "Original-style UI (the live game)" section is gone. Its user-facing content is merged into "How to play" (one key table, which original, a developers paragraph). The facts it dropped are the "UI internals" list under "Project layout". "Quick start" is now `npm ci`, `npm run check` and the `npm.cmd` note.
- README line 16 reworded. BUILD_LOG.md had 9 broken UTF-8 sequences (6 arrows, a multiplication sign, a Delta, a minus sign), not the 7 counted earlier (7 was the count of the lead character only). All repaired. A scan of all tracked text files found none elsewhere.

### How it was built and ARCHITECTURE.md (2026-11-29, issue #169)
- New docs/how-it-was-built.md: who did what, the method (a source-level translation checked against edited copies of the original in QB64 and real QBasic, with the oracle edits listed and the unchecked ones named), the two targets, the gates, the campaigns (159 real QBasic + 486 QB64 = 645 games), independent reviewers, the issue to PR to signed squash-merge workflow, the re-sign, and a list of what is not verified. New ARCHITECTURE.md: layers, target setting, data flow, tools and gates. The README's UI internals list moved into it and the README keeps a pointer.
- Numbers read from GitHub with gh on 2026-11-29 before the PR was opened: 97 pull requests (all merged), 71 issues (none open), 125 commits on main, all 125 with erified: true. Layering note found while writing: src/sim is not a leaf, since play-shot.ts and player.ts import drawing code from src/render; ARCHITECTURE.md says so.

### CI build step and inert Pages workflow (2026-11-29, issue #171)
- ci.yml runs npm run build after npm run check (build passed locally first, no fix needed). New pages.yml: workflow_dispatch only, permissions contents read, pages write, id-token write; actions/configure-pages v6, upload-pages-artifact v5, deploy-pages v5 (latest majors read from GitHub releases); base path /qbasic-gorillas-port/ is passed as --base on the build command in that workflow only. No repo setting changed and Pages is not enabled; Pages on a private repo needs a paid plan.

### Minor readiness fixes (2026-11-29, issue #173)
- index.html title is qbasic-gorillas-port (no src/ test pins the old title; docs/reports still quote the old title as history). pages.yml: top-level permissions contents read only, pages write and id-token write on the deploy job (the build job's configure-pages step now runs without pages: write; the workflow is inert, so untested on GitHub). package.json engines node >=22, package-lock.json gained the matching engines line, .nvmrc 22. Dependabot not added (later PR). docs/dos/dosbox-x.mike.conf (122,592 bytes) deleted: git grep found it only in README and docs/dos/dosbox-x-settings.md, no script reads it.

### Dependabot, audit and dependency updates (2026-11-29, issue #175)
- npm audit before: 12 vulnerabilities (9 moderate, 1 high, 2 critical), all dev-only (`--omit=dev` was already 0). After: 0. In-range updates first (12 -> 6), then vitest 5.1.2 cleared the rest. vite 8.4.0 and plugin-react 6.3.0 followed. All 502 tests and every parity gate stayed green with no fixture or hash change; build passes.
- vitest 5 failed 6 long synchronous tests on its 5 s default timeout (vitest 2 did not enforce it); fixed with testTimeout 120 s in vite.config.ts, not by editing tests. engines.node raised to >=22.12 to match vite 8 / vitest 5.
- Skipped: eslint 10 (6 -> 4 errors from the new no-useless-assignment rule in src/sim/play-shot.ts, tools/dos/qbasic-line.mjs, raster-rules.mjs; fixing means touching sim code for lint) and typescript 7 (typescript-eslint throws that it does not support TS 7.0). Dependabot ignores those two majors.
- Dependabot alerts and security updates enabled with gh api (both 204).

### Pre-public docs and provenance fixes, PR A (2026-11-29, issue #183)
- Source: a read-only pre-public review of main at 20a8564 (the report is local, `evidence/compare/pre-public-review.md`, gitignored). Docs only; no `src/` change.
- NOTICE and the README credits now say the on-screen text (including the IBM copyright line), the tune strings and the sprite and banana DATA reproduce the original's (finding N-1).
- Removed the early prototype wording and the remark about running out of credits from this file, `RESUME.md` and `docs/reports/overnight-review.md`, in dated-correction style (D-2). The older entries that mention overnight or unattended runs are left as written.
- README: the first screen now has a plain sentence for readers who do not know QBasic, a measured claim instead of "pixel-perfect" and "every frame" (pixel-exact on 20 scripted matches and 645 recorded games; 5,384 of 5,426 stored real-QBasic banana positions bit-exact, the other 42 within 1 ULP), "sounds like" qualified as by ear, a keyboard and desktop note, and plain glosses for oracle, x87, ULP, coordinating session, Kiro Crew and agent session. The GitHub Pages steps moved to ARCHITECTURE.md ("Publishing a demo").
- README nav cut to Architecture, How it was built, Contributing and Project history. New `docs/project-history.md` links BUILD_LOG, RESUME, the reports index and the rest. The sections "How faithful is it?" and "Status, known deviations" moved verbatim to `docs/fidelity-and-status.md`; "Throws that stay above the screen", "Render target", "Comparing against the QB64 oracle", the campaign runner and "DOS comparison" moved to `docs/oracle-and-targets.md`. Long paragraphs were split at sentence ends; no fact was dropped. Links that named the old README sections were updated.
- CONTRIBUTING: outside contributors are exempt from the three-docs rule; new list "What you can change without the oracle files". CONTRIBUTING and AGENTS.md add an `Assisted-by:` trailer convention for AI-assisted commits (forward only, no history rewrite).
- Counts refreshed on 2026-11-29: 129 commits on main, 107 pull requests (101 merged), 77 issues (2 open).
- Left out on purpose: the owner chose not to add a first-person role sentence or a statement of why the project was built; nothing was invented.

### Pre-public code tidy, PR B (2026-11-29, issue #184)
- Source: the same pre-public review as PR A. All parity gates stayed green and no fixture or hash changed. `npm run check`: 46 files, 476 tests (was 47 files, 502): the 26 removed tests were the `step()` reducer, `effectiveAngleDeg`, `isGameOver`, the trajectory generator and the seed-matrix throw checks, which tested an engine the page never used.
- C-2: deleted `step()`, `finishThrow`, `ThrowOutcome`, `StepResult`, `effectiveAngleDeg`, `isGameOver` from `src/sim/game.ts`, the whole of `src/sim/trajectory.ts` (only `step()` used it) and its test, and the demos `src/demo/cli.ts`, `match.ts`, `ai-match.ts` with their `npm run demo`, `match` and `ai-match` scripts. `game.ts` keeps `createGame`, `startRound`, `nextRoundSeed`, `normalizeName`, `parseRounds`, `finalScores`, `timerSeed` and the `Move` type that `player.ts` imports; its header says so. The page's throw path (`doShot` in `play-shot.ts`) was not touched.
- C-5: removed PR and issue numbers and a commit hash from code comments; rewrote the `play-shot.ts` and `player.ts` headers.
- C-6: `eslint.config.js` now uses `defineConfig` from `eslint/config` with the plugin's `flat/recommended` set, limited to `*.ts` and `*.tsx`. `globals` is only a transitive dependency, so the globals list stays by hand (one list, fixed indentation).
- C-3: new `tsconfig.tools.json` (extends `tsconfig.json`; `tools/**/*.ts` and `vite.config.ts`); `npm run typecheck` runs both. It found two errors in `tools/dos/text-compare.ts` (a possibly undefined argument), fixed. ARCHITECTURE.md now names the three tool locations. `src/demo` and `src/tools` were not moved: it would touch every script, doc and oracle script that names them.
- C-9, N-2, D-4: `package.json` description no longer says "Pixel-perfect"; added `author`, `repository`, `homepage`, `bugs`, `keywords`. `.github/dependabot.yml` points to this file instead of a gitignored report.
- H-5: page title "QBasic Gorillas port" and `public/favicon.svg` (a hand-written yellow crescent on black).
- Item 17 (GIF): skipped. No encoder is installed (`convert.exe` on this host is the Windows disk tool) and a new dependency was not added.

### Pre-public review 2 fixes (issue #187)

- Source: evidence/compare/pre-public-review-2.md (local). Parity gates and fixtures unchanged.
- M-1/G-1: the lines saying the owner must write a role sentence and a reason were replaced by a statement that he left them out on purpose, in RESUME and in the PR B entry above. M-2/G-2: duplicated README fragment removed.
- F-1: research tags ([VS], [VW], the private research artifact) deleted from 11 source files; the original's line numbers were not looked up, since GORILLA.BAS is not in the clone.
- F-2: src/sim/rng.ts said real-QBasic RANDOMIZE was "assumed, not tested". `timer-seed-edges.test.ts` checks RND values after RANDOMIZE with single-precision TIMER values against real QBasic (qbasic-timer-edges.txt), so the comment now says that and that other seed types are unchecked. The README claim stands.
- F-3: CONTRIBUTING, AGENTS and README say src/sim has no DOM and no clock but imports pure helpers from src/render. No files moved.
- F-4/F-5: `randomPlayer` was used only by its tests and is deleted. The test that compared the aimer with it now checks the aimer's own hit rate (above 0.8; measured 12 hits in 13 throws on 4 seeds). player.test.ts runs in about 19 s, was 51 s. The comparison with a random baseline is gone. `npm run check`: 46 files, 474 tests (was 476).
- D-1, G-7, F-6, F-8: the longest paragraphs in RESUME and docs/oracle-and-targets.md were split at sentence ends (four in each file are still over 500 characters). "nothing installed here", the quoted old phrase and "Mike's repro" were reworded.

### Release 0.1.0 (2026-11-29, issue #189)
- CHANGELOG: [Unreleased] stamped as [0.1.0] - 2026-11-29 (the old 2026-11-28 baseline section and the Unreleased section are merged into one), fresh empty [Unreleased], compare and release links. `package.json` and the lockfile were already 0.1.0. The signed bare tag `0.1.0` and the GitHub release follow the merge of this PR.
- Repaired text damaged by PowerShell backtick escapes in earlier edits (`randomPlayer`, `rng.ts` in CHANGELOG; `randomPlayer`, `timer-seed-edges.test.ts`, `npm run check`, `tools/dos/` in BUILD_LOG).

### Hosted demo (2026-11-29, issue #191)
- Tag `0.1.0` and its GitHub release were made, then the Pages workflow was run (run 46319308419): the page, favicon and script load with HTTP 200 under `/qbasic-gorillas-port/`. README TL;DR now starts with the Play it link; README, RESUME, ARCHITECTURE, docs/how-it-was-built.md and the pages.yml comment no longer say Pages is off. Nobody played the hosted page in a browser during this check. (Correction 2026-11-30: Mike Sherman has since played the hosted page by hand under both `?target=qbasic` and `?target=qb64`; see the entry "SECURITY.md versions and demo played by hand" below.)

### README gameplay GIF (2026-11-29)
- `docs/images/gameplay.gif`: a whole short game played through the page's own `Flow` (qbasic target) by `src/demo/gif-frames-ui.ts`: names Alice and Bob, points and gravity prompts, then `throw 55 57` and `throw 45 70` on `round seed 2024` (the `b_sun` move file with throw 1 changed from 60 50 so the banana crosses the sun's face; found by a grid search through `runMatch`; port rendering only, no oracle capture, the move file is kept outside git). Keys are typed every 170 ms with a 450 ms pause after Enter (an assumption, the original waits for a human); the title screen and GorillaIntro are skipped. Play frames keep `Flow`'s pacing (throw 1 flight 7.4 s, throw 2 about 9.3 s); the play and text-screen frames are the ones `ui-frames` and PR #136 compare with the oracle, the key-by-key typing is not. 640x350, 258 frames, 26.0 s, 56 KB. `tools/make-readme-gif.ps1 -Ui -Match <move-file>` runs an external ffmpeg (palettegen full stats, paletteuse without dither); ffmpeg is not a dependency and `package.json` is unchanged. The GIF decodes to the same pixels as the source frames; 11 colours (the 10 EGA game colours plus black on the text screens), all present in the source. `src/demo/gif-frames.ts` (LiveMatch only, no UI) stays for plain clips.

### README layout (2026-11-29, issue #195)
- The gameplay GIF and its italic description moved to the top, directly under the intro line, and the GorillaIntro image ( 2-starring.png) moved into the screenshot grid as the second image (it was not in the grid before, so the grid now holds six and nothing was dropped). The GIF appears once. No code or image changed.

### Scorecard and PSScriptAnalyzer (2026-11-29, local branch ci/scorecard-psscriptanalyzer, not pushed)
- Baseline OpenSSF Scorecard 5.7.0 run against the public repo: 5.6 of 10. Weak checks: Pinned-Dependencies 2, SAST 1, Fuzzing 0, Branch-Protection 0, Code-Review 0, CII-Best-Practices 0, Maintained 0 (repo under 90 days old), Contributors 3. Token-Permissions was already 10.
- Changes: every action in ci.yml and pages.yml pinned to a commit SHA; new scorecard.yml and psscriptanalyzer.yml (both permissions: read-all at the top, write scopes on the job only); PSScriptAnalyzerSettings.psd1 excludes five style-only rules with reasons; two real findings fixed in 	ools/oracle. The detailed report is evidence/compare/scorecard-prep.md (local only).
### SECURITY.md versions and demo played by hand (2026-11-30, issue #199)
- SECURITY.md said the project is unversioned; it now lists the supported versions: 0.1.0 (latest release) and main, as in CHANGELOG.md. Mike Sherman played the hosted demo (https://mikesherman.github.io/qbasic-gorillas-port/) by hand under both ?target=qbasic and ?target=qb64 on 2026-11-30; this is a play-through, not a measured comparison. Updated: README (status table row), RESUME, CHANGELOG, docs/how-it-was-built.md, docs/fidelity-and-status.md. BUILD_LOG's 'Hosted demo' entry above got a dated correction. Older docs/reports entries that say no browser run was done (overnight-review, ui-merge-prep, timing-parity and others) are dated records of their own time and are left as written. Docs only; npm run lint run, full check not run.

### OpenSSF Best Practices badge (2026-11-30, issue #201)
- The project (bestpractices.dev project 17313) reached the passing level on 2026-11-30; its badge.json reads badge_level passing. README shows the badge next to the CI and Scorecard badges. The Scorecard baseline entry above (CII-Best-Practices 0) is the state before this. The form answers were drafted and filled in by Mike; the working notes (evidence/compare/bestpractices-form-fill.md) are local only and not committed. Docs only, no code change.

### Stability promise (2026-11-30, issue #203)
- Added docs/stability.md (what 1.x promises: same frames and results for a given target, seed and input; the ?target option and README keys; the page draws only what the original draws plus AI vs AI; npm ci, check, build, dev on the Node floor in package.json; signed tags and release files from 0.2.0. Not promised: src/ as a library, the Windows-only tools, touch, CGA, sound beyond checking by ear. A break means a major version and a changelog entry). SECURITY.md supported-versions rule reworded and linked to it. README (header link and docs list), CHANGELOG, docs/reports/README.md and RESUME updated. Based on the draft in the local evidence/compare/v1-readiness-review.md. Docs only, no src change; the wording is for Mike to review. Test counts unchanged (not re-run: docs only).

### Page metadata and @types/node (2026-11-30, issue #205)
- index.html gets a meta description, Open Graph tags (og:image is docs/images/02-starring.png on raw.githubusercontent.com, main; HEAD returned 200), twitter:card summary_large_image and a noscript line. The canvas in src/ui/OriginalUi.tsx gets role=img and aria-label. None of it draws with JS on. @types/node moved from ^26.6.6 to ^22.20.7 to match the engines floor (>=22.12). npm run check (46 files, 474 tests) and npm run build passed; no fixture or hash changed.


### Release workflow (2026-11-30, issue #207)
- Added .github/workflows/release.yml: tag push (bare semver) -> npm ci, check, build -> zip dist/ -> actions/attest-build-provenance (v4.2.2, pinned by SHA 4d101475) -> bundle copied to qbasic-gorillas-port-<tag>.sigstore.json -> gh release create --draft --verify-tag with short notes (first 8 CHANGELOG bullets, link, Verify). Top-level permissions read-all; only the release job has contents, id-token and attestations write. pages.yml also runs on release published. README Verify section and CONTRIBUTING maintainer steps added. Dependabot's github-actions entry (directory /) already covers the new file. Not run: the workflow itself (no tag pushed, no release made); the 0.2.0 rehearsal is the first run.

### Release 0.2.0 (2026-11-30, issue #209)
- CHANGELOG [Unreleased] stamped as [0.2.0] - 2026-11-30 with a fresh empty [Unreleased] and compare links; package.json and lockfile 0.1.0 -> 0.2.0; SECURITY.md supported versions now 0.2.0 and main (0.1.0 no longer supported). The signed tag and draft release (first run of release.yml) follow the merge; results go in the local evidence/compare/release-0.2.0.md. README unchanged (its Verify section already says from 0.2.0). Full check run once before the PR.

### Release workflow: dispatch for an existing release (2026-11-30, issue #211)
- release.yml gets workflow_dispatch with a required tag input: validates the name, requires the release to exist and not be a draft, checks out refs/tags/<tag>, runs check and build, zips, attests, and runs gh release upload --clobber. Release-notes and draft-creation steps run only on push. Checked: YAML parses (js-yaml), diff read. Not run: actionlint (Docker was down), and the dispatch itself (not to be run until the PR is merged). The attestation names main's workflow run, not the tag ref.

### Release 0.2.0 made, 0.1.0 files added (2026-11-30, issues #209, #211, #213)
- 0.2.0: PR #210, signed tag, release.yml run 46521260904, draft, Mike signed the zip and published at 22:00; gpg and gh attestation verify pass on the real asset. Pages on release failed first (github-pages environment only allowed main); Mike added a *.*.* tag rule and the failed deploy was re-run (run 46522587817), demo 200. 0.1.0: PR #212 added workflow_dispatch; run 46522915766 attached the zip and bundle, Mike added the .asc; tag 0.1.0 unchanged (4a672a0). Mike's first check failed because he verified GitHub's Source code (zip), same file name, a different file; README and CONTRIBUTING now say to use gh release download -p. Docs only.

### Demo page head says who built it (2026-12-06, issue #219)
- Chatbots given the demo URL saw an empty canvas page: Gemini missed that AI agents built the project and ChatGPT called it reverse engineering. index.html description and og:description now carry Mike's approved wording (source-level translation, written by AI coding agents in Kiro Crew under his direction, verified frame by frame against QB64 and real QBasic, repo address). The head gets rel=author (github.com/MikeSherman) and rel=code-repository (the repo; a microformats registered rel value, chosen over the unregistered "source"). The noscript line links the repo and docs/how-it-was-built.md. title, og:url, og:image and src/ unchanged. New src/ui/index-html.test.ts pins the text and links and that the body holds only noscript, the root div and the script (red before the change, green after). npm run check: 47 files, 478 tests; npm run build keeps the head. The live demo changes at the next release or a manual Pages run (pages.yml runs on release published or by hand).
### Browser tests in the pinned Playwright image (2026-12-08, issue #221)
- Option A of the browser-test research (Playwright Test in mcr.microsoft.com/playwright:v1.65.2-noble, pinned by digest; the spike and its reviews are local research notes, not committed). @playwright/test 1.65.2 exact. e2e/smoke.pw.ts: on qbasic and qb64, a fake clock fixes the round seed, names and one throw are typed, the canvas changes and every flight picture is a ui-frames frame (getImageData sha256 against e2e/make-expected.ts), in order, first to last; F, Alt+Enter, double-click and M draw nothing and toggle full screen; the AudioContext starts on the first key with the target's wave. e2e/oracle.pw.ts compares the canvas with the QB64 (t_timer_seed) and real-QBasic (a_crater) oracle frames, only with ORACLE_DIR. The page and src/ are unchanged.
- ci.yml: new job browser in the image (--init --ipc=host, TZ=UTC). pages.yml: the build job runs in the image, builds once with the Pages base, hashes dist/, runs the smoke with PW_BASE, re-hashes and cmp's, then configure-pages and upload; a red smoke stops the deploy, and the live site is never loaded. ci.yml check, browser and pages.yml take Node from .nvmrc (still 22; #223 moves it). e2e/check-image-pin.mjs fails when the image tag and the lock's @playwright/test differ (shown with a one-sided edit: exit 1). tsconfig.tools.json now covers e2e/ and playwright.config.ts; vitest still lists 47 files, none under e2e/.
- npm run test:browser:local (e2e/run-local.ps1 starts e2e/run-local.sh in one container, Node from a pinned node:22 copy): image-pin, npm ci, npm run check (47 files, 478 tests), the PR smoke (5 passed, 2 oracle skipped), eight negative controls each failing on its own message, the oracle mode with the main checkout's evidence/ (2 passed) and its extra-first control, and the base-path build (5 passed; 3 dist files, same sha256 before and after). 18 steps, 0 not met, 3 min 21 s, commit fd450e1; again 18 of 18 on e370c9a after CodeQL's two js/regex-injection alerts on e2e/report-check.mjs were fixed (plain substring alternatives, no RegExp built from arguments). Not shown: the workflows on GitHub before this PR's CI, the Pages job (it runs only on a release or by hand and was not dispatched), real-time pacing and sound.
- Item 4 of the #221 brief, added to the same PR (2026-12-08): (a) e2e/oracle.pw.ts now runs the 9 scripted matches the page's clock can seed, qbasic a_crater, b_sun, d_selfhit, e_offscreen, f_floor, h_p2_sun_lob, k_top_return, l_gravity5 and qb64 t_timer_seed (45 throws). Date is fixed at each round's instant (page.clock.setFixedTime) and the test waits for the next round's rN-open frame; no multi-round match qualifies, so that step has run for round 1 only. e2e/oracle-cases.ts and a coverage test pin the runnable set and write e2e-out/oracle-cannot-run.md (31 match/target pairs, all for a seed the target's TIMER never produces, p_x87_corners also for velocity above 360). Wiring the 7 new matches showed two test assumptions that were wrong (no picture failed to match a frame): the oracle capture has no off-top hold frames (and f_floor's has only every 4th banana step), and a throw's last frames can share one animation frame with the next prompt. Those frames now come from ui-frames --top (15 pictures over the 9 matches, counted per report), and a throw must reach the last frame held 20 ms or more (port timing, LiveMatch.throwShot and frameTimes). (b) @vitest/coverage-v8 5.1.2 and npm run test:coverage; CI job coverage writes the src/ figures to the job summary (tools/coverage-summary.mjs) and uploads coverage/, no threshold. Host run: lines 75.77%, branches 70.95%, functions 80.96%, statements 73.97%, 47 files and 478 tests, 253 s (npm run check unchanged). (c) e2e/check-dist-hooks.mjs fails a dist/ that contains NEG_CONTROL, VITE_NEG_CONTROL, ORACLE_DIR, PW_BASE, __ctx, __osc or neg-extra-first; it runs after each build in the browser job, the Pages build and test:browser:local. Red first: with a window.__osc and NEG_CONTROL hook appended to src/main.tsx (never committed) it exited 1 naming the bundle; with src/main.tsx restored it exited 0. npm run test:browser:local: 20 steps, 0 not met (oracle 10 passed in 346 s), 8 min 35 s. Nothing under src/ changes.

### Dependabot updates checked by the browser tests (2026-12-08, milestone 0.3.0)
- Each PR rebased on main after #230, then CI (check, coverage, browser) and locally npm run check and npm run test:browser:local (Node 22 from .nvmrc, main checkout's evidence/) before the squash merge. #217 (@types/node 26) stays open for #223: @types/node follows the engines floor (#205).
- #215 actions/setup-node 7.1.0 -> 7.2.0 (SHA pin 8fccf151 and version comment, all five uses in ci.yml, pages.yml, release.yml). Local: check 47 files, 478 tests; browser 20 steps, 0 not met (oracle 10 passed). CI check, coverage, browser pass.
- #216 vite 8.4.0 -> 8.4.1 (devDependency and lockfile only). Local: check 47 files, 478 tests; browser 20 steps, 0 not met (oracle 10 passed). CI check, coverage, browser pass.
- #218 @vitejs/plugin-react 6.3.0 -> 6.3.1 (devDependency and lockfile only). Local: check 47 files, 478 tests; browser 20 steps, 0 not met (oracle 10 passed). CI check, coverage, browser pass.
- #222 minimatch 11.0.9 -> 11.0.12 (transitive, lockfile only; Dependabot moved it from 11.0.10 on rebase). Fixes the low Dependabot alert 17 (proto key in minimatch's shared matcher cache, patched in 11.0.10). Local: check 47 files, 478 tests; browser 20 steps, 0 not met (oracle 10 passed). CI check, coverage, browser pass.

### Release 0.3.0 (2026-12-09, issue #231)
- Mike chose 0.3.0 (minor: new tests and CI jobs, no change to play). CHANGELOG [Unreleased] stamped as [0.3.0] - 2026-12-09 with a fresh empty [Unreleased] and compare links; it now also lists the browser tests and coverage job (#221) and the Dependabot updates (#215, #216, #218, #222), which had no CHANGELOG lines. package.json and lockfile 0.2.0 -> 0.3.0 (edited by hand: the lockfile's two root version fields). SECURITY.md supported versions now 0.3.0 and main (0.2.0 and 0.1.0 no longer supported). README unchanged (its Verify section is not version-specific). Milestone 0.3.0 had 0 open before issue #231. The signed tag, draft, .asc and publish follow the merge; publishing runs pages.yml with the pre-upload browser smoke for the first time. Docs only; CI runs the checks.

### Node 26 (2026-12-09, issue #223, milestone 0.4.0)
- engines.node >=22.12 -> >=26 (Node 26 is the Active LTS line; >=26 rather than a minor floor because no dependency needs more than >=22.12, so any 26.x works), .nvmrc 22 -> 26, @types/node ^22.20.7 -> ^26.6.11 (undici-types 6.21.0 -> 8.9.0 in the lockfile; supersedes Dependabot #217). ci.yml, pages.yml and release.yml already read .nvmrc (#221), so no workflow line changes; ARCHITECTURE.md already says "Node from .nvmrc". Docs: AGENTS.md, CONTRIBUTING.md, README.md (two places), RESUME.md, docs/stability.md, a CHANGELOG [Unreleased] Changed line (a support change under docs/stability.md). Nothing under src/ and no parity fixture changes.
- First end-to-end test case for the browser tests. npm run test:browser:local on main bcb90a5 (node:22 pinned image, v22.23.5, npm 10.9.9) and on the branch (node:26 pinned image, v26.13.1, npm 11.20.0): 20 steps each, 0 not met, every step the same result and note (check 47 files, 478 tests; pr and postdeploy 6 passed, 9 skipped; oracle 10 passed; every negative control failing on its own message). dist-before.sha256 byte-identical (index-CCD5hltE.js d4430e88...921b1d, favicon.svg e9de81e0...57c08d, index.html d27eb21a...61a891). The one difference is the npm-ci note, 1 warn line -> 5: npm 11 adds "1 package has install scripts not yet covered by allowScripts: esbuild@0.28.2 (postinstall: node install.js)". esbuild still works (same bytes); `npm install-scripts approve esbuild` is the fix if a later npm blocks it. Both runs also print npm warn deprecated eslint@9.39.5.
- Host, Node 26.13.1 / npm 11.20.0 via mise exec node@26.13.1 (mise's 26.14.0 install has no npm, so it was not used): npm ci (175 packages, the same esbuild and eslint warnings), npm run check (47 files, 478 tests, every gate green), base-path build with the same three sha256 as both container runs.

### Release 0.4.0 (2026-12-09, issue #234)
- Mike chose 0.4.0: raising the Node floor to 26 is a support change under docs/stability.md, and in 0.x the minor number carries it. CHANGELOG [Unreleased] stamped as [0.4.0] - 2026-12-09 with a fresh empty [Unreleased] and compare links; the section says Node 26 is the minimum and Node 22 and older are no longer supported. package.json and lockfile 0.3.0 -> 0.4.0 (edited by hand: the lockfile's two root version fields). SECURITY.md supported versions now 0.4.0 and main (0.3.0, 0.2.0 and 0.1.0 no longer supported). README unchanged (it already says Node 26 or newer, and its Verify section is not version-specific). Milestone 0.4.0 had 0 open before issue #234. Main CI (check, coverage, browser), CodeQL and Scorecard were green on fa3d03d. The signed tag, draft, .asc and publish follow the merge. Docs only; CI runs the checks.

### Lint skips gitignored local folders, esbuild install script approved (2026-12-09, issue #236)
- Mike's own `npm run check` on main ef820d9 (Node 26, npm 11) failed lint with 192 errors, all in gitignored local files under `evidence/` (for example `evidence/compare/sound-waveform/compare.mjs`, `evidence/dos/play-r4/*.mjs`). CI was green only because a clone has no `evidence/`. `eslint.config.js` now ignores every folder in `.gitignore` (`node_modules/`, `dist/`, `coverage/`, `.vscode/`, `.idea/`, `qb64/`, `evidence/`, `e2e-out/`, `test-results/`). New `tools/lint-ignores.test.ts` reads the folder lines of `.gitignore` and asserts ESLint's `isPathIgnored` is true for `x.mjs`, `x.js` and `nested/x.ts` under each; before the fix 5 of its 10 tests failed (`.vscode/`, `.idea/`, `evidence/`, `e2e-out/`, `test-results/`).
- `package.json` gains `"allowScripts": { "esbuild": true }`, written by `npm install-scripts approve esbuild --no-allow-scripts-pin`. npm 11's docs (`npm help install-scripts`) say name-only entries allow any future version, while the default pinned form (`esbuild@0.28.2`) would stop covering esbuild after the next Dependabot bump. `npm ci` no longer prints the install-scripts warning.
- Worktree, Node 26.14.0 / npm 11.21.3 via mise: with a throwaway `evidence/lint-probe.mjs` (uses `console`, `process` and an undefined name) `npm run check` passed (48 files, 488 tests); probe deleted; `npm run build` passed. Nothing under `src/` and no parity fixture changes. Mike made this fix release 0.4.1 (milestone 0.4.1 on #236 and PR #237); CHANGELOG has a Fixed line under [Unreleased], and the release stamp and version bump are a later step.

### Stale docs and claims brought up to date (2026-12-09, issue #239, milestone 0.4.1)
- README TL;DR: the old "How close" bullet put frame equality and full-game equality in one sentence. It is now two bullets. Frames: 0 differing pixels in every frame of the 20 scripted matches (8,785 QB64 and 10,019 real-QBasic frames, from the drift gates) and of the 645 campaign games (486 QB64 + 159 real QBasic, `docs/campaigns/README.md`). Banana positions, compared as exact bits: bit-exact against QB64 in the scripted matches and the 486 games (campaign 1 at ban-every 2); 5,384 of 5,426 stored real-QBasic positions bit-exact and 42 within 1 ULP; the 159 real-QBasic games ran before #148 and every one differed in banana or impact bits, at most 2.3e-4 px and no pixel (`docs/reports/qbasic-whole-game-campaign.md`), not re-run. The `package.json` description now says only the frame claim.
- `docs/how-it-was-built.md`: the CI paragraph lists the three ci.yml jobs (`check`, `coverage`, `browser`) and the other workflows; a dated re-read at main 8655da1: 134 PRs (127 merged, none open), 105 issues (8 open), 155 commits, all 155 `verified: true` by `gh api .../commits/<sha>` one by one, 22 with an `Assisted-by: Kiro Crew` trailer. The 2026-11-29 reads stay as dated history.
- `RESUME.md`: the 0.1.0, 0.3.0 and 0.4.0 bullets say they were published (`gh release list`: 0.1.0 2026-11-29 22:42, 0.3.0 2026-12-09 01:13, 0.4.0 07:57 UTC) instead of "follow the merge"; the demo page head bullet names the Pages run that deployed it (48203002556); "Next in the v1 list: the release workflow PR" and "First real run is the 0.2.0 rehearsal" are gone; counts refreshed; TL;DR bullet count is five.
- `BUILD_LOG.md`: the Quick start ran `npm run demo`, deleted in issue #184. It now runs `npm ci`, `npm test`, `npm run snapshot -- 2024` and `npm run check`, with a dated note. The S3 history entry that lists `npm run demo`, `match` and `ai-match` keeps its text and gains a one-line note.
- Not changed: the OpenSSF Best Practices entry (bestpractices.dev project 17313) still says `test_most` Unmet, no coverage tool; only Mike can edit it, and the PR body has the replacement text. No `src/`, fixture or workflow change.
- Worktree, Node 26.14.0 via mise: `npm run check` passed (48 files, 488 tests).

### ESLint 10 (2026-12-09, issue #238, milestone 0.4.1)
- Closes the eslint 10 deferral from "Dependabot, audit and dependency updates" (issue #175). ESLint 9 has been end of life since 2026-08-06 and `npm ci` printed `npm warn deprecated eslint@9.39.5`. eslint ^9.17.0 -> ^10.16.0. `@eslint/js` ^10.0.1 is now a declared devDependency: eslint 10 no longer depends on it and `eslint.config.js` imports it (on eslint 9 it came in only as eslint's own dependency). typescript-eslint stays at 8.74.0 (its peer range already includes `^10.0.0`). typescript 7 stays held back. `eslint.config.js` needed no change: it is already flat config at the repo root, and none of the migration guide's user-facing breaking changes (config lookup from the linted file's folder, `eslint-env` comments, radix options, `no-shadow-restricted-names`, Node floor 20.19) needs a change here.
- Lint errors: eslint 9 on main 8655da1, 0. eslint 10 before fixes, 4, all `no-useless-assignment` (new in `eslint:recommended`): `src/render/sun.ts` 61, `src/sim/play-shot.ts` 323, `tools/dos/qbasic-line.mjs` 8, `tools/dos/raster-rules.mjs` 19. After, 0. None mirrors a GORILLA.BAS line, so none got an `eslint-disable`; every fix is mechanical. sun.ts and qbasic-line.mjs: the endpoint swap of the real-QBasic LINE model no longer writes `x1`, which nothing reads after it (sun.ts then makes `x1` a `const` for `prefer-const`). play-shot.ts: the port-only off-top cap (`OFFTOP_MAX_STEPS`) breaks out of the flight loop without first setting `onScreen = false`, which nothing after the loop read. raster-rules.mjs: the same swap fix, and a second swap `if (x0 > x1)` inside the `dx >= dy` branch was removed because it could never fire after the first.
- `.github/dependabot.yml` no longer ignores eslint majors; the typescript ignore stays, with its comment updated.
- Worktree, Node 26.14.0 / npm 11.21.3 via mise: `npm ci` (157 packages, no deprecation warning), `npm run check` (48 files, 488 tests, every parity gate green, no fixture or hash changed), `npm run build`. `npm run test:browser:local` with `-Evidence` (the main checkout's `evidence/`, read-only) ran once, on 7ee9a02 (the branch before its rebase onto 98da3d2, which changed only docs and the `package.json` description): 0 steps not met, oracle mode 10 passed and 0 skipped, pr and postdeploy 6 passed and 9 skipped (the oracle tests, which need `ORACLE_DIR`), every negative control failing on its own message. Per-mode counts are in the PR body.

### Rules that turn a check red (2026-12-09, issue #242, milestone 0.4.1)
- Three rules in `AGENTS.md` were prose only. Now: (1) `eslint.config.js` bans, in `src/sim/**/*.ts` and `src/render/**/*.ts` (test files exempt), the globals `Date`, `performance`, `setTimeout`, `setInterval`, `setImmediate`, the clear and microtask calls, `requestAnimationFrame`, `cancelAnimationFrame`, `window`, `document`, `navigator`, `globalThis`, `self`, `crypto`, `fetch`, `localStorage`, `sessionStorage`, `process` (`no-restricted-globals`), `Math.random` (`no-restricted-properties`), and imports of `ui`, `audio`, `demo`, `tools`, `node:*` and React (`no-restricted-imports`). A grep of both folders on 00000f5 found no DOM or canvas type in use (drawing goes into plain pixel buffers), so the same list covers both. The one clock read, `timerSeed(now = new Date())` in `src/sim/game.ts`, keeps `Date` through a config block for that file only; no `src/` file changed. (2) `.github/workflows/fixture-guard.yml` pipes `git diff --name-only --no-renames HEAD^1 HEAD` of the PR merge commit into `tools/check-fixture-change.mjs`, which fails when `src/**/__fixtures__/**`, `tools/dos/fixtures/**` or a gate test (`oracle-frame-gate`, `midgame-oracle-gate`, `dos-gate`, `qbasic-banana`, `timer-seed-edges`, `timer-seed-qb64-edges`) changed and the PR lacks the label `fixture-change`. Own workflow with `labeled`/`unlabeled` triggers, so the label re-runs only this check; it is not in the `main` ruleset's required checks (that is Mike's setting). (3) `AGENTS.md` "What turns red when a rule is broken": each load-bearing rule and its check, read against the live `main` ruleset (required checks `check` and `browser`, signatures, squash only, linear history, up-to-date branch, CodeQL), or "nothing".
- Test first. `tools/lint-determinism.test.ts` (34 tests: each ban on a probe in both folders, clean code passes, the `game.ts` exception, tests and `src/ui` not covered) and `tools/check-fixture-change.test.ts` (13 tests) ran before the config and script existed: 43 of 47 failed. After: all pass. Throwaway violations appended to `src/sim/rng.ts` (`Math.random()`, `Date.now()`), `src/render/sun.ts` (`document`), `src/sim/collision.ts` (import of `../ui/flow.ts`) and `src/sim/game.ts` (`performance.now()`): `eslint` exit 1 with 5 errors, one per violation; files restored with `git checkout`. The guard on a fixture name: exit 1 without the label, 0 with it; on this branch's own diff: exit 0.
- Worktree, Node 26.14.0 via mise: `npm run check` 50 files, 535 tests. The browser-test run on the final commit is in the PR body.

### Release 0.4.1 (2026-12-09, issue #244)
- Mike chose 0.4.1, a patch: the release holds tooling and docs only (ESLint 10, #238; the determinism lint bans and the `fixture-guard` workflow, #242; the lint-ignore and esbuild install-script fix, #236; the docs refresh, #239). No change to play or frames: the four `src/` edits in #238 are mechanical `no-useless-assignment` fixes and every parity gate gives the same result. CHANGELOG [Unreleased] stamped as [0.4.1] - 2026-12-09 with a fresh empty [Unreleased] and compare links. package.json and lockfile 0.4.0 -> 0.4.1 (the lockfile's two root version fields, by hand). SECURITY.md supported versions now 0.4.1 and main (0.4.0 and older no longer supported). README unchanged (its Verify section is not version-specific). Milestone 0.4.1 had 0 open (8 closed) before issue #244. Main CI (check, coverage, browser), CodeQL and Scorecard were green on fdfc7d1. The signed tag, draft, .asc and publish follow the merge. Docs only; CI runs the checks.

### Agent instructions split by topic; `.exe` ignored (2026-12-09, issue #246, milestone 0.4.1)
- `AGENTS.md` went from 169 lines to a short root file: setup, the gate (`npm run check` and `npm run build` before the PR), and the table of each rule and what turns red, read against the live `main` ruleset (required checks `check`, `browser` and `fixture-guard`, strict; signatures; squash only; linear history; CodeQL; no bypass actors). The details moved to `docs/agents/`: `git-workflow.md`, `docs-before-merge.md`, `testing.md`, `parity-gates.md`, `oracle-tooling.md`, `typescript-conventions.md`, `powershell.md`.
- Rules corrected or stated: `fixture-guard` is a required check (the old text said it was not); a pushed branch is brought up to date with `gh pr update-branch` (never `--rebase`) or a merge of `origin/main`, and rebasing is allowed only before the first push, since the old "rebase before the merge" needed a force-push; the maintainer merges changes to the supported Node version, releases, `LICENSE` and repository settings; browsers have no pinned version ("supported browsers" = current Chrome, Firefox and Safari; CI tests Chromium only, `playwright.config.ts` has one `chromium` project); outside contributors need not sign; `npm ci` only; `src/demo/dos-gate.test.ts` is in the gate list, and a PR that improves the qbasic target may lower the DOS ratchet baseline with the `fixture-change` label.
- `.gitignore` gains `QBASIC.EXE` and `*.exe` (by name too: `*.exe` does not match upper case on a case-sensitive file system); no `.exe` was tracked. README "Credits and licence" already said `QBASIC.EXE` is gitignored; now it is.
- Same rules brought into line in README "Conventions", the PR template gate list, RESUME "Rules", CONTRIBUTING (signing, force-push), the `fixture-guard.yml` comment and the `tools/check-fixture-change.mjs` comment and failure message (its test checks file names and the label, not the wording). `docs/stability.md` "How a break is handled" says the same exception for the DOS ratchet baseline. Links that cited `AGENTS.md` sections (ARCHITECTURE.md "Tests and gates", `docs/how-it-was-built.md`, `tools/lint-determinism.test.ts`) point at the new files; a script checked every relative link and anchor in the changed Markdown: 0 broken.
- Added to the stamped CHANGELOG [0.4.1] section before the tag, on the maintainer's call; package.json stays 0.4.1. No `src/` change. Worktree with `npm ci`, Node 26.14.0: `npm run check` 50 files, 535 tests; `npm run build` passed.

### RESUME.md retired (2026-12-09, issue #248, milestone 0.4.2)
- `RESUME.md` was the cold-start guide of the initial build: state, rules and resume steps. The rules are now in `AGENTS.md` and `docs/agents/`, the state in the issues, milestones and this log, so it repeated them, went stale and had to be touched by every PR. Every section and bullet was mapped to the file and line that already holds it, or moved, or deleted with a reason; the table is in the PR body.
- Moved: the cold-start steps (fetch, worktree, `npm ci` and `npm run check`, oracle prerequisites, picking the next issue), the 30 s hung-command rule and "write only to this repository" into a new "Starting work" section of `docs/agents/git-workflow.md`, with a note there that a clone from before the 2026-11-29 re-sign must be realigned; the `DEFAULT_TARGET` switch, re-capturing old `.attr` files and the DOSBox-X conf rule into `docs/agents/oracle-tooling.md`; "CI cannot run the oracle" into `docs/agents/testing.md`; the screenshot and count refresh rules into `docs/agents/docs-before-merge.md`; tiled PAINT and negative angles not implemented into `docs/oracle-and-targets.md`. RESUME said only `target.test` default assertions change with `DEFAULT_TARGET`; that file is `src/render/target.test.ts`, and `src/audio/audio.test.ts` and `src/ui/page-audio.test.ts` also assert the default, so the moved line names all three.
- Deleted: the lines about the agent tool's own session records, the merged-PR trail (the timeline above and `gh pr list --state merged` hold it) and the dated state bullets, each of which has its own entry in this log.
- References fixed: `AGENTS.md`, `CONTRIBUTING.md`, `README.md` (pitch, project layout, conventions), the PR template, `docs/agents/docs-before-merge.md` (the rule now covers `README.md` and `BUILD_LOG.md`), `docs/project-history.md`, `docs/how-it-was-built.md` (the G9 and issue #147 links now point at this log) and `docs/reports/README.md`. Earlier entries in this log and `CHANGELOG.md`, the superseded reports and `resign-sha-map.tsv` still name `RESUME.md` as dated history. No test or script read the file. Nothing under `src/`, `e2e/` or `.github/workflows/` changed.
- Worktree with `npm ci`, Node 26.14.0: `npm run check` 50 files, 535 tests; `npm run build` passed; a script checked every relative link and anchor in the changed Markdown: 0 broken.

### Browser tests for full games (2026-12-16, issue #224, milestone 0.4.2)
- New `e2e/games.pw.ts`, on `qbasic` and `qb64`. `game`: Alice and Bob play to 2 points (45/50 miss, 10/10 hit on the thrower, 60/60 miss, 10/10 again: GAME OVER 2-0), any key, "play again?" answered y, the setup typed again, a 1-point match (10/10: GAME OVER 0-1), any key, answered n, the intro. `ai`: Tab at the intro, the AI vs AI first round up to its hit (the AI hit on its first throw at this instant, as it did at 78 of 80 tries: 40 instants a second apart on each target).
- Expected pictures come from the page's own `Flow`, run headless on the same scripts (`e2e/games.ts`, `e2e/game-twin.ts`, written by `e2e/make-expected.ts` to `e2e-out/expected-games-<target>.json`): 16 ms steps, a dirty `Flow` painted after each step with the text or game palette, `Date` fixed at each script instant so every round's seed is `timerSeed` of a known instant (round 2 reads the clock at the Enter of the throw that ended round 1). No fixture or hash is committed; the expectations are rebuilt on every run.
- Checks: every throw shows the headless pictures in order, from the first to the last, then the same next screen; each text screen starts on the headless first picture and keeps its order. On the host (macOS, project-local Chromium) every segment matched exactly: for example qbasic match 1 had 20, 21, 89 and 21 flight pictures and qb64 78, 21, 122 and 21, each equal in count to the headless run; the AI round 107 pictures on both targets. Run time of the four new tests: about 9 s.
- `e2e/game-twin.test.ts` (vitest, in `check`, 3 tests): every board picture of match 1's flights equals the `ui-frames --top` frame of the same name on both targets, round 2 has its own seed, and a throw that does not end as the script says is refused.
- Negative controls added to `e2e/run-local.sh`, each run on the host and failing on its own message only: `game-seed` (round 2 gets round 1's seed: "match 1 round 1 throw 2: the next picture is the headless next screen"), `gameover-first`, `again-y` and `again-n` (Y and N, which the original ignores), `ai-mid`.
- Found on the way: `e2e/oracle.pw.ts` moves the clock for the next round after typing the throw that ends a round, but the page reads the clock at that Enter. No multi-round match runs in the oracle mode today, so no result is affected.
- Host run on macOS, Node 26.15.0: `npm run check` 51 files, 538 tests; `npm run build`; `npm run test:browser` 10 passed, 9 skipped (oracle, no `ORACLE_DIR`); the four new tests also passed on the Pages base-path build (`PW_BASE=/qbasic-gorillas-port/`). No `src/` change.

### Browser-test runner and README GIF script in Node (2026-12-22, issue #270, milestone 0.4.2)
- `e2e/run-local.ps1` is now `e2e/run-local.mjs` (`npm run test:browser:local`): on a macOS or Linux host it runs `e2e/run-local.sh` directly (temporary copy of the repo, host Node checked against `.nvmrc`, Playwright's own browsers); with `--docker`, and always on a Windows host, it starts the same pinned image with the same `docker run` arguments, node image digests and exit codes as the `.ps1` (2 for a missing precondition, 3 for a Node major mismatch). On a Windows host `--host` is refused. Without Docker it exits 2 with "Docker is not installed" or "Docker is not running", not a crash. Flags are now `--docker`, `--host`, `--out`, `--evidence`. `e2e/run-local.sh` gained `SRC`, `OUT`, `WORK`, `EVIDENCE` overrides and macOS-safe `date`, `sha256sum`, `sed` and `xargs` calls.
- `playwright.config.ts` sets `TZ=UTC`, so `npm run test:browser` passes on this Mac with no `TZ` in the shell (before: `e2e/oracle.pw.ts` threw "run with TZ=UTC", 1 failed, 9 passed). It sets it unconditionally, not with `??=`: a shell that already has another zone (tested with `America/New_York`) would otherwise still fail.
- `tools/make-readme-gif.ps1` is now `tools/make-readme-gif.mjs` (`--match`, `--out`, `--ffmpeg`, `--ui`): the same frame scripts (`src/demo/gif-frames(-ui).ts`) and the same two ffmpeg calls; it runs the tsx CLI under the current Node (no `npx.cmd`) and uses `os.tmpdir()`. A test compares its PNG frames and `frames.txt` byte for byte with the generator run by hand and checks the two ffmpeg argument lists against a stub; ffmpeg is not installed here, so the GIF itself was not rebuilt.
- `e2e/check-image-pin.mjs` checks `e2e/run-local.mjs` instead of the `.ps1`. Tests: `e2e/run-local.test.ts` (route choice for `darwin`, `linux`, `win32`, the Docker arguments, the no-Docker exit) and `tools/make-readme-gif.test.ts`.
- Mac host, Node 26.15.0: `npm run check` 53 files, 549 tests; `npm run build`; `npm run test:browser` with `TZ` unset and with `TZ=America/New_York`: 10 passed, 9 skipped (oracle); `npm run test:browser:local` on the host with no `TZ`: every step met its expectation (exit 0; the two oracle steps skipped, no `evidence/`); with `--docker`, exit 2 "Docker is not installed" (no Docker on this Mac). No `src/` change. Fixtures and hashes untouched.

### Node patch builders and `tools/lib` (2026-12-22, issue #269)
- First step of moving the 21 PowerShell tools to Node (plan: four builders, then QB64 side, DOS side, campaign, e2e, wording). Added only: `tools/lib/` (paths, text I/O, patch engine `BasPatch`, process with time-limit kill, scratch folders, free memory, locators) and `make-oracle.mjs`, `make-match-oracle.mjs`, `make-dos-oracle.mjs`, `make-text-oracle.mjs`. The four `.ps1` builders stay; their callers still use them.
- Bytes: body lines CRLF, tail untouched (the PowerShell here-string kept the `.ps1` file's mixed line endings), one CRLF last. Tails are byte-exact templates (`tools/*/templates/*.tpl`, `-text` in `.gitattributes`).
- Proof: from the real `GORILLA.BAS`, `node tools/lib/check-golden.mjs` gives the Windows hashes for match, DOS, TEXT and TEXT2 and the current `make-oracle.ps1` hash for the oracle file (the Windows `GORILLA_oracle.BAS` is older than #55). CI cannot do that, so the committed tests use a synthetic source (46 pattern lines, no text of the original) and the five hashes pwsh wrote from it.
- CI job `tools-os` (windows-latest, macos-latest, `npx vitest run tools`) is advisory until the maintainer adds it to the ruleset. No `src/` change, no fixture or hash changed.

### Node DOS tools (2026-12-22, issue #274)
- Second step of moving the PowerShell tools to Node (after #269). New: `tools/dos/run-dos.mjs`, `run-dos-oracle.mjs`, `run-probes.mjs`, `run-qb64.mjs` on `tools/lib`. Removed: `run-probes.ps1`, `run-qb64.ps1`, `make-text-oracle.ps1`, plus `scan-dosbox-mem.ps1` (Win32 memory reader, used once; not ported) and its two probes `wait.bas` and `verscan.bas`. `run-dos-oracle.mjs` calls `makeDosOracle()` and `runDos()` as functions, not as child processes.
- Tests: `tools/dos/run-dos.test.mjs`, 14 tests with stub emulators (Node scripts that write the files DOSBox-X, QBasic and QB64 write): CRLF inputs, `run.conf` text, copy rules, `ERROR.TXT`, timeout kill, compile failure, hang, missing marker, move-file handling. A folder name with a space is used. They run in the `tools-os` job on Windows and macOS.
- Proof on macOS (Apple M6, Node 26.15.0, DOSBox-X 2026.12.01 arm64, Homebrew): `node tools/dos/run-dos-oracle.mjs --match a_crater` took 10 s and gave 374 `.attr` frames whose SHA-256 equal the Windows frames in `evidence/dos/frames` (0 differ). The floats, rnd and round probes through `run-dos.mjs` are byte-equal to the Windows `*.qbasic.txt`. `run-qb64.mjs` with the x86_64 QB64 build (Rosetta) gave a `RND.qb64.txt` equal to the Windows file. Outputs went to a scratch folder; the main checkout was only read.
- Not ported or not checked: the DOSBox-X window is not minimised on macOS or Linux; the Windows run of the Node tools is covered by the stubs only (no Windows emulator run). `run-dos.ps1`, `run-dos-oracle.ps1` and `make-dos-oracle.ps1` are kept unchanged because `tools/campaign/run-campaign.ps1` calls them; the campaign PR (D) deletes them with it.

### Node QB64 oracle scripts (2026-12-22, issue #273)
- Second step of moving the PowerShell tools to Node (after #269). `tools/oracle/capture.mjs`, `capture-match.mjs`, `verify.mjs`, `run-edge.mjs` and `run-endless.mjs` replace the `.ps1` of the same names; `sidebyside.ps1` became a call of `tools/dos/side-by-side.mjs` from `capture.mjs`; `make-oracle.ps1` is deleted (its `.mjs` came with #269). `capture-match.ps1` and `make-match-oracle.ps1` are kept, because `tools/campaign/run-campaign.ps1` still calls them; the campaign PR deletes all three together. Shared steps (build the `.BAS` if stale, compile with QB64, run in a scratch folder) are in `tools/oracle/oracle-common.mjs`; `attr-to-png.mjs` exports `attrToPng` and `convertMatch` so the capture scripts make PNGs without System.Drawing.
- Tests first: `tools/oracle/oracle.test.mjs` (26 tests) runs every script against a stub QB64 (`testdata/stub-oracle-exe.mjs` writes the files the real exe writes), with a root folder that has a space in its name. They need no QB64 and no `GORILLA.BAS`, so they run in the `tools-os` job on Windows and macOS too.
- Proof on the Mac, QB64 V2.1 built x86_64 (Rosetta) with x87 sin/cos, original `GORILLA.BAS` read from the main checkout, output in a worktree: `GORILLA_match.BAS` sha256 `fd32e467...` (the Windows file); `capture-match.mjs --match a_crater` wrote 374 frames in 3.4 s, and all 374 `.attr`, `oracle-a_crater-events.json` and `oracle-a_crater.pal` are byte-identical to the Windows capture; `capture.mjs --seed 2024` gave identical `.attr`, `.pal` and `.json`; `verify.mjs` passed. The arm64 QB64 and the plain x86_64 build differ from Windows (frames and banana hex): the README table says which to use.
- Not done here: the campaign runner still uses `capture-match.ps1` (see above); `src/tools/compare.ts` and two `src` test comments still name `capture.ps1` and `run-edge.ps1` (`src/` is not touched). No `src/` change, no fixture or hash changed.

### Node campaign runner (2026-12-23, issue #277)
- Fourth step of moving the PowerShell tools to Node (after #269, #273, #274; #270 is separate). `tools/campaign/run-campaign.mjs` exports `runCampaign(opts, deps)`; the CLI spawns `tools/oracle/capture-match.mjs` (qb64) or `tools/dos/run-dos-oracle.mjs` (qbasic) with `--move-file`, and tsx for `gen-matches`, `match-frames` and `compare` (no `npm.cmd`). `banana-hex.mjs --regen` holds the regenerate loop of `banana-hex.ps1`.
- Tests first: `tools/campaign/run-campaign.test.ts`, 13 tests with injected deps and the real `summarize.mjs`: the 10 Pester cases, a port-error case, a root path with a space, and per-platform free memory from canned `vm_stat` and `/proc/meminfo` text. The 30 s memory wait uses an injected `sleep`, so they run in milliseconds and are part of `npm test` and `check`.
- Deleted: `run-campaign.ps1`, `run-campaign.Tests.ps1`, `test-stubs/`, `banana-hex.ps1`, and the five `.ps1` that #273 and #275 kept for the campaign (`capture-match`, `make-match-oracle`, `run-dos-oracle`, `make-dos-oracle`, `run-dos`). `npm run test:runner` is removed. `git ls-files '*.ps1'` is empty; no script calls a deleted file.
- Proof on the Mac (Node 26.15.0, DOSBox-X 2026.12.01): `node tools/campaign/run-campaign.mjs --seed 1 --count 1 --target qbasic` played `cg1_001` in 17 s: 574 frames, all 574 at 0 px; status `diverged` only from 3 banana events differing by 1 ULP in y (the known qbasic result, `docs/campaigns/README.md`). The qb64 target was not run (needs the x87 QB64 build).
- Left for PR F: `AGENTS.md`, `ARCHITECTURE.md`, the PSScriptAnalyzer workflow, `docs/agents/powershell.md`. `README.md` and `CONTRIBUTING.md` changed only where they named `test:runner`.

### Drop PowerShell (2026-12-23, issue #279)
- Last step of moving the PowerShell tools to Node (after #269, #270, #273, #274, #277). `git ls-files '*.ps1' '*.psd1'` was down to `PSScriptAnalyzerSettings.psd1`; it is deleted with `.github/workflows/psscriptanalyzer.yml` (not a required check; the ruleset requires `check`, `browser` and `fixture-guard`) and `docs/agents/powershell.md`.
- Test first: `tools/no-powershell.test.ts` fails if `git ls-files` lists a `.ps1` or `.psd1` file. It failed on the settings file before the delete and passes after.
- Docs reworded for Node tools on macOS, Linux and Windows: AGENTS.md, README.md, ARCHITECTURE.md, CONTRIBUTING.md (release-signing block kept, now shell-neutral), SECURITY.md, `docs/agents/{git-workflow,oracle-tooling,testing}.md`, `docs/oracle-and-targets.md`, `docs/how-it-was-built.md`, `docs/campaigns/README.md`. `oracle-tooling.md` has a new "QB64 on macOS" section (x86_64 under Rosetta with the x87 sin/cos header; facts from `tools/oracle/README.md`). Comments and the `compare` error text in `src/` and `tools/` that named a `.ps1` now name the `.mjs`. Two guarded gate tests (`oracle-frame-gate.test.ts`, `timer-seed-qb64-edges.test.ts`) still name old `.ps1` files in comments and were left alone, so the PR needs no `fixture-change` label.
- #227 (Pester in CI on Windows) is obsolete: the campaign tests are vitest (`tools/campaign/run-campaign.test.ts`) and run in `tools-os` on Windows. The PR closes it.
- `npm run check` (641 tests) and `npm run build` pass. No `src/` behaviour, fixture or hash changed.

### macOS tools tests weekly, release gate (2026-12-23, issue #281)
- In the last 25 CI runs the `tools-os` macOS leg was cancelled 11 times with 0 steps (no hosted runner within 15 minutes); Windows always passed in about 1 minute. Now `tools-os` is Windows only; `tools-macos.yml` runs the same steps on macOS weekly (Monday 05:41 UTC) and by `workflow_dispatch`, 60-minute timeout, `contents: read`.
- `release.yml` gate: after checkout it asks the API (`actions: read`) for a successful `tools-macos` run with `head_sha` equal to the tagged commit; if none, it fails before `npm ci` with the command to run. `workflow_dispatch` (existing tag) is gated the same way. CONTRIBUTING.md "Cutting a release" has the new step 2.
- Not a required check; `check`, `browser` and `fixture-guard` unchanged. README.md needs nothing (it does not name the job). No `src/` change, no fixture or hash changed.

### no-powershell guard without .git (2026-12-23, issue #283)
- The full local run found one failing test in `npm run test:browser:local` (host and `--docker`): `tools/no-powershell.test.ts` ran `git ls-files`, but `e2e/run-local.sh` copies the repo without `.git` before `npm run check`. Red first: the test failed in such a copy ("not a git repository").
- Fix: `powerShellFiles(root)` uses `git ls-files` when `.git` exists, else walks the tree and skips `.git` and the folders in `.gitignore`. Two new cases: a copy without `.git` (skips ignored folders, finds `.ps1` and `.psd1`) and a git checkout with a tracked `.ps1`.
- No `src/` change, no fixture or hash changed.

### Release 0.5.0 stamp (2026-12-23, issue #285)
- `CHANGELOG.md`: `[Unreleased]` is now `[0.5.0] - 2026-12-23` with a summary line, a fresh empty `[Unreleased]` and new compare links. Lines that described in-between states are reworded to be true on main (the `.ps1` builders and the campaign scripts are gone; `tools-os` is Windows only and `tools-macos` runs on macOS). One Changed line lists the dependency bumps since 0.4.1 (#250-#254, #261-#263, #265-#268); the #283 fix has its Fixed line. `package.json` and `package-lock.json` are 0.5.0 (only the version fields changed).
- ULP figure: `node tools/campaign/banana-hex.mjs --regen evidence/dos/frames` on `a1d58eb` printed 44 mismatches in 5,445 positions of 23 matches. The docs' "42 of 5,426" counted the 20 scripted matches before the three `ofs` matches were added (19 positions, 2 of them 1 ULP off): 42 + 2 = 44 and 5,426 + 19 = 5,445. Same count, so the figure was not wrong; `docs/oracle-and-targets.md` now gives both. README and `docs/how-it-was-built.md` keep "20 scripted matches, 5,426", which is what they say.
- No `src/` change, no fixture or hash changed. README names no version, so it needs nothing else.

### Default gravity is SINGLE on qbasic (2026-12-23, issue #259)
- Real QBasic (DOSBox-X) with the prompt left empty matches the gate path (`fround(9.8)`) in every frame; the page used the double 9.8 and differed at `ban-050` by 18 px (seed 42, 30, 58 and seed 2024, 30, 100). Typed `9.8` in real QBasic matches the page's double; `qb64` uses the double and is unchanged (0 px). Report: `evidence/compare/259/` (gitignored).
- Fix: `Flow` keeps an empty entry as `undefined` and `LiveMatch` passes it on, so `plotShot` (the one place with the per-target default) decides. `src/ui/default-gravity.test.ts` holds the expected `ban-050` hashes inline (empty and typed 9.8, qbasic and qb64, two throws); it failed on 2 of 8 before the fix.
- `npm run readme-shots` PNGs are byte-equal to `docs/images/`; the 258 GIF source frames of `gif-frames-ui.ts` (seed 2024, throws 55 57 and 45 70) are identical before and after. `e2e/game-twin.ts` drives the same `Flow`, so page and twin share the fix.
- Not done: the empty Enter was not typed into real QBasic (the oracle skips GetInputs and runs the same assignment); no 715-throw sweep. No fixture or hash changed.

### ui-screens no longer hangs (2026-12-23, issue #287)
- Cause: `src/demo/ui-screens.ts` advanced 6.2 s after the `v` key, but the view intro lasts about 15.9 s under the qbasic target. Screens 05-07 were still in phase `view`, their keys were dropped, and `while (f.phase !== 'gameover')` spun forever in phase `aim`. The script has hung since its first commit (#69), and no test or workflow ran it.
- Red first: `src/demo/ui-screens.test.ts` runs the script and expects exit 0 and 14 PNGs; on the old script it timed out at 60 s. Fix: step until the view phase ends, and throw after 20,000 steps in the game-over loop. Green in about 0.4 s; screens 05-07 now show aim, aim, fly.
- No change under `src/sim`, `src/render` or `src/ui`; no fixture or hash changed. README needs nothing.

### README GIF tool on ffmpeg 9.1 (2026-12-23, issue #288)
- `tools/make-readme-gif.mjs` failed on ffmpeg 9.1 (`-vsync` removed; `-fps_mode vfr` with `-r 100` refused). The GIF call now has neither: the gif muxer keeps the concat timestamps (variable frame rate) on its own.
- Check: the tracked `docs/images/gameplay.gif` (258 frames, 26.04 s) was rebuilt from `--ui --match` the `b_sun` move file with throw 1 `55 57` and `name1 Alice`, `name2 Bob` (the file is kept outside git). ffprobe frame list (pts, delay) and per-frame decoded md5 (`-f framemd5`) are equal to the tracked GIF on ffmpeg 9.1, and on 4.4, 5.1 and 6.1 (jrottenberg/ffmpeg images). With the old flags, 4.4 reproduces the tracked file byte for byte; 9.1 differs by 48 bytes (container, not frames).
- Known difference: on `b_sun` (236 frames) the old flags gave the last frame 80 ms and the new call gives 40 ms (the listed duration). The README match is not affected.
- Error messages now read `palettegen failed (ffmpeg 9.1)` and `paletteuse failed (ffmpeg 9.1)`. Tests: flag list, no `-r`/`-vsync`/`-fps_mode`, version in the failure message (stub ffmpeg, skipped on win32). `gameplay.gif` not regenerated; no `src/` change, no fixture or hash changed.

### Release 0.5.1 stamp (2026-12-23, issue #292)
- `CHANGELOG.md`: `[Unreleased]` is now `[0.5.1] - 2026-12-23` with a summary line, a fresh empty `[Unreleased]` and new compare links (`0.5.0...0.5.1`, `0.5.1...HEAD`). The four entries were checked against `git log 0.5.0..origin/main`: #289 (gravity, #259), #290 (ui-screens, #287), #291 (GIF tool, #288) and #264 (Playwright 1.66.1). `package.json` and `package-lock.json` are 0.5.1 (only the version fields changed).
- No `src/` change beyond the #289 fix, no fixture or hash changed here. README names no version, so it needs nothing.

### Browser tests on Firefox and WebKit (2026-12-23, issue #225)
- `playwright.config.ts` has three projects, `chromium`, `firefox` and `webkit` (`devices['Desktop Chrome']`, `['Desktop Firefox']`, `['Desktop Safari']`, then the same 1280x800 page at scale 1, clock zone and locale; a project's `use` wins over the top-level one, so the page size is set after each preset). The Chromium-only flags (`--disable-gpu`, `--force-color-profile=srgb`) moved into the `chromium` project. The required job `browser` keeps its name and runs all three in the same pinned image.
- Engine-specific paths in the page: `getImageData` of the canvas (every frame hash), `requestFullscreen`/`exitFullscreen` (F, Alt+Enter, double-click), `AudioContext` start and `OscillatorNode.type` (`src/audio/player.ts`), and `keydown` `e.key` handling (`src/ui/OriginalUi.tsx`). The frame hashes, the keys and full screen match on all three engines; no page change was needed.
- Two audio findings, each handled in `e2e/audio.pw.ts` (the audio tests moved there from `smoke.pw.ts`, and `open()` moved to `e2e/helpers.ts`): Firefox in the Linux image has no sound device (`/dev/snd` missing), so `resume()` never settles and the context stays `suspended`, with any autoplay pref. The test now also counts `resume()` calls (none before the first key, one after it) on every engine, and expects `suspended` only for Firefox on Linux without `/dev/snd`. On WebKit, Playwright's trace recorder made a later test's context turn `running` with no key and no `resume()` call, at the clock jump in `open()`: `--trace=on` failed 4 of 6 runs, `--trace=off` passed 6 of 6, so the audio file records no trace.
- The negative controls and the oracle mode run on Chromium only (`--project=chromium` in `e2e/run-local.sh`; `e2e/oracle.pw.ts` skips the other engines).
- Time in the pinned image (Docker on an arm64 Mac): Chromium alone 20 s, all three 77 s. That is about 1 minute more per PR, under the 3 minutes at which the extra engines would move to `main` and a schedule, so they run on every PR. In CI the `browser` job took 76 s, 111 s and 81 s on the last three `main` runs and 200 s on this PR (all three engines, 30 passed), about 1.9 minutes more. `npm run test:browser:local -- --docker` with the local evidence: every step met (pr 77 s, oracle 87 s, postdeploy 77 s).
- On the macOS host (macOS 27.3, arm64), Chromium and WebKit pass. Playwright's Firefox (firefox-1589, Firefox 162.0.1) first did not start: it exited at launch with "Could not find profile folder", in a plain terminal too (21 passed, 18 failed, all 18 Firefox). Correction, same day (issue #297): the cause is a missing folder, not a protected one. `~/Library/Application Support/Firefox` did not exist; after regular Firefox was installed and opened once, the folder existed and `npm run test:browser -- --project=firefox` gave 10 passed, 9 skipped (the oracle tests), 0 failed. The earlier reading (macOS 27 protects the folder, microsoft/playwright#42768) and the `MOZ_APP_DATA` workaround are dropped. A stale `node_modules` (Playwright 1.65.2 against the 1.66.1 lockfile) fails differently, with "Executable doesn't exist" for `firefox-1572`; `npm ci` fixes it. The audio context reached `running` there, since the Mac has a sound device. CI and `--docker` run Linux Firefox and are not affected.
- First CI run: every Firefox test failed at launch. In a GitHub job container the job runs as root but `$HOME` is `/github/home`, owned by another user, and Firefox then refuses to start. `ci.yml` (`browser`) and `pages.yml` set `HOME: /root`, as Playwright's error message advises.
- No `src/` change, no fixture or hash changed.

### Dependency bumps merged before 0.5.2 (2026-12-31)
- Merged one at a time, each rebased on `main` and checked on its new head (`npm run check` 654 tests, `npm run build`, browser tests): [#304](https://github.com/MikeSherman/qbasic-gorillas-port/pull/304) minimatch 11.0.12 -> 11.0.31 (df98710), [#301](https://github.com/MikeSherman/qbasic-gorillas-port/pull/301) vite 8.4.2 -> 8.4.6 (2fa01bd), [#299](https://github.com/MikeSherman/qbasic-gorillas-port/pull/299) trufflehog action 3.100.2 -> 3.101.0 (c2efdad), [#303](https://github.com/MikeSherman/qbasic-gorillas-port/pull/303) @vitejs/plugin-react 6.3.1 -> 6.4.0 (fb4733a), [#300](https://github.com/MikeSherman/qbasic-gorillas-port/pull/300) @typescript-eslint/eslint-plugin 8.75.0 -> 8.77.0 (d6314d0).
- [#302](https://github.com/MikeSherman/qbasic-gorillas-port/pull/302) (@typescript-eslint/parser 8.76.0 -> 8.77.0) was closed by Dependabot after #300: the lockfile already had parser 8.77.0. `package.json` keeps `^8.76.0`, which 8.77.0 satisfies.
- The changelogs of the minor bumps were read against this repo: no changed feature is used (`eslint.config.js` only extends `flat/recommended`, `vite.config.ts` calls `react()` with no options). The `trufflehog` action bump does not change the scanner, which `version: 3.100.1` in `secrets-scan.yml` pins.
- Local runs used Chromium and WebKit: Playwright's Firefox crashes at launch on this Mac ("Target crashed", 18 tests), also on `main` before any of these merges. CI runs all three engines and was green on every merged head. `npm run test:browser:local` was not run (no `qb64/` here).

### Release 0.5.2 stamp (2026-12-31, issue #305)
- `CHANGELOG.md`: `[Unreleased]` is now `[0.5.2] - 2026-12-31` with a summary line, the three existing entries (#225, #295, #297), one Dependencies line for #299-#304, a fresh empty `[Unreleased]` and new compare links (`0.5.1...0.5.2`, `0.5.2...main`). Checked against `git log 0.5.1..origin/main`: #294, #296, #298 and the five bumps above.
- `package.json` and `package-lock.json`: version 0.5.2 only. README names no version, so it needs nothing. No `src/` change, no fixture or hash changed.

### Skill for the Dependabot run and release (2026-12-31, issue #309)
- New `.kiro/skills/dependabot-release/SKILL.md`: the order of the 2026-12-31 run (review, merge order with patches first, changelog check against this code, one merge at a time with the local gate repeated after each rebase, release up to the maintainer steps) and the traps it met: re-read the head sha before each merge, `@dependabot rebase` then `gh pr update-branch`, a PR Dependabot closes as superseded counts as done, a fresh worktree and `npm ci` per PR, `MOZ_DISABLE_CONTENT_SANDBOX=1` for Firefox only inside a sandboxed agent shell. It links to the repo docs instead of copying them. Every maintainer step (signed commit, merging the release PR, tag, `.asc`, publish) is a stop with the exact command. `AGENTS.md` links it. README unchanged. No `src/` change, no fixture or hash changed.

### Mutation-testing sample on src/sim (2026-12-31, issue #228)
- New dev dependencies `@stryker-mutator/core` and `@stryker-mutator/vitest-runner` 10.3.0, script `npm run test:mutation`, `stryker.config.json` and `vitest.mutation.config.ts`. Local only: no threshold, not in `check` or CI.
- Scope: the 12 files `src/sim/*.ts`, against the `src/sim` tests minus three AI-vs-AI tests in `player.test.ts` (about 200 s each under Stryker). `MUTATION_GATES=1` adds `src/demo/midgame-oracle-gate.test.ts` and `src/demo/dos-gate.test.ts`, used for `long-double.ts`, `rng.ts` and `qb-math.ts`.
- Result: 1461 mutants, 934 killed, 63 timeout, 351 survived, 113 no coverage; score 68.2% (74.0% of covered). Four runs split by `--mutate`, 35 minutes in all on an Apple M6. Report with every survivor by file and class: `docs/reports/mutation-src-sim.md`.
- Found on the way: Stryker runs with all `src/` tests took over 17 minutes for the initial run alone and the DOS ratchet timed out, so the frame gates are not in this run. `vite.config.ts` now excludes `.stryker-tmp/**`, since leftover Stryker sandboxes were picked up by `npm test`; `.gitignore` and `eslint.config.js` list `.stryker-tmp/` and `mutation-out/`.
- No `src/` change, no fixture or hash changed.

### Divergence hunter against the real-QBasic frames (2027-01-01, issue #312)
- New `tools/hunter/`: `mutants.mjs` (reads a Stryker JSON report, applies one mutant, seeded sample, frame-hash diff), `frame-hashes.ts`, `score.mjs` (one throwaway worktree per run, nothing under `src/` changes), `confirm.mjs` (DOSBox-X capture and `compare-match` per game), `prompt.mjs` and `hunt.mjs` (the model loop), `targets.json`; 14 tests in `tools/hunter/hunter.test.ts`. Design: `docs/hunter/design.md`.
- The 28 move files that already have saved real-QBasic frames kill 146 of the 290 frame-reachable `src/sim` survivors from #228.
- Of 20 sampled targets, 60 `gen-matches` games killed 1 (confirmed on real QBasic, 9 games, every frame at 0 px); `inkling-2-mini:26b-a5b-iq4_NL` (Ollama) and `claude-sonnet-5.5` (Kiro) killed 0 with 60 games each. A null result; no port divergence found. Report: `docs/hunter/results.md`.
- No `src/` change, no fixture or hash changed.

