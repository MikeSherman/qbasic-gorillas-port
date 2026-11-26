/**
 * Skyline, wind and gorilla placement, ported line by line from GORILLA.BAS
 * SUB MakeCityScape and SUB PlaceGorillas (SCREEN 9 branch).
 *
 * FIDELITY CONTRACT: for the same RANDOMIZE seed this produces the same level
 * as the original compiled with QB64 (see src/sim/__fixtures__/qb64-levels.json
 * and cityscape.test.ts). The RNG draw ORDER is part of the contract:
 *   slope, then per building: width, height, colour, one FnRan(4) per window
 *   (columns every 10 px, rows every 15 px from the roof), then wind (1-3
 *   draws), then the two gorilla building picks.
 *
 * The original draws while it generates; here generation is pure data and
 * src/render/scene.ts draws it. The original is `DEFINT A-Z`: every untyped
 * variable is a 16-bit integer, and assigning a fraction rounds half to even
 * (cint). Building colours are attrs 5/6/7 (grey/red/teal after SetScreen).
 */

import { QBasicRng } from './rng.ts';
import { cint, idiv } from './qb-math.ts';

export const EGA_WIDTH = 640;
export const EGA_HEIGHT = 350;

/** SCREEN 9 constants from MakeCityScape / PlaceGorillas. */
export const BOTTOM_LINE = 335; // buildings end here; the strip below stays sky (wind arrow lives there)
export const HT_INC = 10;
export const DEF_BWIDTH = 37;
export const RANDOM_HEIGHT = 120;
export const W_WIDTH = 3; // LINE box is inclusive: drawn 4 px wide
export const W_HEIGHT = 6; // drawn 7 px tall
export const W_DIF_V = 15;
export const W_DIF_H = 10;
export const G_HEIGHT = 25;
export const MAX_HEIGHT = 0; // never assigned in GORILLA.BAS
export const GORILLA_X_ADJ = 14;
export const GORILLA_Y_ADJ = 30;

/** Building width bounds: FnRan(37) + 37 = 38..74 (the last one may be clamped narrower). */
export const BUILDING_WIDTH_MIN = 38;
export const BUILDING_WIDTH_MAX = 74;

export const WINDOW_LIT_ATTR = 14; // WINDOWCOLOR
export const WINDOW_DARK_ATTR = 8;

export interface WindowBox {
  /** left x of the (W_WIDTH+1) x (W_HEIGHT+1) box */
  x: number;
  /** top y */
  y: number;
  lit: boolean;
}

export interface Building {
  /** left edge (BCoor.XCoor) */
  x: number;
  /** BWidth: the filled box spans x .. x+width inclusive (width + 1 pixels) */
  width: number;
  /** top y (BCoor.YCoor) = BOTTOM_LINE - height */
  top: number;
  /** BHeight: the filled box spans top .. BOTTOM_LINE inclusive */
  height: number;
  /** building colour attribute 5/6/7 */
  colorAttr: number;
  /** windows in original draw order (column-major) */
  windows: WindowBox[];
}

export interface GorillaPos {
  /** index into buildings[] the gorilla stands on (0-based) */
  buildingIndex: number;
  /** horizontal centre: PUT x (GorillaX) + GORILLA_X_ADJ */
  x: number;
  /** feet / building top: PUT y (GorillaY) + GORILLA_Y_ADJ */
  y: number;
}

export interface Cityscape {
  buildings: Building[];
  slope: number;
  /** Wind (MakeCityScape): FnRan(10)-5, plus a gust 1 time in 3 */
  wind: number;
  leftGorilla: GorillaPos;
  rightGorilla: GorillaPos;
  width: number;
  height: number;
}

/**
 * Generate one round's level from an already-seeded RNG. The caller does
 * `RANDOMIZE` (see QBasicRng) first, exactly as PlayGame does per round.
 */
export function generateCityscape(rng: QBasicRng): Cityscape {
  const slope = rng.fnRan(6);
  // CASE 1,3 TO 5: 15; CASE 2,6: 130
  let newHt = slope === 2 || slope === 6 ? 130 : 15;

  const buildings: Building[] = [];
  let x = 2;
  do {
    // SELECT CASE Slope. CASE 4 is unreachable in the original (shadowed by CASE 3 TO 5).
    if (slope === 1) newHt += HT_INC;
    else if (slope === 2) newHt -= HT_INC;
    else if (slope >= 3 && slope <= 5) newHt += x > idiv(EGA_WIDTH, 2) ? -2 * HT_INC : 2 * HT_INC;

    let bWidth = rng.fnRan(DEF_BWIDTH) + DEF_BWIDTH;
    if (x + bWidth > EGA_WIDTH) bWidth = EGA_WIDTH - x - 2;

    let bHeight = rng.fnRan(RANDOM_HEIGHT) + newHt;
    if (bHeight < HT_INC) bHeight = HT_INC;
    if (BOTTOM_LINE - bHeight <= MAX_HEIGHT + G_HEIGHT) bHeight = MAX_HEIGHT + G_HEIGHT - 5;

    const colorAttr = rng.fnRan(3) + 4;

    const windows: WindowBox[] = [];
    let c = x + 3;
    do {
      for (let i = bHeight - 3; i >= 7; i -= W_DIF_V) {
        const lit = rng.fnRan(4) !== 1; // 1 -> WinColr = 8 (dark), else WINDOWCOLOR
        windows.push({ x: c, y: BOTTOM_LINE - i, lit });
      }
      c += W_DIF_H;
    } while (c < x + bWidth - 3);

    buildings.push({ x, width: bWidth, top: BOTTOM_LINE - bHeight, height: bHeight, colorAttr, windows });
    x += bWidth + 2;
  } while (x <= EGA_WIDTH - HT_INC);

  let wind = rng.fnRan(10) - 5;
  if (rng.fnRan(3) === 1) {
    wind = wind > 0 ? wind + rng.fnRan(10) : wind - rng.fnRan(10);
  }

  // PlaceGorillas: second or third building from each edge (BCoor is 1-based; ours 0-based)
  const last = buildings.length; // LastBuilding
  const place = (bNum: number): GorillaPos => {
    const b = buildings[bNum - 1]!;
    const next = buildings[bNum]!;
    const bw = next.x - b.x;
    return {
      buildingIndex: bNum - 1,
      x: cint(b.x + bw / 2 - GORILLA_X_ADJ) + GORILLA_X_ADJ,
      y: b.top,
    };
  };
  const leftGorilla = place(rng.fnRan(2) + 1);
  const rightGorilla = place(last - rng.fnRan(2));

  return { buildings, slope, wind, leftGorilla, rightGorilla, width: EGA_WIDTH, height: EGA_HEIGHT };
}

/** The level in the shape the QB64 oracle dumps (evidence/oracle make-oracle.ps1). */
export interface OracleLevel {
  seed: number;
  wind: number;
  lastBuilding: number;
  gorillas: [[number, number], [number, number]];
  /** BCoor(1..LastBuilding+1); the final entry is the untouched [0, 0] element */
  buildingsTopLeft: number[][];
}

export function toOracleLevel(seed: number, c: Cityscape): OracleLevel {
  return {
    seed,
    wind: c.wind,
    lastBuilding: c.buildings.length,
    gorillas: [
      [c.leftGorilla.x - GORILLA_X_ADJ, c.leftGorilla.y - GORILLA_Y_ADJ],
      [c.rightGorilla.x - GORILLA_X_ADJ, c.rightGorilla.y - GORILLA_Y_ADJ],
    ],
    buildingsTopLeft: [...c.buildings.map((b) => [b.x, b.top]), [0, 0]],
  };
}
