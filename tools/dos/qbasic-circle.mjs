/* global process, console */
// Reference model of QBasic 1.1's CIRCLE, following the algorithm in Microsoft's published GW-BASIC source
// (ADVGRP.ASM, "CIRCLE ALGORITHM", https://github.com/microsoft/GW-BASIC, MIT licence), with the rounding
// choices that the QBasic probe images require (see evidence/compare/qbasic-arc-rule.md).
// Exports qbCircle(): the set of pixels CIRCLE (cx, cy), r, , start, end, aspect plots, in plot order.
// Run as a script to check the model against the probe images:
//   node tools/dos/qbasic-circle.mjs <dir with IMG3..IMG6 and ARC1..ARCn .BIN files>

/** CINT: round half to even (x87 default rounding; QBasic's CINT). */
export const cint = (v) => {
  const f = Math.floor(v), d = v - f;
  return d < 0.5 ? f : d > 0.5 ? f + 1 : f % 2 === 0 ? f : f + 1;
};
const f32 = Math.fround;

/** SCREEN 9 default aspect, as an 8.8 fixed-point word (aspect * 256, rounded). 4/3 * 350/640 * 256 = 186.67. */
export const DEFAULT_ASPECT_WORD = 187;

/**
 * Aspect argument -> { word, swap }. word is the 8.8 fixed-point factor (only its LOW byte multiplies, see scale()),
 * swap = true when the aspect was > 1 (then x is scaled by 1/aspect instead of y).
 * A negative aspect is NOT special-cased: round(a * 256) wraps to a 16-bit word, e.g. -1.57 -> -402 -> 0xFE6E -> low byte 110.
 */
export function aspectWord(aspect) {
  if (aspect === undefined) return { word: DEFAULT_ASPECT_WORD, swap: false };
  const a = f32(aspect);
  if (a > 1) return { word: cint(f32(f32(1 / a) * 256)) & 0xffff, swap: true };
  return { word: cint(f32(a * 256)) & 0xffff, swap: false };
}

/** SCALE: v * word / 256 with the GW-BASIC byte arithmetic: low byte multiplies, +128 rounds, word 0x0100.. with low byte 0 = x1. */
export function scale(v, word) {
  const lo = word & 0xff, hi = (word >> 8) & 0xff;
  if (lo === 0) return hi !== 0 ? v : 0;
  // 16-bit unsigned multiply of the byte by v (v >= 0 here), result rounded by +128 then >> 8
  return Math.floor((lo * v + 128) / 256);
}

/** Angle (radians, as given) -> point count, or the default. Negative angles mean "line to centre" (not drawn by GORILLA.BAS). */
// QBasic differs from GW-BASIC here: GW-BASIC maps the angle linearly (count = angle / 2pi * 8N); QBasic's images need
// octant k = floor(angle / (pi/4)) plus the position inside the octant as the point's own minor coordinate,
// CINT(R * sin(phi)), where phi is measured from the octant's axis end (even octants) or diagonal end (odd octants).
// The linear GW-BASIC count misses 20 px on IMG6; this rule gives 0 on every probe image (qbasic-arc-rule.md).
function count(angle, R, N, dflt) {
  if (angle === undefined) return { c: dflt, line: false };
  let a = f32(angle);
  const line = a < 0 || Object.is(a, -0);
  a = Math.abs(a);
  // the range check is in single precision (GW-BASIC CGTCNT), so f32(2*pi) = 6.2831855 is still legal
  if (f32(a * f32(1 / (2 * Math.PI))) > 1) throw new Error('Illegal function call (angle > 2*pi)');
  const q = Math.PI / 4;
  const k = Math.min(7, Math.floor(a / q));
  const c = k % 2 === 0 ? k * N + cint(R * Math.sin(a - k * q)) : (k + 1) * N - cint(R * Math.sin((k + 1) * q - a));
  return { c, line };
}

/**
 * qbCircle(cx, cy, r, { start, end, aspect }) -> array of [x, y] absolute pixels (may repeat).
 * cx, cy are already-rounded integer centre coordinates; r is the radius as given (rounded here with CINT).
 */
export function qbCircle(cx, cy, r, opts = {}) {
  const R = cint(r);
  const N = cint(f32(f32(R) * f32(Math.SQRT1_2))); // CNPNTS: points per octant
  const s = count(opts.start, R, N, 0);
  const e = count(opts.end, R, N, 0xffff);
  let start = s.c, end = e.c, outside = false;
  if (end < start) { [start, end] = [end, start]; outside = true; }
  const { word, swap } = aspectWord(opts.aspect);
  const out = [];
  const take = (pc) => {
    if (pc === start || pc === end) return true;
    const between = pc > start && pc < end;
    return outside ? !between : between;
  };
  const plot8 = (X, Y) => {
    // X, Y: octant offsets (X ~ R, Y from 0). scaled values:
    const sY = swap ? Y : scale(Y, word); // Y used as a y offset in the even octants 0/4
    const sX = swap ? X : scale(X, word);
    const xX = swap ? scale(X, word) : X; // X used as an x offset
    const xY = swap ? scale(Y, word) : Y;
    // even octants (counts Y, 2N+Y, 4N+Y, 6N+Y), odd octants (2N-Y, 4N-Y, 6N-Y, 8N-Y); screen y grows downwards
    const pts = [
      [xX, -sY, Y], [-xY, -sX, 2 * N + Y], [-xX, sY, 4 * N + Y], [xY, sX, 6 * N + Y],
      [xY, -sX, 2 * N - Y], [-xX, -sY, 4 * N - Y], [-xY, sX, 6 * N - Y], [xX, sY, 8 * N - Y],
    ];
    for (const [dx, dy, pc] of pts) if (take(pc)) out.push([cx + dx, cy + dy]);
  };
  // point generator: X = 2R, Y = 0 in half-pixel units, SUM = 0
  let X = 2 * R, Y = 0, sum = 0;
  for (;;) {
    if ((Y & 1) === 0) {
      const px = (X + 1) >> 1, py = (Y + 1) >> 1;
      plot8(px, py);
      if (Y >= X) break;
    }
    sum = sum + 2 * Y + 1;
    if (sum >= 0) { sum = sum - (2 * X - 1); X--; }
    Y++;
  }
  return out;
}

// ---------------------------------------------------------------- self-check against the probe images
if (process.argv[1] && process.argv[1].endsWith('qbasic-circle.mjs') && process.argv[2]) {
  const { readImage } = await import('./fixture-io.mjs');
  const dir = process.argv[2];
  const W = 640, H = 350;
  const PI = 4 * Math.atan(1);
  const replay = (name, draw) => {
    const img = readImage(dir, name);
    if (!img) return;
    const buf = new Uint8Array(W * H);
    const C = (x, y, r, col, o) => { for (const [X, Y] of qbCircle(cint(x), cint(y), r, o)) if (X >= 0 && X < W && Y >= 0 && Y < H) buf[Y * W + X] = col; };
    draw(C);
    let d = 0;
    for (let i = 0; i < buf.length; i++) if (buf[i] !== img[i]) { d++; if (process.env.DETAIL === name) console.log(`  (${i % W}, ${Math.floor(i / W)}) model ${buf[i]} image ${img[i]}`); }
    console.log(`${name}: ${d} differing pixels`);
    return d;
  };
  replay('IMG3', (C) => {
    for (let r = 1; r <= 30; r++) C(30 + ((r - 1) % 10) * 62, 35 + Math.floor((r - 1) / 10) * 65, r, 9 + (r % 7));
    for (let k = 1; k <= 20; k++) C(30 + ((k - 1) % 10) * 62, 240 + Math.floor((k - 1) / 10) * 50, k * 0.5, 9 + (k % 7));
  });
  replay('IMG4', (C) => {
    for (let k = 0; k <= 11; k++) {
      const x = f32(40 + (k % 6) * 100 + k * f32(0.37)), y = f32(60 + Math.floor(k / 6) * 120 + k * f32(0.21));
      for (let c = 0; c <= 7; c += 0.5) C(x, y, c, 4);
    }
    for (let k = 0; k <= 5; k++) for (let c = 0; c <= 14; c += 0.5) C(60 + k * 100 + 0.5, 290.5, c, 2);
  });
  replay('IMG5', (C) => {
    C(60, 60, 40, 9); C(160, 60, 40, 10, { aspect: 1 }); C(260, 60, 40, 11, { aspect: 0.5 }); C(360, 60, 40, 12, { aspect: 2 }); C(460, 60, 40, 13, { aspect: 0.7292 });
    for (let i = 1; i <= 16; i++) { C(100, 200, i, 14, { aspect: -1.57 }); C(260, 200, i, (i % 2) + 1, { aspect: -1.57 }); }
    for (let i = 1; i <= 48; i++) C(450, 230, i, 7, { aspect: -1.57 });
  });
  // ARC1..ARC5: tools/dos/probes/arcs.bas (sweeps, then the game's own arcs)
  const sweep = (C, r, s0, ds, span, cw, chh, cols, rows, y0 = 0) => {
    for (let j = 0; j < rows; j++) for (let c = 0; c < cols; c++) {
      const k = j * cols + c;
      let s = f32(f32(s0) + f32(k * f32(ds)));
      if (s > f32(6.28)) s = f32(s - f32(6.28));
      let e = f32(s + f32(span));
      if (e > f32(6.28)) e = f32(e - f32(6.28));
      C(c * cw + Math.floor(cw / 2), y0 + j * chh + Math.floor(chh / 2), f32(r), 1 + (k % 15), { start: s, end: e });
    }
  };
  replay('ARC1', (C) => sweep(C, 10, 0, 0.0225, 0.5, 32, 25, 20, 14));
  replay('ARC2', (C) => sweep(C, 9, 0.011, 0.0224, 0.5, 32, 25, 20, 14));
  replay('ARC3', (C) => { sweep(C, 5, 0.005, 0.045, 1.1, 32, 25, 20, 7); sweep(C, 8, 0.02, 0.045, 2.3, 32, 25, 20, 7, 175); });
  replay('ARC4', (C) => sweep(C, 30, 0.003, 0.09, 2.5, 64, 50, 10, 7));
  replay('ARC5', (C) => {
    for (let g = 0; g <= 2; g++) {
      const x = 60 + g * 200, y = 40;
      for (let k = 0; k <= 4; k++) {
        C(x + cint(k), y + 25, 10, 15, { start: (3 * PI) / 4, end: (9 * PI) / 8 });
        C(x - 6 + cint(f32(k - f32(0.1))), y + 25, 10, 15, { start: (15 * PI) / 8, end: PI / 4 });
      }
      C(x - 5, y + 10, 5, 12, { start: (3 * PI) / 2, end: 0 });
      C(x + 5, y + 10, 5, 12, { start: PI, end: (3 * PI) / 2 });
      for (let k = -5; k <= -1; k++) {
        const a = cint(f32(k - f32(0.1))), b = 5 + k;
        const [y1, y2] = g === 1 ? [4, 14] : g === 0 ? [14, 4] : [14, 14];
        C(x + a, y + y1, 9, 11, { start: (3 * PI) / 4, end: (5 * PI) / 4 });
        C(x + b, y + y2, 9, 11, { start: (7 * PI) / 4, end: PI / 4 });
      }
    }
    C(100, 200, 12, 14);
    C(100, 200, 8, 4, { start: (210 * PI) / 180, end: (330 * PI) / 180 });
    C(97, 198, 1, 4); C(103, 198, 1, 4);
    C(200, 205, 3, 4);
    for (let k = 0; k <= 7; k++) {
      C(300 + k * 40, 200, 15, 9 + (k % 6), { start: (k * PI) / 4, end: ((k + 1) * PI) / 4 - 0.0001 });
      C(300 + k * 40, 260, 15, 9 + (k % 6), { start: (k * PI) / 4 + 0.0001, end: ((k + 1) * PI) / 4 });
    }
  });
  replay('IMG6', (C) => {
    let x = 100, y = 60;
    C(x, y, 8, 14, { start: (210 * PI) / 180, end: (330 * PI) / 180 });
    x = 200; y = 60;
    C(x + 4, y + 25, 10, 15, { start: (3 * PI) / 4, end: (9 * PI) / 8 });
    C(x - 6 + 4, y + 25, 10, 15, { start: (15 * PI) / 8, end: PI / 4 });
    C(x - 5, y + 10, 5, 12, { start: (3 * PI) / 2, end: 0 });
    C(x + 5, y + 10, 5, 12, { start: PI, end: (3 * PI) / 2 });
    x = 350; y = 60;
    C(x + 4, y + 14, 9, 11, { start: (3 * PI) / 4, end: (5 * PI) / 4 });
    C(x + 5 + 4, y + 4, 9, 11, { start: (7 * PI) / 4, end: PI / 4 });
    C(x + 4, y + 4, 9, 10, { start: (3 * PI) / 4, end: (5 * PI) / 4 });
    C(x + 5 + 4, y + 14, 9, 10, { start: (7 * PI) / 4, end: PI / 4 });
    for (let k = 0; k <= 7; k++) {
      C(40 + k * 75, 200, 30, 8 + k, { start: f32(k * f32(0.7)), end: f32(f32(k * f32(0.7)) + f32(1.3)) });
      C(40 + k * 75, 280, 30, 8 + k, { start: f32(4 + k * f32(0.25)), end: f32(k * f32(0.25) + f32(0.1)) });
    }
  });
}
