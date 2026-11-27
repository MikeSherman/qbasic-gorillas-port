/* global process, console */
// Compare raster-probe images: <dirA>/IMG<n>.BIN vs <dirB>/IMG<n>.BIN (640x350 attribute bytes from POINT).
// Usage: node tools/dos/raster-compare.mjs <dirA> <dirB> [--cells] [--circles]
//   default : per image, pixels set only in A, only in B, and different colour
//   --cells : IMG2 (short-line grid) per cell: which (dx, dy, direction) lines differ and the differing pixels relative to the start
//   --circles : IMG3 per radius: pixel count in A and B and the offsets (relative to the centre) present in only one of them
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const [A, B, ...flags] = process.argv.slice(2);
if (!A || !B) throw new Error('usage: node tools/dos/raster-compare.mjs <dirA> <dirB> [--cells] [--circles]');
const W = 640;
const img = (d, n) => readFileSync(join(d, `IMG${n}.BIN`));
for (let n = 1; n <= 6; n++) {
  if (!existsSync(join(A, `IMG${n}.BIN`)) || !existsSync(join(B, `IMG${n}.BIN`))) continue;
  const a = img(A, n), b = img(B, n);
  let onlyA = 0, onlyB = 0, col = 0, setA = 0, setB = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i]) setA++;
    if (b[i]) setB++;
    if (a[i] === b[i]) continue;
    if (!b[i]) onlyA++;
    else if (!a[i]) onlyB++;
    else col++;
  }
  console.log(`IMG${n}: set A ${setA}, B ${setB}; only in A ${onlyA}, only in B ${onlyB}, other colour ${col}`);
}
if (flags.includes('--cells')) {
  const a = img(A, 2), b = img(B, 2);
  const kinds = [['down-right', 15, 2, 2], ['up-left (drawn from far end)', 12, 36, 2], ['up-right', 10, 2, 16]];
  let bad = 0;
  const out = [];
  for (let dy = 0; dy <= 11; dy++) for (let dx = 0; dx <= 15; dx++) {
    const cx = dx * 40, cy = dy * 29;
    for (const [name, c] of kinds) {
      const da = [], db = [];
      for (let y = cy; y < cy + 29 && y < 350; y++) for (let x = cx; x < cx + 40; x++) {
        const i = y * W + x;
        if ((a[i] === c) !== (b[i] === c)) (a[i] === c ? da : db).push(`${x - cx},${y - cy}`);
      }
      if (da.length || db.length) { bad++; out.push(`dx ${dx} dy ${dy} ${name}: only A [${da.join(' ')}] only B [${db.join(' ')}]`); }
    }
  }
  console.log(`\nIMG2 lines that differ: ${bad} of ${16 * 12 * 3}`);
  out.slice(0, Number(process.env.MAX_LIST ?? 40)).forEach((l) => console.log('  ' + l));
}
if (flags.includes('--circles')) {
  const a = img(A, 3), b = img(B, 3);
  const cells = [];
  for (let r = 1; r <= 30; r++) cells.push([`r=${r}`, 30 + ((r - 1) % 10) * 62, 35 + Math.floor((r - 1) / 10) * 65, 31]);
  for (let k = 1; k <= 20; k++) cells.push([`r=${k * 0.5}`, 30 + ((k - 1) % 10) * 62, 240 + Math.floor((k - 1) / 10) * 50, 11]);
  for (const [name, cx, cy, R] of cells) {
    const pa = [], pb = [];
    let na = 0, nb = 0;
    for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) {
      if (y < 0 || y >= 350 || x < 0 || x >= W) continue;
      const i = y * W + x;
      if (a[i]) na++;
      if (b[i]) nb++;
      if (!!a[i] !== !!b[i]) (a[i] ? pa : pb).push(`${x - cx},${y - cy}`);
    }
    console.log(`${name}: A ${na} px, B ${nb} px; only A [${pa.slice(0, 16).join(' ')}${pa.length > 16 ? ' ...' + pa.length : ''}] only B [${pb.slice(0, 16).join(' ')}${pb.length > 16 ? ' ...' + pb.length : ''}]`);
  }
}
