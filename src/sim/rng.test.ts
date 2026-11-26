import { describe, it, expect } from 'vitest';
import { QBasicRng } from './rng.ts';

describe('QBasicRng (QB64 RANDOMIZE/RND: state*16598013 + 12820163 mod 2^24)', () => {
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

  it('starts at QB64 rnd_seed 327680 and steps (s*16598013 + 12820163) & 0xFFFFFF', () => {
    const rng = new QBasicRng();
    expect(rng.getSeed()).toBe(327680);
    const expected = Number((327680n * 16598013n + 12820163n) & 0xffffffn);
    expect(rng.next()).toBe(expected / 0x1000000);
    expect(rng.getSeed()).toBe(expected);
  });

  it('RANDOMIZE mixes the high word of the double into bits 8..23 (2024 -> 0xE09F00)', () => {
    // 2024.0 = 0x409FA000_00000000; m = 0x409FA000; m ^= m >>> 16 -> 0x409FE09F; (m & 0xffff) << 8
    expect(new QBasicRng(2024).getSeed()).toBe(0xe09f00);
  });

  it('RANDOMIZE keeps the low byte of the current state (why one generator is carried across rounds)', () => {
    const rng = new QBasicRng(2024);
    rng.next();
    const low = rng.getSeed() & 0xff;
    rng.randomize(7);
    expect(rng.getSeed() & 0xff).toBe(low);
    expect(QBasicRng.fromState(rng.getSeed()).getSeed()).toBe(rng.getSeed());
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
