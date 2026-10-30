import { describe, it, expect } from 'vitest';
import {
  decodeEga6bit,
  buildGorillaPalette,
  GORILLA_PALETTE_REMAP,
  toHex,
  type RGB,
} from './ega-palette.ts';

describe('decodeEga6bit (6-bit rgbRGB -> RGB)', () => {
  it('0 -> black', () => {
    expect(decodeEga6bit(0)).toEqual({ r: 0, g: 0, b: 0 });
  });

  it('63 (all bits set) -> white', () => {
    expect(decodeEga6bit(63)).toEqual({ r: 255, g: 255, b: 255 });
  });

  it('masks to 6 bits', () => {
    expect(decodeEga6bit(0xc0 | 63)).toEqual(decodeEga6bit(63));
  });

  it('each channel has 4 distinct levels (0,85,170,255) with correct EGA bit order', () => {
    // bit2 = red PRIMARY (high) -> level 2 = 170
    expect(decodeEga6bit(0b000100)).toEqual({ r: 170, g: 0, b: 0 });
    // bit5 = red SECONDARY (low) -> level 1 = 85
    expect(decodeEga6bit(0b100000)).toEqual({ r: 85, g: 0, b: 0 });
    // both red bits -> level 3 = 255
    expect(decodeEga6bit(0b100100)).toEqual({ r: 255, g: 0, b: 0 });
  });

  it('master 46 is the TAN gorilla colour (verified vs GORILLA.BAS PALETTE OBJECTCOLOR,46)', () => {
    expect(decodeEga6bit(46)).toEqual({ r: 255, g: 170, b: 85 });
  });

  it('master 1 (background) is a mid blue, not near-black', () => {
    expect(decodeEga6bit(1)).toEqual({ r: 0, g: 0, b: 170 });
  });

  it('channels are independent (green only)', () => {
    const c = decodeEga6bit(0b010010); // g hi + G lo -> green level 3
    expect(c).toEqual({ r: 0, g: 255, b: 0 });
  });
});

describe('buildGorillaPalette (SetScreen remap applied)', () => {
  const pal = buildGorillaPalette();

  it('has 16 attribute entries', () => {
    expect(pal).toHaveLength(16);
  });

  it('every entry is a valid RGB in 0..255', () => {
    for (const c of pal) {
      for (const ch of [c.r, c.g, c.b]) {
        expect(ch).toBeGreaterThanOrEqual(0);
        expect(ch).toBeLessThanOrEqual(255);
      }
    }
  });

  it('attribute 0 (background) is remapped to master 1 (dark blue), not black', () => {
    // remap says 0 -> 1; master 1 = 0b000001 = blue low bit -> blue level 1
    expect(pal[0]).toEqual(decodeEga6bit(1));
    expect(pal[0]).not.toEqual({ r: 0, g: 0, b: 0 });
  });

  it('attribute 9 is remapped to master 63 (white)', () => {
    expect(pal[9]).toEqual({ r: 255, g: 255, b: 255 });
  });

  it('remap table matches the GORILLA.BAS SetScreen values', () => {
    expect(GORILLA_PALETTE_REMAP).toMatchObject({
      0: 1, 1: 46, 2: 44, 3: 54, 5: 7, 6: 4, 7: 3, 9: 63,
    });
  });

  it('an un-remapped attribute keeps its EGA default', () => {
    // attribute 4 is not in the remap -> keeps default master 4
    expect(pal[4]).toEqual(decodeEga6bit(4));
  });
});

describe('toHex', () => {
  it('formats RGB as #rrggbb', () => {
    expect(toHex({ r: 255, g: 0, b: 0 } as RGB)).toBe('#ff0000');
    expect(toHex({ r: 0, g: 170, b: 85 } as RGB)).toBe('#00aa55');
  });
});
