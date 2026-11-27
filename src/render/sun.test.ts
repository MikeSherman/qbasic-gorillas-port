import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { DenseAttrBuffer } from '../sim/collision.ts';
import { drawSun, SUN_ATTR, SUN_RADIUS } from './sun.ts';

describe('drawSun', () => {
  it('fills the body disc with SUN_ATTR at the centre', () => {
    const buf = new DenseAttrBuffer(120, 120);
    drawSun(buf, 60, 40, 'happy', 'qb64');
    expect(buf.attrAt(60, 40 - 10)).toBe(SUN_ATTR); // inside disc, above eyes/mouth
  });

  it('rays extend beyond the disc radius', () => {
    const buf = new DenseAttrBuffer(120, 120);
    drawSun(buf, 60, 40, 'happy', 'qb64');
    // horizontal ray reaches +-20, well past r=12
    expect(buf.attrAt(60 + 18, 40)).toBe(SUN_ATTR);
    expect(buf.attrAt(60 - 18, 40)).toBe(SUN_ATTR);
    expect(SUN_RADIUS).toBe(12);
  });

  it('happy vs shock moods produce different mouths', () => {
    const a = new DenseAttrBuffer(120, 120);
    const b = new DenseAttrBuffer(120, 120);
    drawSun(a, 60, 40, 'happy', 'qb64');
    drawSun(b, 60, 40, 'shock', 'qb64');
    let differs = false;
    for (let y = 40; y < 52 && !differs; y++)
      for (let x = 54; x <= 66; x++)
        if (a.attrAt(x, y) !== b.attrAt(x, y)) { differs = true; break; }
    expect(differs).toBe(true);
  });

  it('has eyes (sky cut-outs) inside the disc', () => {
    const buf = new DenseAttrBuffer(120, 120);
    drawSun(buf, 60, 40, 'happy', 'qb64');
    expect(buf.attrAt(60 - 3, 40 - 2)).toBe(0); // left eye (PSET 0)
    expect(buf.attrAt(60 + 3, 40 - 2)).toBe(0); // right eye
  });

  it('is deterministic', () => {
    const a = new DenseAttrBuffer(120, 120);
    const b = new DenseAttrBuffer(120, 120);
    drawSun(a, 60, 40, 'happy', 'qb64');
    drawSun(b, 60, 40, 'happy', 'qb64');
    for (let y = 20; y < 60; y++)
      for (let x = 40; x < 80; x++)
        expect(a.attrAt(x, y)).toBe(b.attrAt(x, y));
  });
});

describe('drawSun oracle parity', () => {
  it('happy sun matches the QB64 oracle mask (seed 2024, box 298..342 x 7..43) with 0 differing pixels', () => {
    const rows = readFileSync(`${process.cwd()}/src/render/__fixtures__/sun-happy.txt`, 'utf8').trim().split('\n');
    const buf = new DenseAttrBuffer(640, 350);
    drawSun(buf, 320, 25, 'happy', 'qb64');
    let diff = 0;
    rows.forEach((r, j) => [...r].forEach((c, i) => {
      if ((buf.attrAt(298 + i, 7 + j) === SUN_ATTR ? '1' : '0') !== c) diff++;
    }));
    expect(rows).toHaveLength(37);
    expect(diff).toBe(0);
  });
});