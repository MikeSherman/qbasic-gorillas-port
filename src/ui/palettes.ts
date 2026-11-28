import { buildGorillaPalette, DEFAULT_EGA_ATTR_TO_MASTER, decodeEga6bit, type RGB } from '../render/ega-palette.ts';

/** SCREEN 0 text screens use the default EGA/VGA attribute colours (no SetScreen remap yet). */
export function buildDefaultPalette(): RGB[] {
  return DEFAULT_EGA_ATTR_TO_MASTER.map((m) => decodeEga6bit(m));
}

/** SCREEN 9 game screens use the SetScreen remap. */
export const buildGamePalette = buildGorillaPalette;
