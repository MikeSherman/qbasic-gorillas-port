/**
 * TIMER seeds at midnight and noon against real QBasic 1.1 under DOSBox-X (tools/dos/probes/tedge.bas):
 * every TIMER value read across both edges, and the RND values after RANDOMIZE with it.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { timerSeed } from './game.ts';
import { QBasicRng } from './rng.ts';

const lines = readFileSync(`${process.cwd()}/src/sim/__fixtures__/qbasic-timer-edges.txt`, 'utf8').split(/\r?\n/);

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
/** a clock time (hundredths of a day) that DOS's TIME turns into this BIOS tick: the first such hundredth */
const dateForTick = (tick: number): Date => {
  const csec = Math.ceil((tick * 6553600) / 1193182);
  return new Date(2026, 0, 1, Math.floor(csec / 360000), Math.floor(csec / 6000) % 60, Math.floor(csec / 100) % 60, (csec % 100) * 10);
};
const ticks = lines.filter((l) => l.startsWith('tick ')).map((l) => l.split(' '));

describe('timerSeed at midnight and noon vs real QBasic', () => {
  it('fixture crosses both edges', () => {
    const t = ticks.map(([, k]) => Number(k));
    expect(t).toContain(0);
    expect(t).toContain(1573039); // last tick of the day
    expect(t).toContain(786521); // last tick before noon
    expect(t).toContain(786522);
  });
  for (const [, tick, h] of ticks) {
    it(`qbasic tick ${tick} -> ${h}`, () => {
      expect(hex(timerSeed(dateForTick(Number(tick)), 'qbasic'))).toBe(h);
    });
  }
  it('exact noon reads 43199.98 in QBasic, 43200 in QB64; the last tick of the day reads 86399.79, then 0', () => {
    expect(timerSeed(new Date(2026, 0, 1, 12, 0, 0, 0), 'qbasic')).toBe(Math.fround(43199.98));
    expect(timerSeed(new Date(2026, 0, 1, 12, 0, 0, 0), 'qb64')).toBe(43200);
    expect(timerSeed(new Date(2026, 0, 1, 23, 59, 59, 850), 'qbasic')).toBe(Math.fround(86399.79));
    expect(timerSeed(new Date(2026, 0, 1, 23, 59, 59, 860), 'qbasic')).toBe(0); // BIOS day wrapped
    expect(timerSeed(new Date(2026, 0, 1, 23, 59, 59, 990), 'qbasic')).toBe(0);
    expect(timerSeed(new Date(2026, 0, 1, 23, 59, 59, 972), 'qb64')).toBe(Math.fround(1572479 / 18.2));
    expect(timerSeed(new Date(2026, 0, 1, 23, 59, 59, 990), 'qb64')).toBe(86400);
    expect(timerSeed(new Date(2026, 0, 2, 0, 0, 0, 0), 'qbasic')).toBe(0);
  });
  it('RANDOMIZE with each value gives the same RND values as QBasic (one generator, in file order)', () => {
    for (const run of lines.join('\n').split('# --- run ').slice(1)) {
      const rng = new QBasicRng();
      for (const l of run.split('\n').filter((x) => x.startsWith('tick ') || x.startsWith('const '))) {
        const f = l.split(' ');
        const [seedHex, rnd] = f[0] === 'tick' ? [f[2]!, f.slice(4)] : [f[1]!, f.slice(3)];
        rng.randomize(single(seedHex));
        expect(rnd.map(() => hex(rng.next())), l).toEqual(rnd);
      }
    }
  });
});
