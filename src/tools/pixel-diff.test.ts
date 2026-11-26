import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { hudBoxes, defaultRegions, diffBuffers, renderDiffRgba, topConfusions, type Rgb } from './pixel-diff.ts';

const pal: Rgb[] = Array.from({ length: 16 }, (_, i) => ({ r: i * 16, g: 0, b: 0 }));

describe('diffBuffers', () => {
  it('identical buffers -> 0 differences and no bbox', () => {
    const a = new Uint8Array(20 * 10).fill(3);
    const r = diffBuffers(a, a.slice(), 20, 10, pal, pal);
    expect(r.attrDiff).toBe(0);
    expect(r.rgbDiff).toBe(0);
    expect(r.bbox).toBeNull();
  });

  it('one differing pixel -> count 1, 1x1 bbox, confusion cell', () => {
    const a = new Uint8Array(20 * 10);
    const b = a.slice();
    b[4 * 20 + 7] = 5;
    const r = diffBuffers(a, b, 20, 10, pal, pal);
    expect(r.attrDiff).toBe(1);
    expect(r.rgbDiff).toBe(1);
    expect(r.bbox).toEqual({ x0: 7, y0: 4, x1: 7, y1: 4 });
    expect(r.confusion[0]![5]).toBe(1);
    expect(topConfusions(r.confusion)).toEqual([{ oracle: 0, port: 5, count: 1 }]);
  });

  it('same attr different palette counts only in RGB space', () => {
    const a = new Uint8Array(4).fill(1);
    const palB = pal.map((c) => ({ ...c, g: 9 }));
    const r = diffBuffers(a, a.slice(), 2, 2, pal, palB);
    expect(r.attrDiff).toBe(0);
    expect(r.rgbDiff).toBe(4);
  });

  it('region ownership: first match wins, remainder is other', () => {
    const w = 640;
    const h = 350;
    const a = new Uint8Array(w * h);
    const b = a.slice();
    b[5 * w + 300] = 1; // inside sun box (and hud rows) -> sun
    b[100 * w + 10] = 1; // other
    b[340 * w + 10] = 1; // bottom
    b[150 * w + 160] = 1; // gorilla1 (156,135) box
    const r = diffBuffers(a, b, w, h, pal, pal, defaultRegions([[156, 135]], h));
    expect(r.regions).toMatchObject({ gorilla1: 1, sun: 1, hud: 0, bottom: 1, other: 1 });
    expect(Object.values(r.regions).reduce((s, n) => s + n, 0)).toBe(r.attrDiff);
  });

  it('attributes a diff at the sprite right edge to gorilla1 (box is x..x+29, not centred)', () => {
    const rows = readFileSync(`${process.cwd()}/src/render/__fixtures__/gorilla-down.txt`, 'utf8').trim().split('\n');
    let maxX = 0;
    let maxY = 0;
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '1' && x >= maxX) { maxX = x; maxY = y; } }));
    const [gx, gy] = [156, 135]; // oracle JSON: PUT left x, top y
    const w = 640;
    const a = new Uint8Array(w * 350);
    const b = a.slice();
    b[(gy + maxY) * w + gx + maxX] = 1; // sprite's right-most set pixel
    b[(gy + 29) * w + gx + 29] = 1; // last pixel of the 30x30 box
    b[(gy + 29) * w + gx + 30] = 1; // one past the box -> other
    const r = diffBuffers(a, b, w, 350, pal, pal, defaultRegions([[gx, gy]]));
    expect(r.regions).toMatchObject({ gorilla1: 2, other: 1 });
  });

  it('hud claims only text cells; buildings in the HUD rows fall to other', () => {
    const w = 640;
    const a = new Uint8Array(w * 350);
    const b = a.slice();
    b[5 * w + 10] = 1; // row 1, inside "Player 1" (x 0-63)
    b[5 * w + 200] = 1; // row 1, no text -> other
    b[310 * w + 280] = 1; // row 23, inside "0>Score<0" (x 272-343)
    b[310 * w + 100] = 1; // row 23, no text -> other
    const r = diffBuffers(a, b, w, 350, pal, pal, defaultRegions([]));
    expect(r.regions).toMatchObject({ hud: 2, other: 2 });
  });

  it('hudBoxes follows LOCATE/Center (CINT half-even)', () => {
    expect(hudBoxes('Player 1', 'Player 2', '0>Score<0')).toEqual([
      { x0: 0, y0: 0, x1: 63, y1: 13 },
      { x0: 560, y0: 0, x1: 623, y1: 13 },
      { x0: 272, y0: 308, x1: 343, y1: 321 },
    ]);
    // 10-char score: col = 40 - 5.5 = 34.5 -> CINT 34 (half-even)
    expect(hudBoxes('a', 'b', '10>Score<0')[2]).toEqual({ x0: 264, y0: 308, x1: 343, y1: 321 });
  });

  it('reports the wind arrow rows separately from bottom', () => {
    const w = 640;
    const a = new Uint8Array(w * 350);
    const b = a.slice();
    b[345 * w + 330] = 2; // wind arrow
    b[338 * w + 330] = 2; // building bottom strip
    const r = diffBuffers(a, b, w, 350, pal, pal, defaultRegions([]));
    expect(r.regions).toMatchObject({ windarrow: 1, bottom: 1 });
  });

  it('rejects a size mismatch', () => {
    expect(() => diffBuffers(new Uint8Array(3), new Uint8Array(4), 2, 2, pal, pal)).toThrow(/size mismatch/);
  });
});

describe('renderDiffRgba', () => {
  it('draws the bbox in red and keeps differing pixels in oracle colour', () => {
    const a = new Uint8Array(5 * 5).fill(2);
    const b = a.slice();
    b[2 * 5 + 2] = 4;
    const bbox = { x0: 1, y0: 1, x1: 3, y1: 3 };
    const img = renderDiffRgba(a, b, 5, 5, pal, bbox);
    const px = (x: number, y: number) => Array.from(img.slice((y * 5 + x) * 4, (y * 5 + x) * 4 + 3));
    expect(px(1, 1)).toEqual([255, 0, 0]);
    expect(px(2, 2)).toEqual([32, 0, 0]);
    expect(px(0, 0)[0]).toBe(px(0, 0)[1]); // dimmed grey
  });
});
