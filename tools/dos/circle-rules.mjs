/* global process, console */
// Candidate CIRCLE rules checked against the raster probe's IMG3 (full circles r = 1..30 and 0.5..10 step .5).
// Usage: node tools/dos/circle-rules.mjs <dir with IMG3.BIN> [aspect]
// Rule 'circ-then-squash': midpoint circle of radius R in x/y, 8-way mirrored, then y -> round(y * aspect) (x unchanged).
// For fractional radii several radius treatments are tried.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, aspArg] = process.argv.slice(2);
if (!dir) throw new Error('usage: node tools/dos/circle-rules.mjs <dir> [aspect]');
const ASPECT = aspArg ? Number(aspArg) : (4 / 3) * (350 / 640);
const W = 640;
const img = readFileSync(join(dir, 'IMG3.BIN'));

/** Octant points of a midpoint circle of integer radius r (x from 0 while x <= y). */
export function octant(r) {
  const pts = [];
  let x = 0, y = r, d = 1 - r;
  while (x <= y) {
    pts.push([x, y]);
    if (d < 0) d += 2 * x + 3;
    else { d += 2 * (x - y) + 5; y--; }
    x++;
  }
  return pts;
}
const roundHalfUp = (v) => Math.floor(v + 0.5);
export function circleSet(r, aspect = ASPECT, rnd = roundHalfUp) {
  const s = new Set();
  for (const [a, b] of octant(r)) for (const [x, y] of [[a, b], [b, a]]) for (const sx of [1, -1]) for (const sy of [1, -1]) s.add(`${sx * x},${sy * rnd(y * aspect)}`);
  return s;
}
function actual(cx, cy, R) {
  const s = new Set();
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (img[(cy + y) * W + cx + x]) s.add(`${x},${y}`);
  return s;
}
const same = (a, b) => a.size === b.size && [...a].every((k) => b.has(k));
let ok = 0;
const miss = [];
for (let r = 1; r <= 30; r++) {
  const got = actual(30 + ((r - 1) % 10) * 62, 35 + Math.floor((r - 1) / 10) * 65, 31);
  if (same(got, circleSet(r))) ok++; else miss.push(r);
}
console.log(`integer radii 1..30, circle-then-squash (aspect ${ASPECT}): ${ok} of 30 exact; misses: ${miss.join(',')}`);
const treat = {
  'round half up': (r) => Math.floor(r + 0.5),
  'round half even': (r) => { const f = Math.floor(r); return r - f === 0.5 ? (f % 2 ? f + 1 : f) : Math.round(r); },
  'truncate': (r) => Math.floor(r),
};
for (const [name, f] of Object.entries(treat)) {
  let n = 0;
  const bad = [];
  for (let k = 1; k <= 20; k++) {
    const r = k * 0.5;
    const got = actual(30 + ((k - 1) % 10) * 62, 240 + Math.floor((k - 1) / 10) * 50, 11);
    const R = f(r);
    const want = R === 0 ? new Set(['0,0']) : circleSet(R);
    if (same(got, want)) n++; else bad.push(r);
  }
  console.log(`fractional radii 0.5..10, radius ${name}: ${n} of 20 exact; misses: ${bad.join(',')}`);
}

// IMG4 replay: the explosion ring stack (c# = 0 TO 7 / 14 STEP .5) at fractional centres, radius CINT (half even),
// centre rounded by each candidate, drawn in program order.
{
  const img4 = readFileSync(join(dir, 'IMG4.BIN'));
  const cint = (v) => { const f = Math.floor(v), d = v - f; return d < 0.5 ? f : d > 0.5 ? f + 1 : f % 2 === 0 ? f : f + 1; };
  const centre = { 'CINT (half even)': cint, 'half up': (v) => Math.floor(v + 0.5), 'truncate': Math.floor };
  for (const [name, cr] of Object.entries(centre)) {
    const buf = new Uint8Array(W * 350);
    const C = (x, y, r, col) => {
      const R = cint(r), cx = cr(x), cy = cr(y);
      const pts = R === 0 ? ['0,0'] : [...circleSet(R)];
      for (const p of pts) { const [dx, dy] = p.split(',').map(Number); const X = cx + dx, Y = cy + dy; if (X >= 0 && X < W && Y >= 0 && Y < 350) buf[Y * W + X] = col; }
    };
    for (let k = 0; k <= 11; k++) {
      const x = 40 + (k % 6) * 100 + k * 0.37, y = 60 + Math.floor(k / 6) * 120 + k * 0.21;
      for (let c = 0; c <= 7; c += 0.5) C(Math.fround(x), Math.fround(y), c, 4);
    }
    for (let k = 0; k <= 5; k++) for (let c = 0; c <= 14; c += 0.5) C(60 + k * 100 + 0.5, 290.5, c, 2);
    let d = 0;
    for (let i = 0; i < buf.length; i++) if (buf[i] !== img4[i]) d++;
    console.log(`IMG4 ring stack replay, centre ${name}: ${d} differing pixels`);
  }
}

// IMG5: aspect argument. Candidates: aspect <= 1 squashes y by aspect; aspect > 1 squashes x by 1/aspect (radius on y).
{
  const img5 = readFileSync(join(dir, 'IMG5.BIN'));
  const setFor = (r, a) => {
    if (a <= 1) return circleSet(r, a);
    const s = new Set();
    for (const p of circleSet(r, 1 / a)) { const [x, y] = p.split(',').map(Number); s.add(`${y},${x}`); }
    return s;
  };
  const region = (cx, cy, R, col) => {
    const s = new Set();
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const Y = cy + y, X = cx + x; if (Y >= 0 && Y < 350 && X >= 0 && X < W && img5[Y * W + X] === col) s.add(`${x},${y}`); }
    return s;
  };
  for (const [cx, a, col, label] of [[60, ASPECT, 9, 'default'], [160, 1, 10, '1'], [260, 0.5, 11, '.5'], [360, 2, 12, '2'], [460, 0.7292, 13, '.7292']]) {
    const got = region(cx, 60, 45, col);
    const want = setFor(40, Math.fround(a));
    console.log(`IMG5 aspect ${label}: ${same(got, want) ? 'exact' : `differs (got ${got.size}, rule ${want.size})`}`);
  }
  // rings radius 1..16 / 1..48 with aspect -1.57: try |aspect| and 1/|aspect| treatments
  for (const [name, f] of [['aspect 1 (true circle)', () => 1], ['|aspect| = 1.57', () => 1.57], ['1/|aspect|', () => 1 / 1.57], ['2 + aspect = 0.43', () => 2 - 1.57]]) {
    const buf = new Uint8Array(W * 350);
    const C = (cx, cy, r, col) => { for (const p of setFor(r, Math.fround(f()))) { const [dx, dy] = p.split(',').map(Number); const X = cx + dx, Y = cy + dy; if (X >= 0 && X < W && Y >= 0 && Y < 350) buf[Y * W + X] = col; } };
    for (let i = 1; i <= 16; i++) { C(100, 200, i, 14); C(260, 200, i, (i % 2) + 1); }
    for (let i = 1; i <= 48; i++) C(450, 230, i, 7);
    let d = 0;
    for (let y = 120; y < 350; y++) for (let x = 0; x < W; x++) if (buf[y * W + x] !== img5[y * W + x]) d++;
    console.log(`IMG5 rings with aspect -1.57 as ${name}: ${d} differing pixels (rows 120..349)`);
  }
}

// IMG6: arcs. Candidate: take the full circle's mirrored points, keep those whose angle (measured in the UNSQUASHED circle,
// counter-clockwise from +x, screen y up) lies in [start, end] (wrapping through 0 when end < start), then squash y.
// Variant B measures the angle after squashing.
{
  const img6 = readFileSync(join(dir, 'IMG6.BIN'));
  const cint = (v) => { const f = Math.floor(v), d = v - f; return d < 0.5 ? f : d > 0.5 ? f + 1 : f % 2 === 0 ? f : f + 1; };
  const TWO = 2 * Math.PI;
  const TOL = Number(process.env.ARC_TOL ?? 0); // widen the arc by TOL / r radians at both ends
  let curR = 1;
  const inArc = (t, s0, e0) => {
    const s = s0 - TOL / curR, e = e0 + TOL / curR;
    const n = (v) => ((v % TWO) + TWO) % TWO;
    const ss = n(s), ee = n(e);
    return s0 <= e0 && e - s < TWO ? (ss <= ee ? t >= ss && t <= ee : t >= ss || t <= ee) : s0 > e0 ? t >= ss || t <= ee : true;
  };
  const arcPts = (r, s, e, after) => {
    curR = r;
    const out = new Set();
    for (const [a, b] of octant(r)) for (const [x, y] of [[a, b], [b, a]]) for (const sx of [1, -1]) for (const sy of [1, -1]) {
      const X = sx * x, Yc = sy * y, Ys = roundHalfUp(y * ASPECT) * sy;
      let t = after ? Math.atan2(Ys, X) : Math.atan2(Yc, X);
      if (t < 0) t += TWO;
      if (inArc(t, s, e)) out.add(`${X},${-Ys}`);
    }
    return out;
  };
  const pi = Math.PI;
  for (const [name, after] of [['angle before squash', false], ['angle after squash', true]]) {
    const buf = new Uint8Array(W * 350);
    const A = (cx, cy, r, col, s, e) => { for (const p of arcPts(cint(r), Math.fround(s), Math.fround(e), after)) { const [dx, dy] = p.split(',').map(Number); const X = cint(cx) + dx, Y = cint(cy) + dy; if (X >= 0 && X < W && Y >= 0 && Y < 350) buf[Y * W + X] = col; } };
    let x = 100, y = 60;
    A(x, y, 8, 14, (210 * pi) / 180, (330 * pi) / 180);
    x = 200; y = 60;
    A(x + 4, y + 25, 10, 15, (3 * pi) / 4, (9 * pi) / 8);
    A(x - 6 + 4, y + 25, 10, 15, (15 * pi) / 8, pi / 4);
    A(x - 5, y + 10, 5, 12, (3 * pi) / 2, 0);
    A(x + 5, y + 10, 5, 12, pi, (3 * pi) / 2);
    x = 350; y = 60;
    A(x + 4, y + 14, 9, 11, (3 * pi) / 4, (5 * pi) / 4);
    A(x + 5 + 4, y + 4, 9, 11, (7 * pi) / 4, pi / 4);
    A(x + 4, y + 4, 9, 10, (3 * pi) / 4, (5 * pi) / 4);
    A(x + 5 + 4, y + 14, 9, 10, (7 * pi) / 4, pi / 4);
    for (let k = 0; k <= 7; k++) {
      A(40 + k * 75, 200, 30, 8 + k, Math.fround(k * 0.7), Math.fround(k * 0.7 + 1.3));
      A(40 + k * 75, 280, 30, 8 + k, Math.fround(4 + k * 0.25), Math.fround(k * 0.25 + 0.1));
    }
    let d = 0;
    const byRow = { top: 0, fan1: 0, fan2: 0 };
    for (let i = 0; i < buf.length; i++) if (buf[i] !== img6[i]) { d++; const yy = Math.floor(i / W); byRow[yy < 150 ? 'top' : yy < 240 ? 'fan1' : 'fan2']++; }
    console.log(`IMG6 arcs, ${name}: ${d} differing pixels ${JSON.stringify(byRow)}`);
    if (process.env.ARC_DETAIL && !after) {
      for (let i = 0; i < buf.length; i++) if (buf[i] !== img6[i]) console.log(`  (${i % W}, ${Math.floor(i / W)}) rule ${buf[i]} image ${img6[i]}`);
    }
  }
}
