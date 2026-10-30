import { describe, it, expect } from 'vitest';
import { DenseAttrBuffer, classifyPoint } from '../sim/collision.ts';
import { drawGorilla, dancePose, GORILLA_ATTR, GORILLA_HEIGHT } from './gorilla-sprite.ts';

function countAttr(buf: DenseAttrBuffer, w: number, h: number): number {
  let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (buf.attrAt(x, y) === GORILLA_ATTR) n++;
  return n;
}

describe('drawGorilla', () => {
  it('stamps OBJECTCOLOR so collision still reads a gorilla hit at the body', () => {
    const buf = new DenseAttrBuffer(100, 100);
    drawGorilla(buf, 50, 60, 'down');
    // chest centre
    const body = classifyPoint(buf, 50, 60 - GORILLA_HEIGHT + 14, 39);
    expect(body.kind).toBe('gorilla');
  });

  it('draws within its bounding box (feet at cx, feetY)', () => {
    const buf = new DenseAttrBuffer(100, 100);
    drawGorilla(buf, 50, 60, 'down');
    // nothing below the feet line
    for (let x = 0; x < 100; x++) expect(buf.attrAt(x, 61)).not.toBe(GORILLA_ATTR);
    // nothing above the head top (feetY - height - 1)
    for (let x = 0; x < 100; x++) expect(buf.attrAt(x, 60 - GORILLA_HEIGHT - 1)).not.toBe(GORILLA_ATTR);
  });

  it('a raised arm changes the silhouette vs arms-down', () => {
    const a = new DenseAttrBuffer(100, 100);
    const b = new DenseAttrBuffer(100, 100);
    drawGorilla(a, 50, 60, 'down');
    drawGorilla(b, 50, 60, 'left-up');
    // the raised-arm pixel region differs
    let differs = false;
    for (let y = 0; y < 100 && !differs; y++)
      for (let x = 0; x < 100; x++)
        if (a.attrAt(x, y) !== b.attrAt(x, y)) { differs = true; break; }
    expect(differs).toBe(true);
  });

  it('is deterministic', () => {
    const a = new DenseAttrBuffer(100, 100);
    const b = new DenseAttrBuffer(100, 100);
    drawGorilla(a, 50, 60, 'right-up');
    drawGorilla(b, 50, 60, 'right-up');
    expect(countAttr(a, 100, 100)).toBe(countAttr(b, 100, 100));
  });
});

describe('dancePose', () => {
  it('alternates left-up / right-up across ticks', () => {
    expect(dancePose(0)).toBe('left-up');
    expect(dancePose(1)).toBe('right-up');
    expect(dancePose(2)).toBe('left-up');
  });
});
