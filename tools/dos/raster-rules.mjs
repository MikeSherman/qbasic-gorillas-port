/* global process, console */
// Candidate LINE rules checked against the raster probe's IMG2 (short-line grid) and IMG1 (sun rays, fans).
// Usage: node tools/dos/raster-rules.mjs <dir with IMG1.BIN IMG2.BIN> [rule]
// Rules: 'qbasic' = endpoints sorted along the major axis, minor = floor((minor_delta * t + 3/4 * major) / major)
//        'round'  = endpoints as given, minor = round half up of t * minor / major
// Prints, per rule, how many of the 576 grid lines reproduce the image exactly.
import { readImage } from './fixture-io.mjs';

const [dir] = process.argv.slice(2);
if (!dir) throw new Error('usage: node tools/dos/raster-rules.mjs <dir>');
const W = 640;

export function lineQBasic(x0, y0, x1, y1, num = 3, den = 4) {
  const pts = [];
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  // endpoints are always ordered left to right first (both octant families)
  // x1 is not read after the swap. A second swap `if (x0 > x1)` inside the dx >= dy branch could never fire after this one.
  if (x0 > x1 || (x0 === x1 && y0 > y1)) [x0, y0, y1] = [x1, y1, y0];
  if (dx >= dy) {
    const sy = y1 >= y0 ? 1 : -1;
    for (let t = 0; t <= dx; t++) pts.push([x0 + t, y0 + sy * (dx === 0 ? 0 : Math.floor((dy * t * den + num * dx) / (dx * den)))]);
  } else {
    const sy = y1 >= y0 ? 1 : -1;
    for (let t = 0; t <= dy; t++) pts.push([x0 + Math.floor((dx * t * den + num * dy) / (dy * den)), y0 + sy * t]);
  }
  return pts;
}
function lineRound(x0, y0, x1, y1) {
  const pts = [];
  const dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy));
  for (let t = 0; t <= n; t++) pts.push([x0 + (n ? Math.floor((dx * t) / n + 0.5) : 0), y0 + (n ? Math.floor((dy * t) / n + 0.5) : 0)]);
  return pts;
}

const img2 = readImage(dir, 'IMG2');
function score(rule) {
  let ok = 0;
  const bad = [];
  for (let dy = 0; dy <= 11; dy++) for (let dx = 0; dx <= 15; dx++) {
    const cx = dx * 40, cy = dy * 29;
    const lines = [
      [15, cx + 2, cy + 2, cx + 2 + dx, cy + 2 + dy],
      [12, cx + 36, cy + 2 + dy, cx + 36 - dx, cy + 2],
      [10, cx + 2, cy + 16, cx + 2 + dx, cy + 16 - dy],
    ];
    for (const [c, ...p] of lines) {
      const want = new Set();
      for (let y = cy; y < cy + 29 && y < 350; y++) for (let x = cx; x < cx + 40; x++) if (img2[y * W + x] === c) want.add(`${x},${y}`);
      const got = new Set(rule(...p).map(([x, y]) => `${x},${y}`));
      // later lines in the same cell overwrite earlier ones, so compare only pixels not covered by another colour
      let same = true;
      for (const k of got) if (!want.has(k)) { const [x, y] = k.split(',').map(Number); if (img2[y * W + x] === 0) same = false; }
      for (const k of want) if (!got.has(k)) same = false;
      if (same) ok++; else bad.push(`dx ${dx} dy ${dy} colour ${c}`);
    }
  }
  return { ok, bad };
}
for (const [name, rule] of [['qbasic (sorted, floor(t*d/D + 3/4))', lineQBasic], ['round (as given, round half up)', lineRound], ['sorted, floor(t*d/D + 1/2)', (a, b, c, d) => lineQBasic(a, b, c, d, 1, 2)]]) {
  const r = score(rule);
  console.log(`${name}: ${r.ok} of 576 grid lines exact; first misses: ${r.bad.slice(0, 6).join('; ')}`);
}

// IMG1 replay: the sun's rays and the two 72-line fans, drawn in program order with the 'qbasic' rule, against the image.
{
  const img1 = readImage(dir, 'IMG1');
  const buf = new Uint8Array(W * 350);
  const cint = (v) => { const f = Math.floor(v), d = v - f; return d < 0.5 ? f : d > 0.5 ? f + 1 : f % 2 === 0 ? f : f + 1; };
  const L = (a, b, c, d, col) => { for (const [x, y] of lineQBasic(a, b, c, d)) if (x >= 0 && x < W && y >= 0 && y < 350) buf[y * W + x] = col; };
  const x = 320, y = 25;
  L(x - 20, y, x + 20, y, 14); L(x, y - 15, x, y + 15, 14);
  L(x - 15, y - 10, x + 15, y + 10, 14); L(x - 15, y + 10, x + 15, y - 10, 14);
  L(x - 8, y - 13, x + 8, y + 13, 14); L(x - 8, y + 13, x + 8, y - 13, 14);
  L(x - 18, y - 5, x + 18, y + 5, 14); L(x - 18, y + 5, x + 18, y - 5, 14);
  for (let a = 0; a <= 359; a += 5) {
    const ex = 160 + cint(120 * Math.cos((a * Math.PI) / 180)), ey = 230 + cint(110 * Math.sin((a * Math.PI) / 180));
    const col = 1 + (Math.floor(a / 5) % 15);
    L(160, 230, ex, ey, col);
    L(ex + 320, ey, 480, 230, col);
  }
  let diff = 0;
  for (let i = 0; i < buf.length; i++) if (buf[i] !== img1[i]) diff++;
  console.log(`IMG1 replay with the 'qbasic' LINE rule: ${diff} differing pixels of ${W * 350}`);
}
