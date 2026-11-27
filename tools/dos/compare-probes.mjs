/* global process, console */
// Compare the three result sets of the probes line by line: <DIR>/NAME.qbasic.txt, NAME.qb64.txt, NAME.port.txt.
// Usage: node tools/dos/compare-probes.mjs <dir> [floats rnd round]   (exit code 0 even with mismatches: they are the finding)
// Prints a table per probe (rows grouped by the first word of each line) and every mismatching line with its exact bytes.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) throw new Error('usage: node tools/dos/compare-probes.mjs <dir> [floats rnd round]');
const names = process.argv.length > 3 ? process.argv.slice(3) : ['floats', 'rnd', 'round'];
const read = (name, who) => {
  const p = join(dir, `${name.toUpperCase()}.${who}.txt`);
  return existsSync(p) ? readFileSync(p, 'utf8').split(/\r?\n/).filter((l) => l.length > 0) : null;
};
const pairs = [['qbasic', 'qb64'], ['qbasic', 'port'], ['qb64', 'port']];

for (const name of names) {
  const set = { qbasic: read(name, 'qbasic'), qb64: read(name, 'qb64'), port: read(name, 'port') };
  console.log(`\n## ${name}`);
  const n = Math.max(...Object.values(set).map((x) => (x ? x.length : 0)));
  const groups = new Map();
  const bad = [];
  for (let i = 0; i < n; i++) {
    const g = (set.qbasic?.[i] ?? set.qb64?.[i] ?? set.port?.[i] ?? '').split(' ')[0];
    const row = groups.get(g) ?? { lines: 0, m: [0, 0, 0] };
    row.lines++;
    pairs.forEach(([a, b], k) => {
      if (set[a] && set[b] && set[a][i] === set[b][i]) row.m[k]++;
    });
    groups.set(g, row);
    if (set.qbasic && set.qb64 && set.port && !(set.qbasic[i] === set.qb64[i] && set.qb64[i] === set.port[i])) bad.push(i);
  }
  console.log('| group | lines | QBasic=QB64 | QBasic=port | QB64=port |\n|---|---|---|---|---|');
  for (const [g, r] of groups) console.log(`| ${g} | ${r.lines} | ${r.m[0]} | ${r.m[1]} | ${r.m[2]} |`);
  if (name === 'floats' && set.qbasic && set.qb64) banPixels(set.qbasic, set.qb64);
  console.log(`\nlines where the three are not all equal: ${bad.length}`);
  for (const i of bad.slice(0, Number(process.env.MAX_BAD ?? 40))) {
    console.log(`line ${i + 1}:\n  qbasic ${set.qbasic[i]}\n  qb64   ${set.qb64[i]}\n  port   ${set.port[i]}`);
  }
}

// How far apart are the banana positions (the "ban" lines), and would the game's POINT/PUT coordinate rounding
// (float32, then round half to even: the port's qbRound) land on a different pixel?
function banPixels(a, b) {
  const dbl = (hex) => {
    const dv = new DataView(new ArrayBuffer(8));
    for (let i = 0; i < 8; i++) dv.setUint8(i, parseInt(hex.substr(i * 2, 2), 16));
    return dv.getFloat64(0, true);
  };
  const rnd = (v) => {
    const f = Math.fround(v);
    const fl = Math.floor(f);
    const d = f - fl;
    return d < 0.5 ? fl : d > 0.5 ? fl + 1 : fl % 2 === 0 ? fl : fl + 1;
  };
  let n = 0, maxD = 0, pixDiff = 0;
  const diffs = [];
  a.forEach((la, i) => {
    if (!la.startsWith('ban ')) return;
    const x = la.trim().split(/\s+/), y = b[i].trim().split(/\s+/);
    for (const k of [3, 4]) {
      const va = dbl(x[k]), vb = dbl(y[k]);
      maxD = Math.max(maxD, Math.abs(va - vb));
      if (rnd(va) !== rnd(vb)) {
        pixDiff++;
        diffs.push(`case ${x[1]} step ${x[2]} ${k === 3 ? 'x' : 'y'}: qbasic ${va} -> ${rnd(va)}, qb64 ${vb} -> ${rnd(vb)}`);
      }
    }
    n++;
  });
  console.log(`\nbanana positions: ${n} steps, max |QBasic - QB64| = ${maxD}, coordinates landing on a different pixel: ${pixDiff}`);
  diffs.slice(0, 10).forEach((d) => console.log('  ' + d));
}
