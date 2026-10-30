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
import type { Cityscape, Building, GorillaPos } from '../sim/cityscape.ts';
import { buildGorillaPalette, type RGB } from './ega-palette.ts';
import { drawGorilla, type ArmPose } from './gorilla-sprite.ts';

export const SKY_ATTR = 0;
export const GORILLA_ATTR = 1; // OBJECTCOLOR
export const SUN_ATTR = 3; // SUNATTR
export const BUILDING_ATTR = 5; // default/fallback; per-building colour is b.colorAttr
export const WINDOW_LIT_ATTR = 14; // WINDOWCOLOR -> bright yellow (master 62)
export const WINDOW_DARK_ATTR = 8; // unlit -> grey (master 56)

export const WINDOW_W = 10;
export const WINDOW_H = 15;

/** Gorilla silhouette footprint (collision-critical bounding box). */
export const GORILLA_HALF_W = 7;
export const GORILLA_H = 28;

function stampBuilding(buf: DenseAttrBuffer, b: Building): void {
  buf.fillRect(b.x, b.top, b.width, b.height, b.colorAttr);
  // windows
  let idx = 0;
  for (let row = 0; row < b.rows; row++) {
    for (let col = 0; col < b.cols; col++) {
      const lit = b.litWindows[idx++] ?? false;
      const wx = b.x + 3 + col * WINDOW_W;
      const wy = b.top + 3 + row * WINDOW_H;
      buf.fillRect(wx, wy, WINDOW_W - 4, WINDOW_H - 6, lit ? WINDOW_LIT_ATTR : WINDOW_DARK_ATTR);
    }
  }
}

function stampGorilla(buf: DenseAttrBuffer, g: GorillaPos, pose: ArmPose = 'down'): void {
  // Detailed gorilla sprite (head/body/legs/arms) stamped as OBJECTCOLOR so
  // POINT-read collision still registers a direct hit. Feet sit at g.y.
  drawGorilla(buf, g.x, g.y, pose);
}

function stampSun(buf: DenseAttrBuffer, cx: number, cy: number, radius: number): void {
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++) {
      if (x * x + y * y <= radius * radius) buf.setAttr(cx + x, cy + y, SUN_ATTR);
    }
  }
}

/**
 * Rasterise a cityscape into a fresh attribute buffer. The sun is centred at
 * the top middle (matches the original's sun placement region).
 */
export function rasterizeScene(scene: Cityscape): DenseAttrBuffer {
  const buf = new DenseAttrBuffer(scene.width, scene.height, SKY_ATTR);
  for (const b of scene.buildings) stampBuilding(buf, b);
  stampSun(buf, Math.floor(scene.width / 2), 20, 12);
  stampGorilla(buf, scene.leftGorilla);
  stampGorilla(buf, scene.rightGorilla);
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
