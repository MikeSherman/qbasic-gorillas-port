# Reports index

One line per report in this folder: the question it answers and the date it was written. Dates come from the report text; "undated" means the report gives none, and the issue or PR it names is shown instead.

These are dated snapshots. Reports marked *superseded* were written before the original-style UI (PR #69) was merged on 2026-11-28 and still call it a draft; the current state is in [`BUILD_LOG.md`](../../BUILD_LOG.md) and [`docs/fidelity-and-status.md`](../fidelity-and-status.md). The `evidence/` folder they cite is gitignored, so numbers in them that came from oracle captures are not reproducible from a clone (see the README table "What is and is not verified").

What 1.x promises (a policy, not a report): [stability.md](../stability.md).

For the story around these reports (who wrote and who checked what, and what is not verified) see [how-it-was-built.md](../how-it-was-built.md); for the code layout see [ARCHITECTURE.md](../../ARCHITECTURE.md).

## Start here

| report | question it answers | date |
|---|---|---|
| [first-compare.md](first-compare.md) | Does the opening frame equal the QB64 oracle? Yes: 0 differing pixels on 6 seeds. | 2026-11-26 |
| [midgame-compare.md](midgame-compare.md) | Do the scripted mid-game matches (flights, explosions, dance) equal the oracle? | 2026-11-26 |
| [qbasic-whole-game-campaign.md](qbasic-whole-game-campaign.md) | Does the `qbasic` target match real QBasic over 159 whole random games? | 2026-11-27 |
| [ui-text-qbasic-capture.md](ui-text-qbasic-capture.md) | Do the text screens and typed input equal real QBasic's text memory? (0 px on 55 frames; issue #135) | undated |
| [ui-oracle-retest.md](ui-oracle-retest.md) | Do the page's board frames equal the oracle after the fixes? *superseded* | 2026-11-28 |

## Parity against the QB64 oracle

| report | question it answers | date |
|---|---|---|
| [whole-game-campaign.md](whole-game-campaign.md) | Do 320 random whole games equal the oracle? (PR #80) | undated |
| [whole-game-campaign-2.md](whole-game-campaign-2.md) | The same with edge values: gravity, names, 1 to 8 rounds, extreme angles and velocities (issue #83) | undated |
| [campaign-3-leftovers.md](campaign-3-leftovers.md) | Fractional and large seeds, decimal velocities, the frame-name wrap, 46 more games | undated |
| [runner-smoke.md](runner-smoke.md) | Does `run-campaign.ps1` work end to end, and does each failure path report correctly? | 2026-11-27 |

## Behaviour and timing

| report | question it answers | date |
|---|---|---|
| [timing-parity.md](timing-parity.md) | Does the live game pace itself on the original's Rest and PLAY waits? *superseded* | 2026-11-28 |
| [off-top-banana.md](off-top-banana.md) | Why did the last banana stay at the top edge when a throw left through the top? (issue #131) | undated |
| [offscreen-never-returns.md](offscreen-never-returns.md) | What does the original do with a throw that never comes back, and where does the port deviate? (issue #149) | undated |

## Sound

| report | question it answers | date |
|---|---|---|
| [sound-parity.md](sound-parity.md) | Which PLAY calls does the original make, and does the port schedule them at the same times? *superseded* | 2026-11-28 |
| [sound-waveform-compare.md](sound-waveform-compare.md) | Why did notes click at their end, and does the fix match QB64's waveforms? (issue #127) | undated |
| [sound-square-wave.md](sound-square-wave.md) | Why does the `qbasic` target play a square wave? (issue #129) | undated |

## UI branch (PR #69)

| report | question it answers | date |
|---|---|---|
| [ui-merge-prep.md](ui-merge-prep.md) | What differs from the original in the UI, and is the branch ready to merge? *superseded* | 2026-11-28 |
| [ui-oracle-test.md](ui-oracle-test.md) | An independent test of the UI's frames, keys and sound against the oracle. *superseded* | 2026-11-28 |
| [ui-test-fixes.md](ui-test-fixes.md) | The fixes after that test (wave shape per target, audio start). *superseded* | 2026-11-28 |

## Reviews and audits

| report | question it answers | date |
|---|---|---|
| [feature-gap-audit.md](feature-gap-audit.md) | Which features of GORILLA.BAS were missing or unverified in the port? Most rows are now closed. | 2026-11-26 |
| [overnight-review.md](overnight-review.md) | An independent review of PRs #61 to #80. *superseded* | 2026-11-28 |
| [round-review-3.md](round-review-3.md) | An independent review of PRs #82 to #90 and the docs. *superseded* | 2026-11-28 |
| [review-3-fixes.md](review-3-fixes.md) | What was fixed after review 3. *superseded* | 2026-11-28 |
| [review-3-low-fixes.md](review-3-low-fixes.md) | The low-severity findings L1, L2, L3, L6 and L7 and their fixes. *superseded* | 2026-11-28 |
| [round-review-4.md](round-review-4.md) | An independent review of PRs #91 to #95 and the RESUME cold start. *superseded* | 2026-11-28 |
| [mutation-src-sim.md](mutation-src-sim.md) | How many code changes in `src/sim` do the tests catch? Stryker score 68.2% (74.0% of covered mutants), survivors by file (issue #228) | 2026-12-31 |
| [../hunter/results.md](../hunter/results.md) | Does a model pick games that catch surviving `src/sim` mutants better than `gen-matches`? No: baseline 1 of 20, two models 0 of 20, 60 games each (issue #312; design in [../hunter/design.md](../hunter/design.md)) | 2027-01-01 |

## Data

| file | what it is |
|---|---|
| [resign-sha-map.tsv](resign-sha-map.tsv) | Old and new commit hashes of the one-off re-sign of `main` on 2026-11-29 |
