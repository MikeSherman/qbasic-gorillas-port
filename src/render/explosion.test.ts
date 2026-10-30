import { describe, it, expect } from 'vitest';
import { DenseAttrBuffer, classifyPoint } from '../sim/collision.ts';
import { blastRadius, explosionFrames, carveCrater, SKY_ATTR } from './explosion.ts';

describe('blastRadius', () => {
  it('is ScrHeight/50 (EGA 350 -> 7)', () => {
    expect(blastRadius(350)).toBe(7);
  });
});

describe('explosionFrames', () => {
  it('expands from 0 to R then contracts back to 0', () => {
    const f = explosionFrames(350, 1);
    expect(f[0]).toEqual({ radius: 0, expanding: true });
    const peak = Math.max(...f.map((x) => x.radius));
    expect(peak).toBe(7);
    expect(f[f.length - 1]).toEqual({ radius: 0, expanding: false });
    // first half expanding, second half contracting
    expect(f.some((x) => x.expanding)).toBe(true);
    expect(f.some((x) => !x.expanding)).toBe(true);
  });
});

describe('carveCrater', () => {
  it('sets a disc of building pixels to SKY, which collision then reads as sky', () => {
    const buf = new DenseAttrBuffer(100, 100);
    buf.fillRect(30, 30, 40, 40, 5); // a building block (attr 5)
    expect(buf.attrAt(50, 50)).toBe(5);
    carveCrater(buf, 50, 50, 7);
    // centre now sky
    expect(buf.attrAt(50, 50)).toBe(SKY_ATTR);
    expect(classifyPoint(buf, 50, 50, 39).kind).toBe('miss');
    // just outside the crater still building
    expect(buf.attrAt(50 + 9, 50)).toBe(5);
  });

  it('is idempotent (carving sky stays sky)', () => {
    const buf = new DenseAttrBuffer(50, 50);
    carveCrater(buf, 25, 25, 5);
    carveCrater(buf, 25, 25, 5);
    expect(buf.attrAt(25, 25)).toBe(SKY_ATTR);
  });
});
