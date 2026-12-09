/**
 * Sun sprite, ported from GORILLA.BAS SUB DoSun (SCREEN 9 branch).
 *
 * Order as in the original: clear the (x-22, y-18)-(x+22, y+18) box to BACKATTR,
 * CIRCLE + PAINT the body (r=12), 8 ray LINEs, then either the shocked mouth
 * (CIRCLE r=3 in 0, PAINT 0 with border 0) or the smile (arc 210..330 degrees,
 * r=8, in 0), then the eyes (CIRCLE r=1 + PSET, in 0). CIRCLE is the QB64
 * rasteriser port in qb-circle.ts; LINE is qb32_line; PAINT is a 4-connected
 * flood fill that stops at the border colour, as in QB64's sub_paint.
 *
 * Scl() in SCREEN 9 is CINT(n): Scl(2.9) = 3, everything else is integral.
 * The SUNSHOCK mouth is derived from the code, not checked against an oracle frame.
 */

import type { DenseAttrBuffer } from '../sim/collision.ts';
import { DEFAULT_TARGET, type RenderTarget } from '../sim/target.ts';
import { circle } from './qb-circle.ts';
import { rule } from './target.ts';

export const SUN_ATTR = 3; // SUNATTR
export const SUN_RADIUS = 12;

export type SunMood = 'happy' | 'shock';

/** QB64 qb32_line (solid): float32 slope accumulation, round half away from zero. */
function line(buf: DenseAttrBuffer, x1: number, y1: number, x2: number, y2: number, attr: number, target: RenderTarget): void {
  if (rule(target, 'line') === 'qbasic') return lineQBasic(buf, x1, y1, x2, y2, attr);
  const l = Math.abs(x1 - x2);
  const l2 = Math.abs(y1 - y2);
  if (l > l2) {
    const m = l ? Math.fround((y2 - y1) / l) : 0;
    const mi = x2 >= x1 ? 1 : -1;
    let yf = y1;
    let x = x1;
    for (let n = 0; n <= l; n++) {
      buf.setAttr(x, Math.trunc(yf < 0 ? yf - 0.5 : yf + 0.5), attr);
      x += mi;
      yf = Math.fround(yf + m);
    }
  } else {
    const m = l2 ? Math.fround((x2 - x1) / l2) : 0;
    const mi = y2 >= y1 ? 1 : -1;
    let xf = x1;
    let y = y1;
    for (let n = 0; n <= l2; n++) {
      buf.setAttr(Math.trunc(xf < 0 ? xf - 0.5 : xf + 0.5), y, attr);
      y += mi;
      xf = Math.fround(xf + m);
    }
  }
}

/**
 * Real QBasic 1.1 LINE (proven on 576/576 grid lines and the sun-ray image, tools/dos/qbasic-line.mjs):
 * endpoints ordered left to right (vertical: top to bottom), minor offset = floor(d * t / D + 3/4) in integers.
 */
function lineQBasic(buf: DenseAttrBuffer, ax: number, ay: number, bx: number, by: number, attr: number): void {
  let [x0, y0, y1] = [ax, ay, by];
  const x1 = bx;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  if (x0 > x1 || (x0 === x1 && y0 > y1)) [x0, y0, y1] = [x1, y1, y0]; // x1 is not read after the swap
  const sy = y1 >= y0 ? 1 : -1;
  if (dx >= dy) {
    for (let t = 0; t <= dx; t++) buf.setAttr(x0 + t, y0 + sy * (dx === 0 ? 0 : Math.floor((dy * t * 4 + 3 * dx) / (dx * 4))), attr);
  } else {
    for (let t = 0; t <= dy; t++) buf.setAttr(x0 + Math.floor((dx * t * 4 + 3 * dy) / (dy * 4)), y0 + sy * t, attr);
  }
}

/** QB64 PAINT (solid fill, border colour): 4-connected, stops at `border`. */
function paint(buf: DenseAttrBuffer, x: number, y: number, fill: number, border: number): void {
  if (buf.attrAt(x, y) === border) return;
  const seen = new Uint8Array(buf.width * buf.height);
  const stack: number[] = [x, y];
  seen[y * buf.width + x] = 1;
  while (stack.length) {
    const py = stack.pop()!;
    const px = stack.pop()!;
    buf.setAttr(px, py, fill);
    for (const [nx, ny] of [[px - 1, py], [px + 1, py], [px, py - 1], [px, py + 1]] as const) {
      if (nx < 0 || ny < 0 || nx >= buf.width || ny >= buf.height) continue;
      const k = ny * buf.width + nx;
      if (seen[k]) continue;
      seen[k] = 1;
      if (buf.attrAt(nx, ny) !== border) stack.push(nx, ny);
    }
  }
}

/** Draw the sun centred at (x, y); the original uses x = ScrWidth \ 2, y = 25. */
export function drawSun(buf: DenseAttrBuffer, x: number, y: number, mood: SunMood = 'happy', target: RenderTarget = DEFAULT_TARGET): void {
  const pen = (px: number, py: number, col: number): void => buf.setAttr(px, py, col);
  const S = SUN_ATTR;

  buf.fillRect(x - 22, y - 18, 45, 37, 0); // LINE ..., BACKATTR, BF (inclusive)

  circle(pen, x, y, SUN_RADIUS, S, undefined, undefined, target);
  paint(buf, x, y, S, S);

  line(buf, x - 20, y, x + 20, y, S, target);
  line(buf, x, y - 15, x, y + 15, S, target);
  line(buf, x - 15, y - 10, x + 15, y + 10, S, target);
  line(buf, x - 15, y + 10, x + 15, y - 10, S, target);
  line(buf, x - 8, y - 13, x + 8, y + 13, S, target);
  line(buf, x - 8, y + 13, x + 8, y - 13, S, target);
  line(buf, x - 18, y - 5, x + 18, y + 5, S, target);
  line(buf, x - 18, y + 5, x + 18, y - 5, S, target);

  if (mood === 'shock') {
    circle(pen, x, y + 5, 3, 0, undefined, undefined, target);
    paint(buf, x, y + 5, 0, 0);
  } else {
    circle(pen, x, y, 8, 0, (210 * Math.PI) / 180, (330 * Math.PI) / 180, target);
  }

  circle(pen, x - 3, y - 2, 1, 0, undefined, undefined, target);
  circle(pen, x + 3, y - 2, 1, 0, undefined, undefined, target);
  buf.setAttr(x - 3, y - 2, 0);
  buf.setAttr(x + 3, y - 2, 0);
}
