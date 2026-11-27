/**
 * qb64 timerSeed and RND across midnight and noon against a real QB64 V2.1 run (tools/oracle/timer-edges.bas, launched
 * with a per-process TZ by tools/oracle/run-edge.ps1): every distinct TIMER value for 30 s around each edge, and the
 * RND values after RANDOMIZE with it. QB64 reads 86400 at 23:59:59.973 and exactly 43200 at 11:59:59.973.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { timerSeed } from './game.ts';
import { QBasicRng } from './rng.ts';

const text = readFileSync(`${process.cwd()}/src/sim/__fixtures__/qb64-timer-edges.txt`, 'utf8');
const runs = text.split('# --- run ').slice(1).map((r) => {
  const [name, ...rows] = r.split(/\r?\n/).filter((l) => l !== '');
  return { name: name!, rows: rows.map((l) => l.split(' ')) };
});

const hex = (x: number): string => {
  const v = new DataView(new ArrayBuffer(4));
  v.setFloat32(0, x);
  return v.getUint32(0).toString(16).toUpperCase().padStart(8, '0');
};
const single = (h: string): number => {
  const v = new DataView(new ArrayBuffer(4));
  v.setUint32(0, parseInt(h, 16));
  return v.getFloat32(0);
};
/** the local clock at `ms` since midnight (ms is TIMER(.001), which is the wall clock to the millisecond) */
const at = (ms: number): Date => new Date(2026, 0, 1, 0, 0, 0, ms);

describe('qb64 timerSeed across midnight and noon vs a real QB64 run', () => {
  it('the log crosses both edges', () => {
    const t = runs.flatMap((r) => r.rows.map((f) => f[3]!));
    expect(t).toContain('86400'); // 23:59:59.973
    expect(t).toContain('0'); // first tick of the next day
    expect(t).toContain('43200'); // 11:59:59.973: exact noon is read
    expect(runs.map((r) => r.name)).toEqual(['midnight50', 'noon50', 'midnight59', 'noon59']);
  });
  for (const run of runs) {
    it(`${run.name}: every TIMER value (${run.rows.length}) equals timerSeed of the clock`, () => {
      for (const [, ms, h] of run.rows) expect(hex(timerSeed(at(Number(ms)), 'qb64')), `${run.name} ${ms}`).toBe(h);
    });
    it(`${run.name}: RANDOMIZE with each value gives QB64's RND values (one generator, in file order)`, () => {
      const rng = new QBasicRng();
      for (const [, ms, h, , ...rnd] of run.rows) {
        rng.randomize(single(h!));
        expect(rnd.map(() => hex(rng.next())), `${run.name} ${ms}`).toEqual(rnd);
      }
    });
  }
});
