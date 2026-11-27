import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseMoveFile, runMatch, type FrameEvent } from '../demo/match-frames.ts';

// Expected data is real QBasic's xHex/yHex (tools/campaign/banana-fixture.mjs from stored DOSBox-X events),
// never port output. a_crater and r_frac_seed use the default gravity (SINGLE 9.8), m_gravity20 a typed one.
const fixture = readFileSync(`${process.cwd()}/src/sim/__fixtures__/qbasic-banana.hex`, 'utf8')
  .split('\n')
  .filter((l) => l !== '' && !l.startsWith('#'))
  .map((l) => l.split(' ') as [string, string, string, string]);

describe('qbasic banana positions are bit-identical to real QBasic', () => {
  for (const match of [...new Set(fixture.map((f) => f[0]))]) {
    it(match, () => {
      const events: FrameEvent[] = [];
      runMatch(parseMoveFile(readFileSync(`${process.cwd()}/tools/oracle/matches/${match}.txt`, 'utf8')), (_n, _a, e) => events.push(e), {
        banEvery: 1,
        target: 'qbasic',
      });
      const byFrame = new Map(events.map((e) => [e.frame, e]));
      const want = fixture.filter((f) => f[0] === match);
      expect(want.length).toBeGreaterThan(10);
      const bad = want.filter(([, frame, xHex, yHex]) => {
        const p = (byFrame.get(frame) as unknown as { banana?: { xHex: string; yHex: string }; impact?: { xHex: string; yHex: string } } | undefined);
        const q = p?.banana ?? p?.impact;
        return q?.xHex !== xHex || q?.yHex !== yHex;
      });
      expect(bad.map((b) => b[1])).toEqual([]);
    });
  }
});
