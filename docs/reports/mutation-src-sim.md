# Mutation-testing sample on `src/sim` (issue #228)

Written 2026-12-31. Stryker 10.3.0 with the Vitest runner, run locally with `npm run test:mutation`.
No threshold and no CI gate: the score is reported, not enforced. Nothing under `src/` was changed.

## What was run

- Mutated: the 12 files `src/sim/*.ts` (not the tests), 1461 mutants.
- Tests: the tests in `src/sim` only (`vitest.mutation.config.ts`), minus three AI-vs-AI tests in
  `src/sim/player.test.ts` (a full match, the hit rate and purity). Under Stryker each takes about 200 s
  and they cover almost every mutant, so with them one run would take over 2 hours.
- The x87 and RNG files (`long-double.ts`, `rng.ts`, `qb-math.ts`) were run again with
  `MUTATION_GATES=1`, which adds the two gates that hold the committed oracle fixtures:
  `src/demo/midgame-oracle-gate.test.ts` (QB64 frame hashes and banana bits, 20 matches) and
  `src/demo/dos-gate.test.ts` (the real-QBasic ratchet). The figures below use that run for those three files.
- Not run: the frame gates in `src/render`, `src/demo` and `src/tools` for the other files. With every
  test under `src/` the initial run alone took over 17 minutes and the DOS ratchet hit its own 5-minute
  limit. So a survivor in `play-shot.ts` that a frame gate would catch still shows here as a survivor.
- Host: Apple M6, 12 cores, 32 GB, Node 26.15.0, concurrency 6.

Time per run. The runs went one after another, with the `--mutate` list split so each ends well inside 2 hours:

| run | files | time |
|---|---|---|
| math | long-double, qb-math, rng, get-num, timing, play-music, target | 4 min 8 s |
| world | game, cityscape, collision, player | 22 min 47 s |
| shot | play-shot | 2 min 5 s |
| x87 with gates | long-double, rng, qb-math | 6 min 14 s |

Commands:

```sh
npx stryker run --mutate "src/sim/long-double.ts,src/sim/qb-math.ts,src/sim/rng.ts,src/sim/get-num.ts,src/sim/timing.ts,src/sim/play-music.ts,src/sim/target.ts"
npx stryker run --mutate "src/sim/game.ts,src/sim/cityscape.ts,src/sim/collision.ts,src/sim/player.ts"
npx stryker run --mutate "src/sim/play-shot.ts"
MUTATION_GATES=1 npx stryker run --mutate "src/sim/long-double.ts,src/sim/rng.ts,src/sim/qb-math.ts"
```

`npm run test:mutation` with no `--mutate` runs all 12 files in one go. Each run writes
`mutation-out/mutation.json` and `mutation-out/mutation.html` (gitignored), so copy them away between
runs. Add `--incremental --incrementalFile mutation-out/incremental-<name>.json` to reuse the results of an
earlier run of the same files.

## Score

Score = (killed + timeout) / all mutants. Covered score leaves out the mutants no test runs.

| file | mutants | killed | timeout | survived | no coverage | score | covered score |
|---|---|---|---|---|---|---|---|
| `cityscape.ts` | 121 | 97 | 7 | 15 | 2 | 86.0% | 87.4% |
| `collision.ts` | 84 | 65 | 2 | 17 | 0 | 79.8% | 79.8% |
| `game.ts` | 87 | 77 | 0 | 9 | 1 | 88.5% | 89.5% |
| `get-num.ts` | 81 | 75 | 0 | 6 | 0 | 92.6% | 92.6% |
| `long-double.ts` | 164 | 110 | 26 | 25 | 3 | 82.9% | 84.5% |
| `play-music.ts` | 241 | 203 | 8 | 29 | 1 | 87.6% | 87.9% |
| `play-shot.ts` | 462 | 181 | 16 | 180 | 85 | 42.6% | 52.3% |
| `player.ts` | 53 | 11 | 1 | 41 | 0 | 22.6% | 22.6% |
| `qb-math.ts` | 33 | 25 | 0 | 7 | 1 | 75.8% | 78.1% |
| `rng.ts` | 27 | 22 | 0 | 5 | 0 | 81.5% | 81.5% |
| `target.ts` | 23 | 1 | 0 | 4 | 18 | 4.3% | 20.0% |
| `timing.ts` | 85 | 67 | 3 | 13 | 2 | 82.4% | 84.3% |
| all | 1461 | 934 | 63 | 351 | 113 | 68.2% | 74.0% |

## Surviving mutants by file

Classes:

- **missing test**: a test could catch it and none in `src/sim` does.
- **missing test here, frame gate**: the output is drawing or frame order that the frame gates outside
  `src/sim` compare with the QB64 or real-QBasic captures. Whether those gates catch each mutant was not
  checked in this run.
- **equivalent**: the mutant cannot change any result the game can reach.
- **the original decides**: what is right depends on behaviour of the original that is not captured.

Survived and no coverage are counted per row; the lines are the lines Stryker mutated.

| file | lines | survived | no coverage | class | note |
|---|---|---|---|---|---|
| `cityscape.ts` | 95, 103, 106, 109, 110, 112, 118 | 15 | 2 | missing test | Building height, slope, colour and window branches. The QB64 level fixture covers few seeds; more oracle levels would pin these. |
| `collision.ts` | 59, 66 | 15 | 0 | missing test | Out-of-bounds read and write guards: no test reads or writes just outside the buffer. |
| `collision.ts` | 93, 94 | 2 | 0 | missing test | Sun pass-through versus impact below the sun: classifyPoint is not tested on SUNATTR. |
| `game.ts` | 56, 57 | 2 | 0 | missing test | Default names "Player 1" and "Player 2": no test reads them. |
| `game.ts` | 109 | 1 | 1 | missing test | Round-seed choice for round 2+: no test runs a round 2 without its own seed. |
| `game.ts` | 118, 125 | 2 | 0 | missing test | Turn order: round 1 always starts with player 1 in the tests, so the flip is not checked. |
| `game.ts` | 133 | 3 | 0 | the original decides | nextRoundSeed is a port-only default (the original uses TIMER each round); any value is valid. |
| `game.ts` | 149 | 1 | 0 | missing test | parseRounds reads only the first 2 characters: no test types a 3-character answer that must be cut. |
| `get-num.ts` | 52, 60, 78 | 6 | 0 | missing test | Key "9", Backspace on an empty entry, and keys after Enter: no test. |
| `long-double.ts` | 22 | 1 | 0 | equivalent | v === 0 shortcut: the general path also returns zero. |
| `long-double.ts` | 28 | 1 | 1 | missing test | Subnormal doubles: unreachable from the game (angles 0..360, wind and gravity normal); a unit test could pin it. |
| `long-double.ts` | 40, 41 | 2 | 0 | equivalent | Zero check in round(): zero has length 1 and passes through unchanged. |
| `long-double.ts` | 59, 60 | 2 | 0 | equivalent | Zero shortcuts in add(): the general path gives the same value. |
| `long-double.ts` | 72, 73 | 5 | 0 | equivalent | Sticky bit in divInt: the inputs are wind/5 and 350/350. With 300 extra bits no rounding tie can reach bit 64, so the sticky bit never changes the result. |
| `long-double.ts` | 94 | 4 | 2 | equivalent | Shift direction: sh = e + 300 is always positive for game angles, and BigInt >> of a negative count is the same left shift. |
| `long-double.ts` | 101 | 1 | 0 | equivalent | Loop end on s: the sine terms reach 0 with the cosine terms, below 2^-300, far under the 64-bit rounding. |
| `long-double.ts` | 125, 126 | 9 | 0 | equivalent | Sticky bit and sign in divDoubleInt (angle/180): no rounding tie reaches bit 64; negative angles cannot be typed in the original (no minus key in GetNum#). |
| `play-music.ts` | 65, 71, 79, 91, 98, 117, 122, 123, 125, 128, 132, 136, 139, 143, 145, 149, 152, 155, 158, 160 | 29 | 1 | missing test | PLAY parser: error texts, range limits (L 1..64, N 0..84, T 32..255, O, V), "<", "MN" and "MB"/"MF" edge cases. GORILLA.BAS strings use few of them; a table test per command would pin them. |
| `play-shot.ts` | 35 | 1 | 0 | missing test here, frame gate | SUN_X; a frame gate compares the sun. |
| `play-shot.ts` | 76, 87, 89, 90, 100, 101 | 16 | 0 | missing test here, frame gate | Sprite drawing (POINT bounds, gorilla PUT, banana PUT): only the frame gates compare pixels. |
| `play-shot.ts` | 105, 106, 110, 111, 112, 114, 115, 116, 123, 124, 130, 131, 132, 134, 136, 137, 138, 139, 140, 142, 143, 144, 145, 147, 149, 151, 156, 157, 159, 160, 163, 164 | 70 | 4 | missing test here, frame gate | Explosion, gorilla explosion and victory dance: drawing loops, frame hooks and PLAY strings. Only the frame gates and the sound tests see them. |
| `play-shot.ts` | 235, 236, 237, 238, 239, 240, 241, 242, 243, 244, 245, 246 | 0 | 45 | missing test here, frame gate | aboveTop, the fast-forward bound for flights above the screen: tested by the "flights that stay above the screen for hours" suite in `src/render/off-top.test.ts`, not in this run. |
| `play-shot.ts` | 252, 254, 255, 259, 265, 266, 267, 268, 270 | 5 | 5 | missing test here, frame gate | Target choice (qbasic single 9.8 and .1, x87 path versus cosSin): checked bit for bit by the QB64 and real-QBasic frame gates, not by src/sim tests on both targets. |
| `play-shot.ts` | 273, 274, 275, 278, 281, 283 | 7 | 1 | missing test here, frame gate | Pose and arms-down frames, intro PLAY and the sun flags. |
| `play-shot.ts` | 303, 312, 316, 317, 318, 320, 321, 322, 325, 327 | 12 | 27 | missing test here, frame gate | Velocity below 2 and the above-the-top fast-forward: the n_vel01_decimal match and the off-top suite. |
| `play-shot.ts` | 333, 335, 344, 345, 346, 347, 348, 350, 351, 359, 361, 362, 370, 373, 374, 383, 384, 385 | 60 | 3 | missing test here, frame gate | Flight loop: screen edges, sun pass-through, banana frames, top frames and the crater. The QB64 and real-QBasic match gates compare these frames. |
| `play-shot.ts` | 410, 417, 419, 420, 421 | 9 | 0 | missing test here, frame gate | Input erase, dance after a hit and sun reset in doShot. |
| `player.ts` | 40, 43, 46, 47, 50, 52, 57, 58, 61, 62, 68, 69, 70, 74, 76, 80 | 41 | 0 | missing test | The aimer AI (port only, Tab mode). Its tests are the three AI-vs-AI tests skipped in this run. |
| `qb-math.ts` | 33 | 7 | 1 | the original decides | INTEGER overflow guard for velocity: whether QB64 raises an error here is not verified (see the comment above it), so no test can say what is right. |
| `rng.ts` | 51, 59, 60, 65 | 5 | 0 | equivalent | >>> 0 versus >> 0: states stay below 2^24 and the other values are masked to 24 or 16 bits right after, so the sign bit never shows. |
| `target.ts` | 10, 18, 21, 22, 23, 27, 28 | 4 | 18 | missing test | Target list and parseTarget/targetSuffix: tested only from src/render and src/ui, which are not in this run. |
| `timing.ts` | 38 | 2 | 0 | missing test | Rest with a tiny t (n < 1): no test passes such a t. |
| `timing.ts` | 118, 133, 136, 142, 143, 144, 167, 176, 178, 186, 187 | 11 | 2 | missing test | qbasic PLAY queue: foreground PLAY after a background one, and elapse(). The play-queue test uses the intro tunes only. |

Totals by class (survived plus no coverage, 464 mutants):

| class | mutants |
|---|---|
| missing test | 157 |
| missing test here, frame gate | 265 |
| equivalent | 31 |
| the original decides | 11 |

## x87 and RNG survivors against the fixtures

Every mutant of `long-double.ts`, `rng.ts` and `qb-math.ts` was run against the committed QB64 and
real-QBasic fixtures (above), not against the port's own output. With the gates, 10 more `long-double.ts`
mutants were killed or timed out than with the `src/sim` tests alone, among them every mutant of the
64-bit rounding in `round()` (lines 40, 45 and 50). No `rng.ts` or `qb-math.ts` survivor changed. What is
left is equivalent for the inputs the game can reach, or (`qb-math.ts` line 33) an overflow case whose
QB64 behaviour is not captured.

One survivor was checked by hand. With `false` in place of the whole cos/sin loop condition (line 101),
all 20 QB64 matches and both `long-double.test.ts` tests fail. Stryker's survivor on that line replaces only
the `s !== 0n` half.

## Next

- Follow-up PRs turn the clear "missing test" rows into tests, with no change under `src/`.
- The "frame gate" rows are mutants to score against the saved real-QBasic frames.
