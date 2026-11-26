import { describe, it, expect } from 'vitest';
import { DenseAttrBuffer } from './collision.ts';
import { createGame } from './game.ts';
import { rasterizeScene } from '../render/scene.ts';
import { pointAt, qbRound, eraseInput, plotShot, doShot, bananaAt, type GorillaBox } from './play-shot.ts';

describe('QB64 rounding', () => {
  it('rounds half to even and through float32', () => {
    expect([0.5, 1.5, 2.5, 100.7, -0.5].map(qbRound)).toEqual([0, 2, 2, 101, 0]);
    expect(qbRound(2.5000000001)).toBe(2); // float32 drops the excess
  });
  it('POINT is -1 off screen and rounds the coordinate', () => {
    const b = new DenseAttrBuffer(10, 10);
    b.setAttr(5, 5, 7);
    expect([pointAt(b, 4.6, 5.4), pointAt(b, -0.6, 0), pointAt(b, 0, 10), pointAt(b, 9.4, 9.4)]).toEqual([7, -1, -1, 0]);
  });
});

describe('bananaAt (QB64 long double evaluation)', () => {
  it('reproduces oracle x#/y# bits where plain double arithmetic is 1 ulp off', () => {
    // a_crater throw 1 (P1 30/40, wind 4), step 5: oracle y# bits 6766666666CE5D40
    const a = (30 / 180) * Math.PI;
    let t = 0;
    for (let i = 0; i < 5; i++) t += 0.1;
    const [, y] = bananaAt(156, 128, Math.cos(a) * 40, Math.sin(a) * 40, 4, 9.8, t);
    const plain = 128 + (-1 * (Math.sin(a) * 40 * t) + 0.5 * 9.8 * (t * t));
    const bits = (v: number): string => {
      const dv = new DataView(new ArrayBuffer(8));
      dv.setFloat64(0, v, true);
      return Array.from({ length: 8 }, (_, i) => dv.getUint8(i).toString(16).padStart(2, '0')).join('').toUpperCase();
    };
    expect(bits(y)).toBe('6766666666CE5D40');
    expect(bits(plain)).toBe('6666666666CE5D40');
  });
});

describe('input erase', () => {
  it('clears rows 1-4 of cols 1-30 and 50-79 only', () => {
    const b = new DenseAttrBuffer(640, 350, 6);
    eraseInput(b);
    expect([b.attrAt(0, 0), b.attrAt(239, 55), b.attrAt(392, 0), b.attrAt(631, 55)]).toEqual([0, 0, 0, 0]);
    expect([b.attrAt(240, 0), b.attrAt(391, 0), b.attrAt(0, 56), b.attrAt(632, 0)]).toEqual([6, 6, 6, 6]);
  });
});

describe('plotShot', () => {
  const gor: [GorillaBox, GorillaBox] = [{ x: 100, y: 200 }, { x: 500, y: 200 }];
  it('starts 7 px above the box top (player 1: x as is, player 2: +25) at t = 0', () => {
    for (const [player, x0] of [[1, 100], [2, 525]] as const) {
      const steps: { x: number; y: number }[] = [];
      plotShot(new DenseAttrBuffer(640, 350), { player, angle: 45, velocity: 50, wind: 0, gorillas: gor }, (k, d) => {
        if (k.startsWith('ban-') && steps.length < 1) steps.push((d as { banana: { x: number; y: number } }).banana);
      });
      expect(steps[0]).toMatchObject({ x: x0, y: 193 });
    }
  });
  it('leaves no banana pixels behind on an empty sky: only the thrower stays (arms down)', () => {
    const b = new DenseAttrBuffer(640, 350);
    const r = plotShot(b, { player: 1, angle: 45, velocity: 90, wind: 3, gorillas: gor });
    expect(r.playerHit).toBe(0);
    for (let y = 0; y < 350; y++)
      for (let x = 0; x < 640; x++) if (b.attrAt(x, y) !== 0) expect(x >= 100 && x < 130 && y >= 200 && y < 230).toBe(true);
  });
  it('seed 2024, 14 deg / 64: hits gorilla 2, player 1 wins, the explosion leaves a hole', () => {
    const g = createGame({ seed: 2024 });
    const c = g.cityscape;
    const boxes: [GorillaBox, GorillaBox] = [
      { x: c.leftGorilla.x - 14, y: c.leftGorilla.y - 30 },
      { x: c.rightGorilla.x - 14, y: c.rightGorilla.y - 30 },
    ];
    const b = rasterizeScene(c, []);
    const o = doShot(b, { player: 1, angle: 14, velocity: 64, wind: g.wind, gorillas: boxes });
    expect(o).toEqual({ hit: true, victim: 2, winner: 1 });
    // phase 3 of ExplodeGorilla leaves a radius-48 hole, so the victim's building top is gone
    expect(b.attrAt(boxes[1].x + 12, boxes[1].y + 12)).toBe(0);
  });
});