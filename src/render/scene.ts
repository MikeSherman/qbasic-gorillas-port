/**
 * Scene rasterizer: turns a deterministic Cityscape into (a) an attribute
 * buffer the collision model reads, and (b) RGBA pixels via the EGA palette.
 *
 * This is the bridge between the pure sim and actual pixels. It is itself pure
 * (no DOM): it writes attributes into a DenseAttrBuffer and can emit an
 * RGBA Uint8ClampedArray that a canvas (React, S3) or a test can consume.
 *
 * Render paths reproduced [VS] (gorilla-research-findings):
 *  - Skyline buildings + lit windows = PRIMITIVE filled rectangles.
 *  - Sun = PRIMITIVE filled disc (attr 3).
 *  - Gorillas = rasterised from a primitive recipe into the buffer (the
 *    "drawn once then blitted" hybrid: we stamp the silhouette as OBJECTCOLOR
 *    so POINT-read collision detects it). A detailed sprite is an S3 refinement;
 *    the collision-critical silhouette is here.
 *
 * Attribute conventions (match collision.ts): 0 sky, 1 gorilla (OBJECTCOLOR),
 * 3 sun (SUNATTR), 5/6/7 building colours, 8/14 window colours.
 */

import { DenseAttrBuffer } from '../sim/collision.ts';
import {
  W_WIDTH,
  W_HEIGHT,
  WINDOW_LIT_ATTR,
  WINDOW_DARK_ATTR,
  type Cityscape,
  type Building,
  type GorillaPos,
} from '../sim/cityscape.ts';
import { buildGorillaPalette, type RGB } from './ega-palette.ts';
import { drawGorilla, type ArmPose } from './gorilla-sprite.ts';
import { drawSun } from './sun.ts';
import { stampHud, type HudText } from './hud.ts';
import { DEFAULT_TARGET, type RenderTarget } from '../sim/target.ts';

export const SKY_ATTR = 0;
export const GORILLA_ATTR = 1; // OBJECTCOLOR
export const SUN_ATTR = 3; // SUNATTR
export const BUILDING_ATTR = 5; // default/fallback; per-building colour is b.colorAttr
export const EXPLOSION_ATTR = 2; // ExplosionColor: also the wind arrow
export { WINDOW_LIT_ATTR, WINDOW_DARK_ATTR };

/** Gorilla silhouette footprint (collision-critical bounding box). */
export const GORILLA_HALF_W = 7;
export const GORILLA_H = 28;

function stampBuilding(buf: DenseAttrBuffer, b: Building): void {
  // LINE (x, 335)-(x+BWidth, 335-BHeight), colour, BF: inclusive corners
  buf.fillRect(b.x, b.top, b.width + 1, b.height + 1, b.colorAttr);
  // LINE (c, y)-(c+WWidth, y+WHeight), WinColr, BF: a 4 x 7 box
  for (const w of b.windows) {
    buf.fillRect(w.x, w.y, W_WIDTH + 1, W_HEIGHT + 1, w.lit ? WINDOW_LIT_ATTR : WINDOW_DARK_ATTR);
  }
}

/** Plain Bresenham, enough for the horizontal and exact-diagonal lines the wind arrow uses. */
function stampLine(buf: DenseAttrBuffer, x0: number, y0: number, x1: number, y1: number, attr: number): void {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  for (;;) {
    buf.setAttr(x, y, attr);
    if (x === x1 && y === y1) return;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
}

/** Wind arrow from MakeCityScape: a line from screen centre, length Wind*6, plus a 2 px head. */
function stampWindArrow(buf: DenseAttrBuffer, wind: number): void {
  if (wind === 0) return;
  const cx = Math.trunc(buf.width / 2);
  const y = buf.height - 5;
  const tip = cx + wind * 3 * Math.trunc(buf.width / 320);
  const arrowDir = wind > 0 ? -2 : 2;
  stampLine(buf, cx, y, tip, y, EXPLOSION_ATTR);
  stampLine(buf, tip, y, tip + arrowDir, y - 2, EXPLOSION_ATTR);
  stampLine(buf, tip, y, tip + arrowDir, y + 2, EXPLOSION_ATTR);
}

function stampGorilla(buf: DenseAttrBuffer, g: GorillaPos, target: RenderTarget, pose: ArmPose = 'down'): void {
  // Detailed gorilla sprite (head/body/legs/arms) stamped as OBJECTCOLOR so
  // POINT-read collision still registers a direct hit. Feet sit at g.y.
  drawGorilla(buf, g.x, g.y, pose, target);
}



/**
 * Rasterise a cityscape into a fresh attribute buffer. The sun is centred at
 * the top middle (matches the original's sun placement region).
 */
export function rasterizeScene(scene: Cityscape, hud: readonly HudText[] = [], target: RenderTarget = DEFAULT_TARGET): DenseAttrBuffer {
  const buf = new DenseAttrBuffer(scene.width, scene.height, SKY_ATTR);
  for (const b of scene.buildings) stampBuilding(buf, b);
  stampWindArrow(buf, scene.wind);
  stampWindArrow(buf, scene.wind);
  drawSun(buf, Math.floor(scene.width / 2), 25, 'happy', target);
  stampGorilla(buf, scene.leftGorilla, target);
  stampGorilla(buf, scene.rightGorilla, target);
  stampHud(buf, hud, target); // text is printed last in the original, over everything
  return buf;
}

/**
 * Convert an attribute buffer to RGBA pixels using the active Gorilla palette.
 * Returns a Uint8ClampedArray (length width*height*4) suitable for ImageData.
 */
export function attrBufferToRGBA(buf: DenseAttrBuffer, palette: RGB[] = buildGorillaPalette()): Uint8ClampedArray {
  const out = new Uint8ClampedArray(buf.width * buf.height * 4);
  for (let y = 0; y < buf.height; y++) {
    for (let x = 0; x < buf.width; x++) {
      const attr = buf.attrAt(x, y);
      const c = palette[attr % palette.length]!;
      const o = (y * buf.width + x) * 4;
      out[o] = c.r;
      out[o + 1] = c.g;
      out[o + 2] = c.b;
      out[o + 3] = 255;
    }
  }
  return out;
}
