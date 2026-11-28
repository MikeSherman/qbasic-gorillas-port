import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseMoveFile, runMatch } from './match-frames.ts';
import { runUiMatch } from './ui-frames.ts';
import type { RenderTarget } from '../sim/target.ts';

const load = (n: string) => parseMoveFile(readFileSync(`tools/oracle/matches/${n}.txt`, 'utf8'));
const simFrames = (n: string, target: RenderTarget) => {
  const out: { name: string; attrs: Uint8Array }[] = [];
  runMatch(load(n), (name, attrs) => out.push({ name, attrs }), { target });
  return out;
};

describe('ui-frames: the page\'s own frames for a scripted match', () => {
  // the UI types the match in and shows the board; its frames must be the sim's frames, name for name and pixel for pixel
  for (const target of ['qb64', 'qbasic'] as const) {
    for (const m of ['a_crater', 'o_names_rounds']) {
      it(`${m} under ${target}: same frames as match-frames`, () => {
        const ui = runUiMatch(load(m), target);
        const sim = simFrames(m, target);
        expect(ui.map((f) => f.name)).toEqual(sim.map((f) => f.name));
        for (let i = 0; i < sim.length; i++) expect(Buffer.compare(ui[i]!.attrs, sim[i]!.attrs), ui[i]!.name).toBe(0);
      });
    }
  }

  it('refuses a match whose inputs the page cannot take (velocity above 360)', () => {
    expect(() => runUiMatch(load('p_x87_corners'), 'qbasic')).toThrow(/cannot take/);
  });
});
