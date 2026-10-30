import { describe, it, expect } from 'vitest';
import { DenseAttrBuffer } from '../sim/collision.ts';
import { drawSun, SUN_ATTR, SUN_RADIUS } from './sun.ts';

describe('drawSun', () => {
  it('fills the body disc with SUN_ATTR at the centre', () => {
    const buf = new DenseAttrBuffer(120, 120);
    drawSun(buf, 60, 40, 'happy');
    expect(buf.attrAt(60, 40 - 10)).toBe(SUN_ATTR); // inside disc, above eyes/mouth
  });

  it('rays extend beyond the disc radius', () => {
    const buf = new DenseAttrBuffer(120, 120);
    drawSun(buf, 60, 40, 'happy');
    // horizontal ray reaches +-20, well past r=12
    expect(buf.attrAt(60 + 18, 40)).toBe(SUN_ATTR);
    expect(buf.attrAt(60 - 18, 40)).toBe(SUN_ATTR);
    expect(SUN_RADIUS).toBe(12);
  });

  it('happy vs shock moods produce different mouths', () => {
    const a = new DenseAttrBuffer(120, 120);
    const b = new DenseAttrBuffer(120, 120);
    drawSun(a, 60, 40, 'happy');
    drawSun(b, 60, 40, 'shock');
    let differs = false;
    for (let y = 40; y < 52 && !differs; y++)
      for (let x = 54; x <= 66; x++)
        if (a.attrAt(x, y) !== b.attrAt(x, y)) { differs = true; break; }
    expect(differs).toBe(true);
  });

  it('has eyes (sky cut-outs) inside the disc', () => {
    const buf = new DenseAttrBuffer(120, 120);
    drawSun(buf, 60, 40, 'happy');
    expect(buf.attrAt(60 - 4, 40 - 3)).toBe(0); // left eye region
    expect(buf.attrAt(60 + 4, 40 - 3)).toBe(0); // right eye region
  });

  it('is deterministic', () => {
    const a = new DenseAttrBuffer(120, 120);
    const b = new DenseAttrBuffer(120, 120);
    drawSun(a, 60, 40, 'happy');
    drawSun(b, 60, 40, 'happy');
    for (let y = 20; y < 60; y++)
      for (let x = 40; x < 80; x++)
        expect(a.attrAt(x, y)).toBe(b.attrAt(x, y));
  });
});
