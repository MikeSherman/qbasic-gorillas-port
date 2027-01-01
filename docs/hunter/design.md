# Divergence hunter: design (issue #312)

Results: [results.md](results.md).

Question: given the mutants of `src/sim` that the tests miss (`docs/reports/mutation-src-sim.md`), does a
model that reads one mutant and its code choose games that catch it more often than the random
`gen-matches` generator does, with the same number of games? A game catches a mutant when the mutated
port draws a frame that real QBasic does not.

Nothing under `src/` changes. Mutants are applied only in a throwaway worktree.

## Search space

A game is a move file (`tools/oracle/FRAMES.md`). What it can set:

| field | move-file line | range the original accepts |
|---|---|---|
| angle | `throw <angle> <velocity>` | any decimal; player 2 is mirrored to 180 - angle |
| velocity | same line | 0..360 typed; decimals round half to even |
| round seed | `round seed <n>`, one per round | RANDOMIZE (TIMER): 0..86400, fractional |
| gravity | `gravity <n>` | > 0, default 9.8 |
| names | `name1`, `name2` | cut to 10 characters |
| rounds | `rounds <n>` | up to the number of `round seed` lines |
| target | not in the file | always `qbasic` here: the reference is real QBasic 1.1 |

Values outside the original's input range (velocity above 360, seeds outside 0..86400) are "stress"
values: the oracle takes them, the original's input routine does not. They are allowed and labelled,
as in the campaigns.

## Kill signal

1. Cheap signal, no emulator: play the game with the clean port and with the mutated port (both
   `--target qbasic`, every banana step, the frames of `match-frames`). The game kills the mutant when
   any frame differs, the frame list differs, or the mutated run throws or hangs (2 minutes).
2. Confirmation, one DOSBox-X capture per distinct killing game: capture the game on real QBasic 1.1
   (`tools/dos/run-dos-oracle.mjs --move-file`, pinned config, one emulator at a time) and compare the
   clean port with it (`compare-match`, attr space). If they match at 0 px on every frame, the mutant's
   frames differ from real QBasic, and the kill counts. If they do not match, that is a real divergence
   between the port and the original: it is written down and gets its own issue, and the kill does not
   count.

Why this is sound: on a confirmed game the clean port equals real QBasic frame for frame, so a mutant
that differs from the clean port on a frame also differs from real QBasic on that frame. The port's own
output is never the reference; it only picks which games are worth a capture. Banana and impact bits are
not part of the signal: on the `qbasic` target they differ from real QBasic by design (single `.1` and
`9.8`, x87 rounding; `docs/campaigns/README.md`), while every frame is at 0 px.

## Cost per game

| step | cost |
|---|---|
| port, clean or mutated, one game | 50 to 800 ms, plus about 1 s to start `tsx` per run |
| one mutant on the 28 saved games | about 4.5 s |
| real-QBasic capture, one game | 6 to 130 s, about 40 s for a generated game |

The unmutated port matches every saved real-QBasic frame at 0 px on the saved games (checked with an
in-process probe on 26 move files before this design).

## Applying one mutant

- `npx stryker run` writes `mutation-out/mutation.json` (mutation-testing-elements schema). Each mutant
  has its file, a start and end position (1-based line and column, end exclusive) and the replacement
  text, so no hand-written patch is needed.
- `tools/hunter/mutants.mjs`: `survivors()` lists Survived and NoCoverage mutants, `applyMutant()`
  replaces the range (and refuses a range outside the source), `sampleMutants()` draws a fixed seeded
  sample, `diffHashes()` compares two runs. Tested in `tools/hunter/hunter.test.ts`.
- `tools/hunter/frame-hashes.ts --root <tree>`: plays move files with the port of that tree and writes
  one line per game with the SHA-256 of every frame.
- `tools/hunter/score.mjs`: makes one throwaway worktree (`git worktree add --detach`, HEAD), refuses a
  report whose sources differ from that HEAD, plays the games clean, then for each mutant writes the
  mutated file, plays the games, restores the file, and records which games kill it. It removes the
  worktree at the end. A hung game is killed after 2 minutes and counted as a kill for that game.
- `tools/hunter/confirm.mjs`: captures move files on real QBasic and compares the clean port with them.
- `tools/hunter/targets.json`: the 20 target mutants, with file, position and replacement, and the skipped draws.

## Target mutants

1. Pool: survivors (Survived and NoCoverage) in the files a game reaches (`play-shot.ts`,
   `cityscape.ts`, `collision.ts`, `game.ts`), minus the rows the report classes as equivalent or decided
   by the original, minus mutants on lines that only call `pace` (sound and waits: frames cannot see them).
2. Filter: score the pool on the 28 move files that already have saved real-QBasic frames (the 20 gate
   matches, `ofs1_top_side`, `ofs2_long_wind`, `ofs2_long_wind0`, `cg5001_001` to `_003`, `open_2024`,
   `open_7`). These kills are confirmed with no new capture, because the clean port matches those frames.
   They show what the existing frame gates already catch, and those mutants leave the pool.
3. Sample: shuffle what is left with `sampleMutants(pool, pool.length, 312)` and take mutants in that
   order. A drawn mutant is skipped, with its reason written down, when the harness cannot see it: a
   qb64-only branch (the harness plays `qbasic`), an argument match-frames always passes, or a value only
   the waits read. The first 20 kept are the targets. The skip rule is applied before any arm runs.

Result of this step (2026-12-31, `tools/hunter/targets.json`):

| step | mutants |
|---|---|
| pool | 290 |
| killed by the 28 saved games | 146 |
| not reachable from a move file (`game.ts` 109 and 149: `parseRounds` and the default round seed, which match-frames never uses) | 2 |
| left to hunt in | 142 |
| drawn and skipped (reasons in `targets.json`) | 6 |
| targets | 20 (the first 26 draws) |

So the existing saved real-QBasic games already catch half (146 of 290) of the frame-reachable mutants
that the `src/sim` tests miss.

## Arms

Each arm has N = 60 games: 20 targets, 3 tries each. Every arm is scored on all 20 targets.

- Baseline: 60 `gen-matches` games, mixed styles: 20 default (`--seed 3120`), 20 `--edge`
  (`--seed 3121`), 20 `--edge --frac` (`--seed 3122`). Fixed before any run.
- Hunter, one per model: for each target, the model gets the same prompt (the mutant's diff, the file it is
  in, `FRAMES.md`, and the move-file rules) and writes one move file. The tool plays it clean and mutated
  and shows the first differing frame and the pixel count, or "no frame differs". The model tries again,
  up to 3 tries. A reply that is not a valid move file counts as a used game.
- Models: a local model through Ollama (the newest in `ollama list`, nothing pulled) and a hosted model
  through Kiro with a named model id. Each id is named in the results.
- Stop rule: if after the 3 tries the hunter kills no more targets than the baseline, that is the result.

## Limits

- 20 targets is a sample of the survivors, not all of them.
- The signal sees frames only: sound, waits and banana bits are outside it.
- gen-matches picks its throws by trying them on the port (qb64 target); that only shapes the baseline
  games, it is not a reference.
