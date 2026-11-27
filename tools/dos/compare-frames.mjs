/* global process, console */
// Three-way frame comparison: QBasic (DOS oracle) | QB64 (oracle) | port, for scripted matches.
// Usage: node tools/dos/compare-frames.mjs <evidenceDir> <portDir> <match> [<match> ...]   (env MAX_LIST=n, default 12)
//   QBasic frames: <evidenceDir>/dos/frames/oracle-<match>-<frame>.attr   (dos-frames-to-attr.mjs)
//   QB64 frames:   <evidenceDir>/oracle/oracle-<match>-<frame>.attr       (tools/oracle/capture-match.ps1)
//   port frames:   <portDir>/scene-<match>-<frame>.attr                   (npm run match-frames -- <moves> --out <portDir>)
// Prints per match: frames compared, frames equal / different for each pair, and the differing pixels split into
//   "baseline": pixels that already differ in the same round's r<R>-open frame (HUD text, sun rays, gorilla sprite arcs)
//   "residual": every other differing pixel, which is what a banana, crater or explosion difference would show up as.
// Then lists the frames with the largest residual QBasic-vs-QB64 difference by frame kind.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const [evDir, portDir, ...matches] = process.argv.slice(2);
if (!evDir || !portDir || !matches.length) throw new Error('usage: node tools/dos/compare-frames.mjs <evidenceDir> <portDir> <match>...');
const maxList = Number(process.env.MAX_LIST ?? 12);
const dirs = { qbasic: [join(evDir, 'dos', 'frames'), 'oracle'], qb64: [join(evDir, 'oracle'), 'oracle'], port: [portDir, 'scene'] };
const load = (who, m, f) => {
  const p = join(dirs[who][0], `${dirs[who][1]}-${m}-${f}.attr`);
  return existsSync(p) ? readFileSync(p) : null;
};
const frames = (who, m) => {
  const head = `${dirs[who][1]}-${m}-`;
  return readdirSync(dirs[who][0]).filter((f) => f.startsWith(head) && f.endsWith('.attr') && /^r\d+-/.test(f.slice(head.length))).map((f) => f.slice(head.length, -5));
};
const diffSet = (a, b) => {
  const s = new Set();
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) s.add(i);
  return s;
};
const kind = (f) => (/^r\d+-(open|final|gameover)$/.test(f) ? f.replace(/^r\d+-/, '') : f.replace(/^r\d+-t\d+-/, '').replace(/-\d+[LR]?$/, ''));

const total = { frames: 0, qq: 0, qp: 0, bp: 0, resid: 0 };
const allKinds = {};
for (const m of matches) {
  const q = new Set(frames('qbasic', m)), b = new Set(frames('qb64', m)), p = new Set(frames('port', m));
  const common = [...q].filter((f) => b.has(f) && p.has(f));
  const baseline = {};
  let eqQB = 0, eqQP = 0, eqBP = 0, residFrames = 0;
  const byKind = {};
  const rows = [];
  for (const f of common) {
    const A = load('qbasic', m, f), B = load('qb64', m, f), P = load('port', m, f);
    const r = f.split('-')[0];
    if (!(r in baseline)) {
      const o = `${r}-open`;
      const oa = q.has(o) && b.has(o) ? [load('qbasic', m, o), load('qb64', m, o)] : null;
      baseline[r] = oa ? diffSet(oa[0], oa[1]) : new Set();
    }
    const dQB = diffSet(A, B);
    if (dQB.size === 0) eqQB++;
    if (diffSet(A, P).size === 0) eqQP++;
    if (diffSet(B, P).size === 0) eqBP++;
    let resid = 0;
    for (const i of dQB) if (!baseline[r].has(i)) resid++;
    if (resid > 0) {
      residFrames++;
      const k = kind(f);
      byKind[k] ??= { frames: 0, px: 0 };
      byKind[k].frames++; byKind[k].px += resid;
      const g = (allKinds[k.replace(/\d+$/, '#')] ??= { frames: 0, px: 0, max: 0, ex: '' });
      g.frames++; g.px += resid; if (resid > g.max) { g.max = resid; g.ex = m + ':' + f; }
      rows.push([f, dQB.size, resid]);
    }
    total.resid += resid;
  }
  total.frames += common.length; total.qq += eqQB; total.qp += eqQP; total.bp += eqBP;
  console.log(`\n### ${m}: ${common.length} frames in all three (QBasic ${q.size}, QB64 ${b.size}, port ${p.size})`);
  console.log(`| pair | identical frames | differing frames |\n|---|---|---|\n| QBasic = QB64 | ${eqQB} | ${common.length - eqQB} |\n| QBasic = port | ${eqQP} | ${common.length - eqQP} |\n| QB64 = port | ${eqBP} | ${common.length - eqBP} |`);
  console.log(`frames with residual QBasic-vs-QB64 pixels (beyond the round's open-frame baseline): ${residFrames}; by kind: ${JSON.stringify(byKind)}`);
  rows.sort((x, y) => y[2] - x[2]).slice(0, maxList).forEach(([f, d, r]) => console.log(`  ${f}: ${d} px differ, ${r} residual`));
}
console.log('\nresidual QBasic-vs-QB64 pixels by frame kind, all matches (kind | frames with residual | total px | max px in one frame, where):');
for (const [k, g] of Object.entries(allKinds).sort((a, b) => b[1].px - a[1].px)) console.log(`  ${k} | ${g.frames} | ${g.px} | ${g.max} (${g.ex})`);
console.log(`\nTOTAL ${total.frames} frames: QBasic=QB64 ${total.qq}, QBasic=port ${total.qp}, QB64=port ${total.bp}; residual pixels ${total.resid}`);

// Banana-only comparison. A ban-N frame minus the previous ban frame of the same throw is the banana (erase + draw), so
// "delta sets" of QBasic and QB64 are equal when the banana lands on the same pixels with the same sprite, whatever else
// (craters, sprite arcs, HUD) differs between the two. Also the banana x#/y# doubles from the events files.
const hexD = (h) => { const dv = new DataView(new ArrayBuffer(8)); for (let i = 0; i < 8; i++) dv.setUint8(i, parseInt(h.substr(i * 2, 2), 16)); return dv.getFloat64(0, true); };
const qround = (v) => { const f = Math.fround(v), fl = Math.floor(f), d = f - fl; return d < 0.5 ? fl : d > 0.5 ? fl + 1 : fl % 2 === 0 ? fl : fl + 1; };
export function banana(m) {
  const evOf = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')).events ?? [] : []);
  const eq = Object.fromEntries(evOf(join(evDir, 'dos', 'frames', `oracle-${m}-events.json`)).filter((e) => e.banana).map((e) => [e.frame, e.banana]));
  const eb = Object.fromEntries(evOf(join(evDir, 'oracle', `oracle-${m}-events.json`)).filter((e) => e.banana).map((e) => [e.frame, e.banana]));
  const names = frames('qbasic', m).filter((f) => /-ban-\d+$/.test(f) && f in eb && f in eq).sort();
  let steps = 0, bitDiff = 0, pixDiff = 0, deltaDiff = 0, maxD = 0;
  const flips = [], dd = [];
  let prev = null;
  for (const f of names) {
    const [r, t] = f.split('-');
    const A = load('qbasic', m, f), B = load('qb64', m, f);
    steps++;
    const qx = hexD(eq[f].xHex), qy = hexD(eq[f].yHex), bx = hexD(eb[f].xHex), by = hexD(eb[f].yHex);
    if (eq[f].xHex !== eb[f].xHex || eq[f].yHex !== eb[f].yHex) bitDiff++;
    maxD = Math.max(maxD, Math.abs(qx - bx), Math.abs(qy - by));
    if (qround(qx) !== qround(bx) || qround(qy) !== qround(by)) { pixDiff++; flips.push(`${f}: QBasic (${qx}, ${qy}) -> (${qround(qx)}, ${qround(qy)}), QB64 (${bx}, ${by}) -> (${qround(bx)}, ${qround(by)})`); }
    if (prev && prev.t === `${r}-${t}`) {
      let n = 0;
      for (let i = 0; i < A.length; i++) if ((A[i] !== prev.A[i]) !== (B[i] !== prev.B[i]) || (A[i] !== prev.A[i] && A[i] !== B[i])) n++;
      if (n) { deltaDiff++; dd.push(`${f}: ${n}`); }
    }
    prev = { t: `${r}-${t}`, A, B };
  }
  return { steps, bitDiff, pixDiff, deltaDiff, maxD, flips, dd };
}
if (process.env.BANANA) for (const m of matches) {
  const b = banana(m);
  console.log(`\n#### banana ${m}: ${b.steps} steps; x#/y# bits differ in ${b.bitDiff}; max |dx|,|dy| ${b.maxD}; steps rounding to another pixel ${b.pixDiff}; steps whose banana footprint differs ${b.deltaDiff}`);
  b.flips.slice(0, maxList).forEach((l) => console.log('  pixel flip ' + l));
  b.dd.slice(0, maxList).forEach((l) => console.log('  footprint ' + l));
}