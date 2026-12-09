# Parity gates

For AI coding agents. These tests compare the port with committed fixtures captured from the
original, so a plain clone can run them without the original. What each gate checks and how the
fixtures were made: [`ARCHITECTURE.md`](../../ARCHITECTURE.md#tests-and-gates).

## The gates must stay green

A change that turns one of these red is wrong until proven otherwise.

- `src/render/oracle-frame-gate.test.ts`: opening frames at 0 differing pixels.
- `src/demo/midgame-oracle-gate.test.ts`: frame hashes and banana and flight-end impact bits of the
  20 scripted matches.
- `src/demo/dos-gate.test.ts`: the qbasic target against real-QBasic frames (`dos-<match>.hashes`
  and `dos-crop-*.rle`). It is a ratchet: it fails only when a result gets worse than its baseline.
- `src/sim/qbasic-banana.test.ts`, `src/sim/timer-seed-edges.test.ts` and
  `src/sim/timer-seed-qb64-edges.test.ts`: real-QBasic and QB64 numeric fixtures.
- `src/ui/` tests: the page draws only what the original draws, plus Tab for AI vs AI. Full screen
  (F, Alt+Enter, double-click) and M (mute) draw nothing.

`npm run check` runs all of them.

## When a gate goes red

- Do not update a fixture or hash to make a gate pass. Find the cause.
- If the original really differs, say so in an issue, with the oracle evidence, and change the gate
  in its own PR.
- When the oracle tooling is broken, fix `tools/`. Never bend `src/` to fit the oracle tooling.
- When the port and the oracle disagree, do not change `src/` until the oracle capture is shown
  correct. Report the mismatch; the oracle decides.

## Fixture guard

A PR that changes a gate fixture (`src/**/__fixtures__/**`, `tools/dos/fixtures/**`) or one of the
gate test files named above (the `src/ui/` tests are not in its list) fails the required `fixture-guard` check unless it has the label
`fixture-change`. Add the label only to the PR whose purpose is that gate change, and say in the PR
why the original differs. The file list is in `tools/check-fixture-change.mjs`.

One exception: a PR that improves the qbasic target may lower the DOS ratchet baseline in the same
PR (`npx tsx src/demo/dos-ratchet.ts` for the frame kinds, `CROP_BASELINE` in
`src/demo/dos-gate.test.ts`). Give it the `fixture-change` label and state the reason in the PR.
A baseline is never raised.
