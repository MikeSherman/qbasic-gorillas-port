import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vite.config';

// Used only by `npm run test:mutation` (stryker.config.json): the tests in src/sim only.
// Stryker's instrumented code runs about 25 times slower. With every test under src/, the initial
// run alone took over 17 minutes and the DOS ratchet test (src/demo/dos-gate.test.ts) hit its own
// 5-minute limit, so the frame gates in src/render, src/demo and src/tools are not part of this run.
// The three AI-vs-AI tests in src/sim/player.test.ts (full matches, about 200 s instrumented) cover
// almost every mutant, which put one run past 2 hours, so they are skipped here too.
// shortcut: a mutant that only those tests would catch shows here as a survivor; the report says so.
// MUTATION_GATES=1 adds the two gates that hold the committed real-QBasic and QB64 fixtures
// (src/demo/__fixtures__): the QB64 frame and banana-bit gate and the real-QBasic ratchet. Used for the
// x87 and RNG files only (long-double.ts, rng.ts, qb-math.ts), where the issue asks for that check.
const gates = process.env.MUTATION_GATES === '1'
  ? ['src/demo/midgame-oracle-gate.test.ts', 'src/demo/dos-gate.test.ts']
  : [];

const skipped = [
  'a Player is a pure function of the view',
  'two AIs play a full deterministic match',
  'the aimer has a high HIT RATE',
];

export default mergeConfig(
  base,
  defineConfig({
    test: {
      include: ['src/sim/**/*.test.ts', ...gates],
      testNamePattern: `^(?!.*(${skipped.join('|')}))`,
      // Stryker sets its own per-mutant timeout; this only covers the slower initial run.
      testTimeout: 900_000,
    },
  }),
);
