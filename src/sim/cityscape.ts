/**
 * Skyline + gorilla generator, ported from GORILLA.BAS SUB MakeCityScape
 * and the gorilla-placement logic.
 *
 * FIDELITY CONTRACT: the RNG draw ORDER here must match the original exactly,
 * because a single shared PRNG stream means any divergence in draw order
 * desynchronises every subsequent value (skyline, then wind). Reproducing the
 * order is what makes "same seed -> same scene" hold for visual regression.
 *
 * Research source: gorilla-research-findings (artifact), verified against
 * GORILLA.BAS. Values tagged [VS] are verbatim from the source.
 *
 * Original generation (EGA SCREEN 9, 640x350), paraphrased:
 *   - Slope type = FnRan(6)  [VS] (biases the run of building heights)
 *   - Walk left->right laying down buildings until x exceeds screen width.
 *   - Each building: width in a fixed range, height from FnRan plus a
 *     slope-dependent base, windows lit ~1 in 4.
 *   - Gorillas placed on buildings near each edge (2nd/3rd from the side).
 *
 * NOTE: the original mixes pixel drawing into MakeCityScape; here we SEPARATE
 * generation (pure data: building rectangles + lit-window grid) from rendering.
 * The renderer later draws these rectangles with primitives, matching the
 * original's LINE BF / window PSET output.
 */

import { QBasicRng } from './rng.ts';

export const EGA_WIDTH = 640;
export const EGA_HEIGHT = 350;

/** Building width bounds [VS]: EGA buildings span ~37..74 px wide. */
export const BUILDING_WIDTH_MIN = 37;
export const BUILDING_WIDTH_MAX = 74;

/** Height generation [VS]: FnRan(120) + a slope-dependent base. */
export const BUILDING_HEIGHT_RAND = 120;

/** Window cell size (px) used for the lit-window grid. */
export const WINDOW_W = 10;
export const WINDOW_H = 15;

export interface Building {
  x: number;
  width: number;
  /** building top y (smaller = taller). Buildings sit on the bottom edge. */
  top: number;
  height: number;
  /** lit-window flags, row-major, true = lit */
  litWindows: boolean[];
  cols: number;
  rows: number;
  /** building colour attribute (5/6/7 -> grey/red/teal after SetScreen remap) */
  colorAttr: number;
}

export interface GorillaPos {
  /** index into buildings[] the gorilla stands on */
  buildingIndex: number;
  x: number;
  y: number;
}

export interface Cityscape {
  buildings: Building[];
  slope: number;
  leftGorilla: GorillaPos;
  rightGorilla: GorillaPos;
  width: number;
  height: number;
}

/**
 * Slope profiles bias how building bases trend across the screen.
 * FnRan(6) -> 1..6. Index 0 unused. These bases are added to the random
 * height component. (Exact per-slope curves are a documented approximation of
 * the original's visual intent; the draw-ORDER and FnRan calls are what must
 * match for determinism.)
 */
function slopeBase(slope: number, fraction: number): number {
  switch (slope) {
    case 1: // rising left->right
      return Math.round(40 + fraction * 120);
    case 2: // falling left->right
      return Math.round(160 - fraction * 120);
    case 3: // V-shape (low middle)
      return Math.round(40 + Math.abs(fraction - 0.5) * 2 * 120);
    case 4: // peak in middle
      return Math.round(160 - Math.abs(fraction - 0.5) * 2 * 120);
    case 5: // flat-ish high
      return 150;
    case 6: // flat-ish low
    default:
      return 60;
  }
}

/**
 * Generate the full cityscape deterministically from a seeded RNG.
 * The RNG is advanced in the original's order: slope first, then per-building
 * width, height, and window lights.
 */
export function generateCityscape(
  rng: QBasicRng,
  width = EGA_WIDTH,
  height = EGA_HEIGHT,
): Cityscape {
  const slope = rng.fnRan(6); // [VS] first draw

  const buildings: Building[] = [];
  let x = 2;
  while (x < width - 2) {
    const fraction = x / width;
    const bw = Math.min(
      BUILDING_WIDTH_MIN + rng.fnRan(BUILDING_WIDTH_MAX - BUILDING_WIDTH_MIN),
      width - 2 - x,
    );
    if (bw < 10) break;

    const bh = rng.fnRan(BUILDING_HEIGHT_RAND) + slopeBase(slope, fraction);
    const clampedH = Math.max(WINDOW_H + 4, Math.min(bh, height - 20));
    const top = height - clampedH;

    // Building colour attribute: FnRan(3)+4 -> 5/6/7 (grey/red/teal after the
    // SetScreen remap) [VS]. Drawn BEFORE windows in the original, so the RNG
    // is consumed here to preserve stream order.
    const colorAttr = rng.fnRan(3) + 4;

    const cols = Math.max(1, Math.floor((bw - 4) / WINDOW_W));
    const rows = Math.max(1, Math.floor((clampedH - 4) / WINDOW_H));
    const litWindows: boolean[] = [];
    for (let i = 0; i < cols * rows; i++) {
      // [VS] EGA: FnRan(4)===1 -> UNLIT (attr 8, grey); else LIT (attr 14,
      // bright yellow). So ~3 in 4 windows are lit, matching the references.
      litWindows.push(rng.fnRan(4) !== 1);
    }

    buildings.push({ x, width: bw, top, height: clampedH, litWindows, cols, rows, colorAttr });
    x += bw + 2;
  }

  // Gorillas on the 2nd building from each edge (3rd if too few) [VS intent].
  const leftIdx = buildings.length > 3 ? 1 : 0;
  const rightIdx = buildings.length > 3 ? buildings.length - 2 : buildings.length - 1;

  const place = (idx: number): GorillaPos => {
    const b = buildings[idx]!;
    return { buildingIndex: idx, x: b.x + Math.floor(b.width / 2), y: b.top };
  };

  return {
    buildings,
    slope,
    leftGorilla: place(leftIdx),
    rightGorilla: place(rightIdx),
    width,
    height,
  };
}
