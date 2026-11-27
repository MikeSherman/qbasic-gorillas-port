import { describe, expect, it } from 'vitest';
import { parseMoveFile, runMatch } from '../demo/match-frames.ts';
import { generateMatch, matchName } from './gen-matches.ts';

describe('gen-matches', () => {
  it('is deterministic and names files by campaign seed and index', () => {
    const a = generateMatch(5, 2);
    expect(a.name).toBe(matchName(5, 2));
    expect(generateMatch(5, 2).text).toBe(a.text);
    expect(generateMatch(5, 3).text).not.toBe(a.text);
    expect(matchName(-5, 1)).toBe('cgn5_001');
  });

  it('writes a whole game: every round ends, integer velocity >= 2, replays through match-frames', () => {
    const m = generateMatch(7, 1);
    expect(m.complete).toBe(true);
    const mf = parseMoveFile(m.text);
    expect(mf.seeds).toHaveLength(m.rounds);
    expect(mf.throws).toHaveLength(m.throws);
    for (const t of mf.throws) expect(t.velocity).toBeGreaterThanOrEqual(2);
    let finals = 0;
    runMatch(mf, (name) => {
      if (/^r\d+-final$/.test(name)) finals++;
    }, { banEvery: 50 });
    expect(finals).toBe(m.rounds);
  });

  it('frac mode writes fractional seeds and decimal velocities the parser takes; off leaves edge files unchanged', () => {
    expect(generateMatch(11, 2, { edge: true, frac: false }).text).toBe(generateMatch(11, 2, { edge: true }).text);
    let fracSeeds = 0;
    let decVel = 0;
    for (let i = 1; i <= 6; i++) {
      const m = generateMatch(21, i, { edge: true, frac: true });
      expect(m.complete).toBe(true);
      const mf = parseMoveFile(m.text);
      fracSeeds += mf.seeds.filter((s) => !Number.isInteger(s)).length;
      decVel += (m.text.match(/^throw \S+ \d+\.\d+/gm) ?? []).length;
    }
    expect(fracSeeds).toBeGreaterThan(0);
    expect(decVel).toBeGreaterThan(0);
  });

  it('edge mode keeps campaign-1 files unchanged and writes parseable gravity/names/rounds games', () => {
    expect(generateMatch(7, 1, { edge: false }).text).toBe(generateMatch(7, 1).text);
    let withGravity = 0;
    for (let i = 1; i <= 6; i++) {
      const m = generateMatch(11, i, { edge: true });
      const mf = parseMoveFile(m.text);
      expect(mf.rounds).toBe(m.rounds);
      if (mf.gravity !== undefined) withGravity++;
      for (const t of mf.throws) expect(Number.isInteger(t.velocity)).toBe(true);
    }
    expect(withGravity).toBeGreaterThan(0);
  });
});
