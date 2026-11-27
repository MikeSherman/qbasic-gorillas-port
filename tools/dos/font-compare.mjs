/* global process, console */
// Compare SCREEN 9 glyphs (font probe IMG7.BIN: CHR$(32..126) on row 1) from QBasic and QB64 with 8x14 ROM font dumps
// (256 x 14 bytes, MSB = leftmost pixel), e.g. spacerace/romfont font-bin/ibm-ega__8x14.bin and IBM_VGA_8x14.bin.
// Usage: node tools/dos/font-compare.mjs <qbasic IMG7.BIN> <qb64 IMG7.BIN> <name=rom.bin> [<name=rom.bin> ...]
// Prints, per pair, how many of the 95 printable glyphs are identical and which differ.
import { readFileSync } from 'node:fs';

const [qbasicImg, qb64Img, ...roms] = process.argv.slice(2);
if (!qbasicImg || !qb64Img) throw new Error('usage: font-compare.mjs <qbasic IMG7.BIN> <qb64 IMG7.BIN> [name=rom.bin ...]');
const W = 640;
const fromImg = (f) => {
  const b = readFileSync(f);
  const g = {};
  for (let k = 32; k <= 126; k++) {
    const c = k - 32, cx = (c % 80) * 8, cy = Math.floor(c / 80) * 14;
    const rows = [];
    for (let y = 0; y < 14; y++) {
      let v = 0;
      for (let x = 0; x < 8; x++) v = (v << 1) | (b[(cy + y) * W + cx + x] ? 1 : 0);
      rows.push(v);
    }
    g[k] = rows;
  }
  return g;
};
const fromRom = (f) => {
  const b = readFileSync(f);
  const g = {};
  for (let k = 32; k <= 126; k++) g[k] = Array.from(b.subarray(k * 14, k * 14 + 14));
  return g;
};
const sets = { QBasic: fromImg(qbasicImg), QB64: fromImg(qb64Img) };
for (const r of roms) {
  const [name, file] = r.split('=');
  sets[name] = fromRom(file);
}
const names = Object.keys(sets);
for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
  const a = sets[names[i]], b = sets[names[j]];
  const diff = [];
  let px = 0;
  for (let k = 32; k <= 126; k++) {
    let d = 0;
    for (let y = 0; y < 14; y++) { let x = a[k][y] ^ b[k][y]; while (x) { d += x & 1; x >>= 1; } }
    if (d) { diff.push(String.fromCharCode(k)); px += d; }
  }
  console.log(`${names[i]} vs ${names[j]}: ${95 - diff.length} of 95 glyphs identical, ${px} differing pixels; differ: ${diff.join('')}`);
}
