/**
 * EGA palette decode + the game's SetScreen remap.
 *
 * EGA SCREEN 9 shows 16 active attributes, each selected from a 64-colour
 * master palette. A palette entry is a 6-bit number: 2 bits per channel in the
 * bit order rgbRGB (low RGB = the three "low-intensity" bits, high rgb = the
 * three "high-intensity" bits). Each channel's 2-bit value {0,1,2,3} maps to an
 * 8-bit level. [VW] gorilla-research-findings: EGA 64-colour 6-bit RGB.
 *
 * GORILLA.BAS SUB SetScreen remaps attributes [VS]:
 *   PALETTE 0,1; 1,46; 2,44; 3,54; 5,7; 6,4; 7,3; 9,63
 * i.e. attribute 0 -> master colour 1, attr 1 -> 46, etc. Attributes not listed
 * keep the EGA default palette entry for that index.
 *
 * Research source: gorilla-research-findings (artifact).
 */

export interface RGB {
  r: number;
  g: number;
  b: number;
}

/** 2-bit channel value (0..3) -> 8-bit level. Even spread across 0..255. */
const LEVEL = [0, 85, 170, 255] as const;

/**
 * Decode a 6-bit EGA master-palette number (0..63) to RGB.
 *
 * EGA bit layout (verified against GORILLA.BAS: PALETTE OBJECTCOLOR,46 must be
 * the tan gorilla, not magenta): value bits, high to low, are
 *   bit5 bit4 bit3 bit2 bit1 bit0  =  r  g  b  R  G  B
 * where lowercase r/g/b are the SECONDARY (low-intensity) channel bits and
 * uppercase R/G/B are the PRIMARY (high-intensity) bits. Each channel's 2-bit
 * level is (primary<<1 | secondary):
 *   red   level = (bit2 << 1) | bit5
 *   green level = (bit1 << 1) | bit4
 *   blue  level = (bit0 << 1) | bit3
 * This yields master 46 (101110) -> rgb(255,170,85) tan, matching the game.
 */
export function decodeEga6bit(value: number): RGB {
  const v = value & 0x3f;
  const rSec = (v >> 5) & 1;
  const gSec = (v >> 4) & 1;
  const bSec = (v >> 3) & 1;
  const rPri = (v >> 2) & 1;
  const gPri = (v >> 1) & 1;
  const bPri = v & 1;
  return {
    r: LEVEL[(rPri << 1) | rSec]!,
    g: LEVEL[(gPri << 1) | gSec]!,
    b: LEVEL[(bPri << 1) | bSec]!,
  };
}

/**
 * Default EGA 16-colour attribute -> master-palette-number mapping (the
 * standard power-on EGA palette for the 16 default attributes).
 */
export const DEFAULT_EGA_ATTR_TO_MASTER: readonly number[] = [
  0, 1, 2, 3, 4, 5, 20, 7, 56, 57, 58, 59, 60, 61, 62, 63,
];

/** The GORILLA.BAS SetScreen remap [VS]: attribute -> master colour number. */
export const GORILLA_PALETTE_REMAP: Readonly<Record<number, number>> = {
  0: 1,
  1: 46,
  2: 44,
  3: 54,
  5: 7,
  6: 4,
  7: 3,
  9: 63,
};

/**
 * Build the active 16-entry attribute->RGB palette the game actually renders
 * with: start from the EGA defaults, apply the GORILLA.BAS remap, decode to RGB.
 */
export function buildGorillaPalette(): RGB[] {
  return DEFAULT_EGA_ATTR_TO_MASTER.map((master, attr) => {
    const remapped = attr in GORILLA_PALETTE_REMAP ? GORILLA_PALETTE_REMAP[attr]! : master;
    return decodeEga6bit(remapped);
  });
}

/** Convenience: '#rrggbb' for a decoded colour. */
export function toHex({ r, g, b }: RGB): string {
  const h = (n: number) => n.toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}
