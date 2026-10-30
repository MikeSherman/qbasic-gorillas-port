/**
 * Sun sprite, ported from GORILLA.BAS SUB DoSun.
 *
 * The original draws: a filled disc (r=Scl(12)) in SUNATTR, 8 rays as LINEs
 * through the centre at various slopes, two eyes, and a mouth that is a smile
 * when happy (SUNHAPPY) or an "O" when shocked (SUNSHOCK, hit by a banana).
 *
 * Research source: gorilla-research-findings + GORILLA.BAS DoSun (verified).
 * Rays use the exact endpoint offsets from the source (EGA, Scl=identity).
 */

import type { DenseAttrBuffer } from '../sim/collision.ts';

export const SUN_ATTR = 3; // SUNATTR
export const SUN_RADIUS = 12;

export type SunMood = 'happy' | 'shock';

/** Bresenham line into the attr buffer (inclusive endpoints). */
function line(buf: DenseAttrBuffer, x0: number, y0: number, x1: number, y1: number, attr: number): void {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    buf.setAttr(x0, y0, attr);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

function disc(buf: DenseAttrBuffer, cx: number, cy: number, r: number, attr: number): void {
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++)
      if (x * x + y * y <= r * r) buf.setAttr(cx + x, cy + y, attr);
}

/**
 * Draw the sun centred at (cx, cy). Rays extend beyond the disc; eyes + mouth
 * are stamped in SKY/BACK so they read as cut-outs against the sun body.
 */
export function drawSun(buf: DenseAttrBuffer, cx: number, cy: number, mood: SunMood = 'happy'): void {
  // 8 rays through the centre (endpoint offsets from DoSun) [VS]
  const rays: [number, number][] = [
    [20, 0], [0, 15], [15, 10], [15, -10], [8, 13], [8, -13], [18, 5], [18, -5],
  ];
  for (const [dx, dy] of rays) {
    line(buf, cx - dx, cy - dy, cx + dx, cy + dy, SUN_ATTR);
  }
  // body disc
  disc(buf, cx, cy, SUN_RADIUS, SUN_ATTR);

  // eyes (two small cut-outs) -- use sky (0) so they show against the sun
  buf.fillRect(cx - 5, cy - 4, 2, 2, 0);
  buf.fillRect(cx + 3, cy - 4, 2, 2, 0);

  // mouth
  if (mood === 'shock') {
    // small "O": a ring cut-out
    disc(buf, cx, cy + 5, 3, 0);
    disc(buf, cx, cy + 5, 1, SUN_ATTR);
  } else {
    // smile: a short downward arc of sky cut-outs
    for (let x = -4; x <= 4; x++) {
      const yy = cy + 4 + Math.round((4 - Math.abs(x)) * 0.4);
      buf.setAttr(cx + x, yy, 0);
    }
  }
}
