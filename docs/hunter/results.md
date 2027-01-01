# Divergence hunter: results (issue #312)

Run 2026-12-31 to 2027-01-01. Design, search space and kill signal: [design.md](design.md).

**Result: a null result.** With 60 games each, the random `gen-matches` baseline killed 1 of the 20
target mutants, and neither model killed any. The hunter did not beat the baseline. No divergence
between the port and real QBasic was found.

## Arms

| arm | games | targets killed | confirmed on real QBasic | invalid replies |
|---|---|---|---|---|
| baseline, `gen-matches` | 60 | 1 | 1 | 0 |
| local, `inkling-2-mini:26b-a5b-iq4_NL` (Ollama) | 60 | 0 | - | 18 |
| hosted, `claude-sonnet-5.5` (Kiro) | 60 | 0 | - | 1 |

Each model got the same prompt per try (`tools/hunter/prompt.mjs`): the mutated lines, 81 lines of code
around them, the move-file rules from `tools/oracle/FRAMES.md`, and from try 2 on its earlier move files
with their result. 20 targets, 3 tries each. An invalid reply counts as a used game.

## Per target

Baseline: how many of the 60 games killed it. Local and hosted: the try that killed it, or `-`.

| target | mutant | baseline | local | hosted |
|---|---|---|---|---|
| t01 | `play-shot.ts:303` `velocity < 2` -> `velocity <= 2` | 0 | - | - |
| t02 | `collision.ts:66` write guard `xi >= this.width` -> `false` | 9 | - | - |
| t03 | `play-shot.ts:240` `1 + 1e-9 * ...` -> `1 - 1e-9 * ...` | 0 | - | - |
| t04 | `collision.ts:66` write guard `xi < 0 \|\| yi < 0` -> `false` | 0 | - | - |
| t05 | `play-shot.ts:245` `+ Math.abs(yg)` -> `- Math.abs(yg)` | 0 | - | - |
| t06 | `cityscape.ts:110` height clamp condition -> `false` | 0 | - | - |
| t07 | `play-shot.ts:333` `x >= SCR_W - 10` -> `x > SCR_W - 10` | 0 | - | - |
| t08 | `collision.ts:66` write guard `yi >= this.height` -> `false` | 0 | - | - |
| t09 | `collision.ts:66` `yi >= this.height` -> `yi > this.height` | 0 | - | - |
| t10 | `play-shot.ts:281` `shotInSun = false` -> `true` | 0 | - | - |
| t11 | `play-shot.ts:238` `ix * t` -> `ix / t` | 0 | - | - |
| t12 | `play-shot.ts:241` `x + xTol < SCR_W - 10` -> `>=` | 0 | - | - |
| t13 | `cityscape.ts:110` `MAX_HEIGHT + G_HEIGHT` -> `-` | 0 | - | - |
| t14 | `play-shot.ts:370` `else if (onScreen)` -> `true` | 0 | - | - |
| t15 | `play-shot.ts:333` `y >= SCR_H - 3` -> `y > SCR_H - 3` | 0 | - | - |
| t16 | `collision.ts:59` `xi >= this.width` -> `xi > this.width` | 0 | - | - |
| t17 | `play-shot.ts:237` `0.5 * (wind / 5)` -> `0.5 / (wind / 5)` | 0 | - | - |
| t18 | `play-shot.ts:241` `x - xTol` -> `x + xTol` | 0 | - | - |
| t19 | `play-shot.ts:303` `velocity < 2` -> `velocity >= 2` | 0 | - | - |
| t20 | `play-shot.ts:245` `1e-9 * (...)` -> `1e-9 / (...)` | 0 | - | - |

The exact range and replacement of each target are in `tools/hunter/targets.json`.

The one baseline kill (t02) was confirmed: each of its 9 killing games was captured on real QBasic 1.1
under DOSBox-X, and the clean port matched every frame at 0 px (13,630 frames, 468 s of capture). So on
those games the mutant draws frames that real QBasic does not. A test for t02 belongs in a follow-up PR.

## Cost per game

| arm | time per game | credits per game |
|---|---|---|
| baseline | about 0.35 s to play, 21 s to score 60 games per mutant | 0 |
| local | 287 minutes for 60 tries, about 4.8 min per try, on an Apple M6 | 0 (local) |
| hosted | 15 s to 2 min 42 s per reply | 85.65 credits for 60 tries, 1.43 per try |
| real-QBasic capture | 11 to 232 s per game | 0 |

## What the hunter missed

- t02 (a write past the right edge of the board is no longer dropped): the baseline killed it in 9 of 60
  games, whole games of 400 to 4,950 frames; the first differing frames are round openings and explosion
  frames. Neither model found such a game in 3 tries, although the hosted model's games for it had 1,409
  to 2,458 frames.
- The other 19 targets: no game in any arm killed them. The hosted model wrote 59 valid games for them,
  80,671 frames in all.

## Limits

- 20 targets is a seeded sample of 142 mutants, not all of them. A target no arm killed may be
  equivalent for every input a move file can give. That was not proven for any of them. Several are in
  the above-the-top fast-forward (`aboveTop`, t03, t05, t12, t18, t20), which only runs after a long
  flight above the screen, and in bounds checks that the board may never reach (t04, t08, t09, t16).
- The signal compares frames only. Sound, waits, and banana and impact bits are not compared.
- The hunter arms got no real-QBasic capture, because they killed nothing; the confirmation step ran on
  the baseline only.
- Local model: it always thinks before it answers. Through `/api/generate` with thinking off the answer
  came back empty, so the arm used `/api/chat` with thinking set to low and a 24,576-token cap. 16 of its
  60 replies hit that cap with no answer; in the first 10 tries, 3 hit the cap and used 35 of 44 minutes.
  A lower cap would have left more time per try for an answer.
- Two earlier runs of the local arm were voided and are not counted: one had its model unloaded under it
  (Ollama restarted), one returned empty answers through `/api/generate`.
- Hosted model: each reply came from a Kiro Crew sub-agent told to read only its prompt file and write its
  reply. It had file tools; that it read nothing else is an instruction, not a check. Two sub-agents
  (t10 try 1, t03 try 2) answered without writing the reply file; their reply was taken from their result
  text before scoring.
- One host and one run per arm: no repeat runs, so no spread.
