import { describe, it, expect } from 'vitest';
import { DEFAULT_SEED, parseSeed, provenanceWarnings } from './compare-lib.ts';

describe('parseSeed', () => {
  it('keeps seed 0 (not the default)', () => {
    expect(parseSeed('0')).toBe(0);
  });
  it('defaults only when the argument is missing', () => {
    expect(parseSeed(undefined)).toBe(DEFAULT_SEED);
  });
  it('accepts negative and large integers', () => {
    expect(parseSeed('-5')).toBe(-5);
    expect(parseSeed('99999')).toBe(99999);
  });
  it('rejects NaN, blanks and non-integers', () => {
    expect(parseSeed('abc')).toBeNull();
    expect(parseSeed('')).toBeNull();
    expect(parseSeed('1.5')).toBeNull();
  });
});

describe('provenanceWarnings', () => {
  it('warns on a dirty tree', () => {
    expect(provenanceWarnings({ dirty: true, srcCommitTime: null, sceneMtimeMs: null })).toHaveLength(1);
  });
  it('warns when the scene attr predates the last src commit', () => {
    const w = provenanceWarnings({ dirty: false, srcCommitTime: 2000, sceneMtimeMs: 1_000_000 });
    expect(w.join()).toMatch(/older/);
  });
  it('is quiet for a clean tree and a fresh scene', () => {
    expect(provenanceWarnings({ dirty: false, srcCommitTime: 1000, sceneMtimeMs: 2_000_000 })).toEqual([]);
  });
});
