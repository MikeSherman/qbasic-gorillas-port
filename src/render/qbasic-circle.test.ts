/**
 * The qbasic CIRCLE against real QBasic's raster probe images (tools/dos/fixtures/qbasic-raster, committed):
 * the replays are the programs of tools/dos/probes/raster.bas and arcs.bas (see qbasic-circle.mjs).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { circleQBasic, type QBasicCircleOptions } from './qbasic-circle.ts';
import { cint } from '../sim/qb-math.ts';

const W = 640;
const H = 350;
const f32 = Math.fround;

function image(name: string): Uint8Array {
  return new Uint8Array(gunzipSync(readFileSync(`${process.cwd()}/tools/dos/fixtures/qbasic-raster/${name}.BIN.gz`)));
}

/** Replay a probe: `draw` calls C(x, y, r, colour, opts); returns the number of pixels that differ from the image. */
function diff(name: string, draw: (C: (x: number, y: number, r: number, col: number, o?: QBasicCircleOptions) => void) => void): number {
  const want = image(name);
  const buf = new Uint8Array(W * H);
  draw((x, y, r, col, o) => circleQBasic((px, py, c) => { if (px >= 0 && px < W && py >= 0 && py < H) buf[py * W + px] = c; }, x, y, r, col, o));
  let d = 0;
  for (let i = 0; i < buf.length; i++) if (buf[i] !== want[i]) d++;
  return d;
}

describe('circleQBasic equals real QBasic (0 differing pixels)', () => {
  it('IMG3: full circles r 1..30 and r 0.5..10', () => {
    expect(
      diff('IMG3', (C) => {
        for (let r = 1; r <= 30; r++) C(30 + ((r - 1) % 10) * 62, 35 + Math.floor((r - 1) / 10) * 65, r, 9 + (r % 7));
        for (let k = 1; k <= 20; k++) C(30 + ((k - 1) % 10) * 62, 240 + Math.floor((k - 1) / 10) * 50, k * 0.5, 9 + (k % 7));
      }),
    ).toBe(0);
  });

  it('IMG4: DoExplosion ring stacks at fractional centres', () => {
    expect(
      diff('IMG4', (C) => {
        for (let k = 0; k <= 11; k++) {
          const x = f32(40 + (k % 6) * 100 + k * f32(0.37));
          const y = f32(60 + Math.floor(k / 6) * 120 + k * f32(0.21));
          for (let c = 0; c <= 7; c += 0.5) C(x, y, c, 4);
        }
        for (let k = 0; k <= 5; k++) for (let c = 0; c <= 14; c += 0.5) C(60 + k * 100 + 0.5, 290.5, c, 2);
      }),
    ).toBe(0);
  });

  it('IMG5: aspect default, 1, 0.5, 2, 0.7292 and the gorilla explosion aspect -1.57 (0.43)', () => {
    expect(
      diff('IMG5', (C) => {
        C(60, 60, 40, 9);
        C(160, 60, 40, 10, { aspect: 1 });
        C(260, 60, 40, 11, { aspect: 0.5 });
        C(360, 60, 40, 12, { aspect: 2 });
        C(460, 60, 40, 13, { aspect: 0.7292 });
        for (let i = 1; i <= 16; i++) {
          C(100, 200, i, 14, { aspect: -1.57 });
          C(260, 200, i, (i % 2) + 1, { aspect: -1.57 });
        }
        for (let i = 1; i <= 48; i++) C(450, 230, i, 7, { aspect: -1.57 });
      }),
    ).toBe(0);
  });

  it('ARC4: 70 arcs r 30 (the arc count rule comes for free with the same algorithm)', () => {
    expect(
      diff('ARC4', (C) => {
        for (let j = 0; j < 7; j++)
          for (let c = 0; c < 10; c++) {
            const k = j * 10 + c;
            let s = f32(f32(0.003) + f32(k * f32(0.09)));
            if (s > f32(6.28)) s = f32(s - f32(6.28));
            let e = f32(s + f32(2.5));
            if (e > f32(6.28)) e = f32(e - f32(6.28));
            C(c * 64 + 32, j * 50 + 25, f32(30), 1 + (k % 15), { start: s, end: e });
          }
      }),
    ).toBe(0);
  });

  it('rounds the centre like CINT (half to even)', () => {
    const at = (x: number): number[] => {
      const xs: number[] = [];
      circleQBasic((px) => xs.push(px), x, 10, 1, 1);
      return xs;
    };
    expect(Math.min(...at(10.5))).toBe(cint(10.5) - 1);
    expect(Math.min(...at(11.5))).toBe(cint(11.5) - 1);
  });
});
