/**
 * Regression gate: the port's opening frame must equal the QB64 oracle's,
 * pixel for pixel in attr space. Fixtures are run-length encoded attr frames
 * cropped from the oracle (tools/oracle/capture.ps1 + attr-to-rle.mjs):
 *   oracle-frame-<seed>.rle      captured with -NoHud, compared to rasterizeScene(scene)
 *   oracle-frame-<seed>-hud.rle  default capture, compared to rasterizeScene(scene, hud)
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame } from '../sim/game.ts';
import { hudTexts } from './hud.ts';
import { rasterizeScene } from './scene.ts';

const W = 640;
const H = 350;

function loadRle(name: string): Uint8Array {
  const text = readFileSync(`${process.cwd()}/src/render/__fixtures__/${name}`, 'utf8');
  const out = new Uint8Array(W * H);
  let i = 0;
  for (const line of text.split('\n')) {
    if (line.startsWith('#') || line.trim() === '') continue;
    for (const tok of line.trim().split(' ')) {
      const [a, n] = tok.split(':');
      const attr = parseInt(a!, 16);
      const run = Number(n);
      out.fill(attr, i, i + run);
      i += run;
    }
  }
  if (i !== W * H) throw new Error(`${name}: decoded ${i} pixels, expected ${W * H}`);
  return out;
}

function diffCount(want: Uint8Array, seed: number, withHud: boolean): number {
  const game = createGame({ seed, target: 'qb64' });
  const hud = withHud ? hudTexts(game, { player1Name: 'Player 1', player2Name: 'Player 2', current: 1 }) : [];
  const buf = rasterizeScene(game.cityscape, hud, 'qb64');
  let d = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (buf.attrAt(x, y) !== want[y * W + x]) d++;
  return d;
}

describe('oracle frame gate (QB64 opening frame, attr space)', () => {
  for (const seed of [2024, 7]) {
    it(`seed ${seed}, no HUD: 0 differing pixels`, () => {
      expect(diffCount(loadRle(`oracle-frame-${seed}.rle`), seed, false)).toBe(0);
    });
    it(`seed ${seed}, with HUD: 0 differing pixels`, () => {
      expect(diffCount(loadRle(`oracle-frame-${seed}-hud.rle`), seed, true)).toBe(0);
    });
  }
});
