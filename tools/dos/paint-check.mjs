/* global process, console */
// Replays tools/dos/probes/paint.bas with the QBasic LINE and CIRCLE models and a plain 4-connected flood fill for PAINT
// (fill every pixel reachable from the seed whose colour is not the border colour; default border = paint colour),
// and compares with a PNT1.BIN image.
// Usage: node tools/dos/paint-check.mjs <dir with PNT1.BIN>
import { readImage } from './fixture-io.mjs';
import { qbCircle } from './qbasic-circle.mjs';
import { lineQBasic } from './qbasic-line.mjs';

const W = 640, H = 350;
const img = readImage(process.argv[2], 'PNT1');
const buf = new Uint8Array(W * H);
const set = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) buf[y * W + x] = c; };
const L = (a, b, c, d, col) => { for (const [x, y] of lineQBasic(a, b, c, d)) set(x, y, col); };
const BF = (a, b, c, d, col) => { for (let y = Math.min(b, d); y <= Math.max(b, d); y++) for (let x = Math.min(a, c); x <= Math.max(a, c); x++) set(x, y, col); };
const B = (a, b, c, d, col) => { L(a, b, c, b, col); L(c, b, c, d, col); L(c, d, a, d, col); L(a, d, a, b, col); };
const C = (x, y, r, col, o) => { for (const [X, Y] of qbCircle(x, y, r, o)) set(X, Y, col); };
const P = (x, y, col, border = col) => {
  const st = [[x, y]];
  while (st.length) {
    const [px, py] = st.pop();
    if (px < 0 || px >= W || py < 0 || py >= H) continue;
    const v = buf[py * W + px];
    if (v === border || v === col) continue;
    buf[py * W + px] = col;
    st.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
  }
};
const pi = 4 * Math.atan(1);
for (let m = 0; m <= 1; m++) {
  const x = 320 + (m * 2 - 1) * 120, y = 25;
  BF(x - 22, y - 18, x + 22, y + 18, 0);
  C(x, y, 12, 14); P(x, y, 14);
  L(x - 20, y, x + 20, y, 14); L(x, y - 15, x, y + 15, 14);
  L(x - 15, y - 10, x + 15, y + 10, 14); L(x - 15, y + 10, x + 15, y - 10, 14);
  L(x - 8, y - 13, x + 8, y + 13, 14); L(x - 8, y + 13, x + 8, y - 13, 14);
  L(x - 18, y - 5, x + 18, y + 5, 14); L(x - 18, y + 5, x + 18, y - 5, 14);
  if (m === 1) { C(x, y + 5, 3, 0); P(x, y + 5, 0, 0); }
  else C(x, y, 8, 0, { start: (210 * pi) / 180, end: (330 * pi) / 180 });
  C(x - 3, y - 2, 1, 0); C(x + 3, y - 2, 1, 0);
}
BF(0, 60, 639, 200, 1);
for (let r = 1; r <= 20; r++) {
  const cx = 20 + (r - 1) * 31, cy = 100;
  C(cx, cy, r, 14); P(cx, cy, 14);
  C(cx, cy + 60, 3, 0); P(cx, cy + 60, 0, 0);
}
C(100, 270, 30, 12); C(140, 270, 30, 12); P(100, 270, 12);
B(250, 230, 350, 320, 10); L(250, 230, 350, 320, 10);
P(330, 250, 13, 10); P(270, 300, 11, 10);
C(500, 270, 40, 15); C(500, 270, 20, 15); P(500, 240, 3, 15);
let d = 0;
const where = {};
for (let i = 0; i < buf.length; i++) if (buf[i] !== img[i]) { d++; const k = `${Math.floor((i % W) / 64)},${Math.floor(i / W / 50)}`; where[k] = (where[k] ?? 0) + 1; }
console.log(`PNT1: ${d} differing pixels${d ? ' by 64x50 block ' + JSON.stringify(where) : ''}`);
