/**
 * Port twin of the probes in tools/dos/probes/*.bas: writes <OUT>/FLOATS.port.txt, RND.port.txt, ROUND.port.txt
 * in exactly the line format the BASIC programs write, using the port's own code (long-double.ts, rng.ts, qb-math.ts).
 * Usage: npx tsx tools/dos/port-probes.ts <outDir>
 * Not a game-code change; it only calls exported functions. TIMER has no port twin (the port has no TIMER of its own).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cosSin, divInt, fromDouble, mul, toDouble, LDBL } from '../../src/sim/long-double.ts';
import { QBasicRng } from '../../src/sim/rng.ts';
import { cint } from '../../src/sim/qb-math.ts';
import { bananaAt } from '../../src/sim/play-shot.ts';

const dv = new DataView(new ArrayBuffer(8));
const bytes = (n: number): string => Array.from({ length: n }, (_, i) => dv.getUint8(i).toString(16).toUpperCase().padStart(2, '0')).join('');
/** MKD$ as hex (little endian). -0 is written as +0: FIX(-.5) is 0 in QBasic and the port never reads the sign of zero. */
const hd = (v: number): string => (dv.setFloat64(0, v === 0 ? 0 : v, true), bytes(8));
/** MKS$ as hex. */
const hs = (v: number): string => (dv.setFloat32(0, v, true), bytes(4));
/** QBasic PRINT of a number: a leading space instead of the sign when positive, always a trailing space. */
const pn = (n: number): string => (n < 0 ? '-' : ' ') + String(Math.abs(n)) + ' ';

const out = process.argv[2];
if (!out) throw new Error('usage: tsx tools/dos/port-probes.ts <outDir>');
mkdirSync(out, { recursive: true });
const save = (name: string, lines: string[]): void => writeFileSync(join(out, name), lines.join('\r\n') + '\r\n');

// ---- floats (mirrors floats.bas; the DATA lists are repeated here on purpose, the files are compared line by line)
const angles = ['0', '1', '15', '30', '45', '55', '60', '75', '89', '90', '135', '180', '270', '360', '89.9', '90.1', '269.9', '0.25', '359.667', '-35'];
const velSets: [string, number[]][] = ['55', '45', '90', '0', '180', '270'].map((a) => [a, [70, 200, 500, 1000]]);
const sqrs = ['2', '3', '5', '10', '.1', '1234.5678', '100', '0.5'];
const winds = [-4, 0, 3, 9, -9];
const cases: [number, number, string, number, number, number][] = [
  [100, 200, '45', 70, 3, 9.8],
  [500, 150, '135', 70, -4, 9.8],
  [300, 100, '55', 70, -4, 9.8],
  [200, 250, '90', 200, 0, 9.8],
  [400, 120, '0', 100, 9, 5],
  [50, 300, '30', 360, -9, 20],
];
const pi = Math.PI;
const f: string[] = [`pi ${hd(pi)}`];
for (const a of angles) f.push(`val ${a} ${hd(parseFloat(a))}`);
for (const a of angles) {
  for (const [tag, d] of [['cs', parseFloat(a)], ['csmirror', 180 - parseFloat(a)]] as const) {
    const r = (d / 180) * pi;
    const t = cosSin(r);
    f.push(`${tag} ${a} ${hd(r)} ${hd(t.cos)} ${hd(t.sin)}`);
  }
}
for (const [a, vs] of velSets) {
  const t = cosSin((parseFloat(a) / 180) * pi);
  for (const v of vs) f.push(`vel ${a} ${pn(v)} ${hd(t.cos * v)} ${hd(t.sin * v)}`);
}
for (const q of sqrs) f.push(`sqr ${q} ${hd(Math.sqrt(parseFloat(q)))}`);
for (const w of winds) f.push(`wind5 ${pn(w)} ${hd(toDouble(divInt(w, 5, LDBL)))} ${hs(Math.fround(w / 5))}`);
f.push(`scr350 350 ${hd(toDouble(divInt(350, 350, LDBL)))} ${hs(1)}`);
f.push(`scr350 200 ${hd(toDouble(divInt(200, 350, LDBL)))}`);
{
  let t = 0;
  for (let i = 1; i <= 12; i++) {
    t += 0.1;
    const T = fromDouble(t);
    f.push(`t ${pn(i)} ${hd(t)} ${hd(toDouble(mul(T, T, LDBL)))} ${hd(t * t)}`);
  }
}
for (const [ci, [sx, sy, a, vel, wind, g]] of cases.entries()) {
  const tr = cosSin((parseFloat(a) / 180) * pi);
  const ix = tr.cos * vel;
  const iy = tr.sin * vel;
  let t = 0;
  for (let i = 1; i <= 30; i++) {
    t += 0.1;
    const [x, y] = bananaAt(sx, sy, ix, iy, wind, g, t);
    f.push(`ban ${pn(ci + 1)} ${pn(i)} ${hd(x)} ${hd(y)}`);
  }
}
save('FLOATS.port.txt', f);

// ---- rnd (mirrors rnd.bas). ONE generator for the whole file: RANDOMIZE keeps the low byte of the current state, in QBasic and QB64 too.
const dump = (label: string, g: QBasicRng): string => `${label} ${Array.from({ length: 20 }, () => hs(g.next())).join(' ')}`;
const g = new QBasicRng();
const r: string[] = [dump('norandomize', g)];
const seeded = (label: string, n: number): string => (g.randomize(n), dump(label, g));
[2024, 7, 0, -5].forEach((n, i) => r.push(seeded(`int${i + 1}`, n)));
[2024, 7, 0, -5, 0.5, 1234.5678].forEach((n, i) => r.push(seeded(`single${i + 1}`, Math.fround(n))));
[2024, 7, 0, -5, 0.5, 1234.5678, 100000, 32767.5].forEach((n, i) => r.push(seeded(`double${i + 1}`, n)));
g.randomize(2024);
g.next();
g.randomize(7);
r.push(dump('int-2024-then-7', g));
g.randomize(2024);
const a = g.next();
r.push(`rnd0 ${hs(a)} ${hs(a)}`); // RND(0) repeats the last value; the port has no RND(0), so this line only restates it
save('RND.port.txt', r);
// ---- round (mirrors round.bas): the port's cint(); an INTEGER overflow is "E6" (QBasic error 6)
const ints16 = (n: number): string => (n >= -32768 && n <= 32767 ? String(n) : 'E6');
const o: string[] = [];
for (const a of ['-2.5', '-1.5', '-.5', '.5', '1.5', '2.5', '3.5', '2.50001', '-2.50001', '.49999', '.5000001', '32767.4', '32767.5', '32768', '-32768.4', '-32768.5', '-32769']) {
  const d = parseFloat(a);
  const s = Math.fround(d);
  const cd = ints16(cint(d));
  const cs = ints16(cint(s));
  o.push(`round ${a} cintD=${cd} cintS=${cs} assignD=${cd} assignS=${cs} intD=${hd(Math.floor(d))} fixD=${hd(Math.trunc(d))} intS=${hd(Math.floor(s))} fixS=${hd(Math.trunc(s))}`);
}
save('ROUND.port.txt', o);
