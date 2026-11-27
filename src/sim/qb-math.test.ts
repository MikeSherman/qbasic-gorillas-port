import { describe, it, expect } from 'vitest';
import { cint, clampGetNum, idiv } from './qb-math.ts';

describe('cint (QBasic CINT / banker\'s rounding, round-half-to-even)', () => {
  it('rounds non-half values normally', () => {
    expect(cint(0.4)).toBe(0);
    expect(cint(0.6)).toBe(1);
    expect(cint(2.1)).toBe(2);
    expect(cint(2.9)).toBe(3);
  });

  it('rounds exact halves to the nearest EVEN integer (this is where JS Math.round diverges)', () => {
    expect(cint(0.5)).toBe(0); // Math.round would give 1
    expect(cint(1.5)).toBe(2);
    expect(cint(2.5)).toBe(2); // Math.round would give 3
    expect(cint(3.5)).toBe(4);
    expect(cint(4.5)).toBe(4);
  });

  it('handles negative values', () => {
    expect(cint(-0.4)).toBe(0);
    expect(cint(-0.6)).toBe(-1);
    expect(cint(-1.5)).toBe(-2); // -1.5: floor=-2, diff=0.5, -2 is even -> -2
    expect(cint(-2.5)).toBe(-2); // -2.5: floor=-3, diff=0.5, -3 odd -> -2
  });

  it('is idempotent on integers', () => {
    expect(cint(5)).toBe(5);
    expect(cint(-5)).toBe(-5);
    expect(cint(0)).toBe(0);
  });
});

describe('idiv (QBasic \\ integer division, truncates toward zero)', () => {
  it('truncates positive division', () => {
    expect(idiv(7, 2)).toBe(3);
    expect(idiv(9, 4)).toBe(2);
  });

  it('truncates toward zero for negatives (NOT floor)', () => {
    expect(idiv(-7, 2)).toBe(-3); // floor would give -4
    expect(idiv(7, -2)).toBe(-3);
    expect(idiv(-7, -2)).toBe(3);
  });

  it('exact division', () => {
    expect(idiv(8, 2)).toBe(4);
    expect(idiv(0, 5)).toBe(0);
  });
});

describe('clampGetNum (live canvas input, GetNum# range 0..360)', () => {
  it('keeps in-range values and clamps the rest, so a typed 1e9 never reaches toIntegerVelocity', () => {
    expect(clampGetNum(55.5)).toBe(55.5);
    expect(clampGetNum(360)).toBe(360);
    expect(clampGetNum(361)).toBe(360);
    expect(clampGetNum(1e9)).toBe(360);
    expect(clampGetNum(-5)).toBe(0);
    expect(clampGetNum(Number.NaN)).toBe(0);
  });
});
