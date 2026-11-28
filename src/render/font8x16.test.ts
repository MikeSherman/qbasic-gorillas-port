import { describe, expect, it } from 'vitest';
import { FONT_8X14, FIRST_CHAR, LAST_CHAR } from './font8x14.ts';
import { FONT_8X16, glyphRows16 } from './font8x16.ts';

describe('font8x16', () => {
  it('covers ASCII 32..126 with 16 rows each', () => {
    expect(FONT_8X16).toHaveLength(LAST_CHAR - FIRST_CHAR + 1);
    for (const g of FONT_8X16) expect(g).toHaveLength(16);
  });

  it('rows 1..14 are the 8x14 font (QB64 derives its 14-line font that way)', () => {
    for (let i = 0; i < FONT_8X16.length; i++) expect(FONT_8X16[i]!.slice(1, 15)).toEqual([...FONT_8X14[i]!]);
  });

  it('draws a space as blank and falls back to it outside 32..126', () => {
    expect(glyphRows16(32).every((b) => b === 0)).toBe(true);
    expect(glyphRows16(200)).toEqual(glyphRows16(32));
  });
});
