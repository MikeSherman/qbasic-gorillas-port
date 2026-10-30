import { describe, it, expect } from 'vitest';
import { QBasicRng } from './rng.ts';

describe('QBasicRng (QuickBASIC LCG: seed = (seed*214013 + 2531011) mod 2^24)', () => {
  it('is deterministic: same seed produces the same sequence', () => {
    const a = new QBasicRng(12345);
    const b = new QBasicRng(12345);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('different seeds diverge', () => {
    const a = new QBasicRng(1);
    const b = new QBasicRng(2);
    expect(a.next()).not.toBe(b.next());
  });

  it('next() stays within [0, 1)', () => {
    const rng = new QBasicRng(99);
    for (let i = 0; i < 10000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('matches the LCG recurrence exactly for a known seed', () => {
    // From seed 0: seed = (0*214013 + 2531011) mod 2^24 = 2531011
    const rng = new QBasicRng(0);
    expect(rng.next()).toBeCloseTo(2531011 / 0x1000000, 12);
    expect(rng.getSeed()).toBe(2531011);
    // Next: (2531011*214013 + 2531011) mod 2^24
    const expected2 = (2531011 * 214013 + 2531011) % 0x1000000;
    rng.next();
    expect(rng.getSeed()).toBe(expected2);
  });

  it('fnRan(x) returns integers in [1, x] inclusive (FnRan from GORILLA.BAS)', () => {
    const rng = new QBasicRng(777);
    for (let i = 0; i < 5000; i++) {
      const r = rng.fnRan(6);
      expect(Number.isInteger(r)).toBe(true);
      expect(r).toBeGreaterThanOrEqual(1);
      expect(r).toBeLessThanOrEqual(6);
    }
  });

  it('fnRan covers the full range across many draws', () => {
    const rng = new QBasicRng(42);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) seen.add(rng.fnRan(6));
    expect(seen).toEqual(new Set([1, 2, 3, 4, 5, 6]));
  });
});
