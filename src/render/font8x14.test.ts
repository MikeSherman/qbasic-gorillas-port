import { describe, it, expect } from 'vitest';
import { FONT_8X14, glyphRows, GLYPH_H, FIRST_CHAR, LAST_CHAR } from './font8x14.ts';

describe('font8x14 (QB64 SCREEN 9 glyphs)', () => {
  it('covers printable ASCII 32..126 with 14 row bytes each', () => {
    expect(FONT_8X14).toHaveLength(LAST_CHAR - FIRST_CHAR + 1);
    for (const g of FONT_8X14) expect(g).toHaveLength(GLYPH_H);
  });

  it('space is blank and every other glyph has some foreground pixels', () => {
    expect(glyphRows(32).every((b) => b === 0)).toBe(true);
    for (let c = 33; c <= 126; c++) expect(glyphRows(c).some((b) => b !== 0), `char ${c}`).toBe(true);
  });

  it("'P' matches the pixels the QB64 oracle drew at the top-left of the HUD", () => {
    const hex = glyphRows(80).map((b) => b.toString(16).padStart(2, '0')).join(' ');
    // oracle dump rows 0..13: blank / ffffff00 / 0ff00ff0 x3 / 0fffff00 / 0ff00000 x4 / ffff0000 / 3 blank
    expect(hex).toBe('00 fc 66 66 66 7c 60 60 60 60 f0 00 00 00');
  });

  it('characters outside 32..126 render as a space', () => {
    expect(glyphRows(200)).toEqual(glyphRows(32));
  });
});
