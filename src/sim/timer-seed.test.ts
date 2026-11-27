/** timerSeed against real QB64 TIMER readings (fixture from tools/oracle/timer-readings.bas), not a restated formula. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { timerSeed } from './game.ts';

const rows = readFileSync(`${process.cwd()}/src/sim/__fixtures__/qb64-timer.txt`, 'utf8')
  .split(/\r?\n/)
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => l.split(' '));

const bits = (x: number): string => {
  const v = new DataView(new ArrayBuffer(4));
  v.setFloat32(0, x);
  return v.getUint32(0).toString(16).toUpperCase().padStart(8, '0');
};

describe('timerSeed vs real QB64 TIMER', () => {
  it('fixture holds 80 readings on both sides of 2^14 s (two SINGLE exponents)', () => {
    expect(rows.length).toBe(80);
    const secs = rows.map(([ms]) => Number(ms) / 1000);
    expect(secs.some((s) => s < 16384)).toBe(true);
    expect(secs.some((s) => s >= 16384)).toBe(true);
  });
  for (const [ms, hex] of rows) {
    it(`ms ${ms} -> ${hex}`, () => {
      const n = Number(ms);
      const d = new Date(2026, 0, 1, Math.floor(n / 3600000), Math.floor(n / 60000) % 60, Math.floor(n / 1000) % 60, n % 1000);
      expect(bits(timerSeed(d, 'qb64'))).toBe(hex);
    });
  }
});
