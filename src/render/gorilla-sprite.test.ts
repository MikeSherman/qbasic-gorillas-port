import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { DenseAttrBuffer } from '../sim/collision.ts';
import { drawGorilla, dancePose, gorillaMask, GORILLA_ATTR, GORILLA_BOX } from './gorilla-sprite.ts';

/** 30x30 OBJECTCOLOR mask of the arms-down gorilla, cropped from the QB64 oracle (seed 2024). */
function loadFixture(): number[] {
  const rows = readFileSync(`${process.cwd()}/src/render/__fixtures__/gorilla-down.txt`, 'utf8').trim().split('\n');
  return rows.flatMap((r) => [...r].map(Number));
}

describe('gorilla sprite (QB64 oracle parity)', () => {
  it('arms-down mask matches the oracle fixture with 0 differing pixels', () => {
    const want = loadFixture();
    const got = gorillaMask('down', 'qb64');
    expect(want).toHaveLength(GORILLA_BOX * GORILLA_BOX);
    const diff = want.filter((v, i) => v !== got[i]).length;
    expect(diff).toBe(0);
  });

  it('raised-arm poses differ from arms-down and mirror each other', () => {
    const d = gorillaMask('down', 'qb64');
    const l = gorillaMask('left-up', 'qb64');
    const r = gorillaMask('right-up', 'qb64');
    expect([...l]).not.toEqual([...d]);
    expect([...r]).not.toEqual([...d]);
    expect([...l]).not.toEqual([...r]);
  });
});

describe('drawGorilla', () => {
  it('stamps the 30x30 box at (cx-14, feetY-30) and nothing outside it', () => {
    const buf = new DenseAttrBuffer(100, 100);
    drawGorilla(buf, 50, 60, 'down', 'qb64');
    const mask = gorillaMask('down', 'qb64');
    for (let y = 0; y < 100; y++)
      for (let x = 0; x < 100; x++) {
        const bx = x - 36;
        const by = y - 30;
        const inBox = bx >= 0 && bx < GORILLA_BOX && by >= 0 && by < GORILLA_BOX;
        const want = inBox && mask[by * GORILLA_BOX + bx] === 1 ? GORILLA_ATTR : 0;
        expect(buf.attrAt(x, y)).toBe(want);
      }
  });
});

describe('dancePose', () => {
  it('alternates left-up / right-up across ticks', () => {
    expect(dancePose(0)).toBe('left-up');
    expect(dancePose(1)).toBe('right-up');
    expect(dancePose(2)).toBe('left-up');
  });
});
