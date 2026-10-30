import { describe, it, expect } from 'vitest';
import { createAccumulator, stepsForElapsed, STEP_HZ } from './loop.ts';

describe('stepsForElapsed (fixed-timestep accumulator)', () => {
  it('STEP_HZ default is the documented 50', () => {
    expect(STEP_HZ).toBe(50);
  });

  it('exactly one step per 1/STEP_HZ seconds', () => {
    const r = stepsForElapsed(createAccumulator(), 1 / 50);
    expect(r.steps).toBe(1);
    expect(r.acc.carry).toBeCloseTo(0, 10);
  });

  it('accumulates sub-step time as carry (no step yet)', () => {
    const r = stepsForElapsed(createAccumulator(), 1 / 100); // half a step
    expect(r.steps).toBe(0);
    expect(r.acc.carry).toBeCloseTo(1 / 100, 10);
  });

  it('carry rolls over into a later step', () => {
    let acc = createAccumulator();
    let total = 0;
    for (let i = 0; i < 4; i++) {
      const r = stepsForElapsed(acc, 1 / 100); // quarter-second chunks of half-step
      total += r.steps;
      acc = r.acc;
    }
    // 4 * half-step = 2 steps total
    expect(total).toBe(2);
  });

  it('a long frame yields multiple steps', () => {
    const r = stepsForElapsed(createAccumulator(), 0.1); // 0.1s at 50Hz = 5 steps
    expect(r.steps).toBe(5);
  });

  it('clamps to maxSteps and drops backlog (no spiral of death)', () => {
    const r = stepsForElapsed(createAccumulator(), 100, 50, 240); // absurd stall
    expect(r.steps).toBe(240);
    expect(r.acc.carry).toBe(0);
  });

  it('ignores negative elapsed (clock skew)', () => {
    const r = stepsForElapsed(createAccumulator(), -5);
    expect(r.steps).toBe(0);
    expect(r.acc.carry).toBe(0);
  });

  it('is pure: same inputs -> same result', () => {
    const acc = { carry: 0.005 };
    const a = stepsForElapsed(acc, 0.03);
    const b = stepsForElapsed(acc, 0.03);
    expect(a).toEqual(b);
  });
});
