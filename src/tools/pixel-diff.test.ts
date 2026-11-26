import { describe, it, expect } from 'vitest';
import { defaultRegions, diffBuffers, renderDiffRgba, topConfusions, type Rgb } from './pixel-diff.ts';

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
