/* global process, console, Buffer */
// Turn a DOS oracle run folder (F<nnnn>.P0..P3 BSAVE bit planes, EVENTS.TXT, ENDNOTE.TXT, optional PT<nnnn>.BIN) into
//   <out>/oracle-<match>-<frame>.attr   640x350 attribute bytes, row-major (the format npm run compare / compare-match read)
//   <out>/oracle-<match>-events.json    { match, events: [...], end, frames, dumpMode: "planes" }
// The events file drops the internal file key so its events have the same fields as the QB64 oracle's (compare-match diffs every field).
// Usage: node tools/dos/dos-frames-to-attr.mjs <runDir> <outDir>
// BSAVE file = 7 byte header (0xFD, segment, offset, length) + 28000 bytes. SCREEN 9 is planar: 80 bytes per row per plane,
// bit 7 = leftmost pixel, attribute = plane0 | plane1 << 1 | plane2 << 2 | plane3 << 3.
// If a PT<nnnn>.BIN (POINT dump) exists next to a frame, the planes are checked against it byte for byte.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [runDir, outDir] = process.argv.slice(2);
if (!runDir || !outDir) throw new Error('usage: node tools/dos/dos-frames-to-attr.mjs <runDir> <outDir>');
mkdirSync(outDir, { recursive: true });
const W = 640, H = 350, PLANE = 28000;

const lines = readFileSync(join(runDir, 'EVENTS.TXT'), 'latin1').split(/\r?\n/).filter((l) => l.length > 0);
const match = lines[0].replace(/^match\s+/, '').trim();
const events = lines.slice(1).map((l) => JSON.parse(l));
const end = existsSync(join(runDir, 'ENDNOTE.TXT')) ? readFileSync(join(runDir, 'ENDNOTE.TXT'), 'latin1').split(/\r?\n/)[0].trim() : 'unknown';

function plane(file, p) {
  const b = readFileSync(join(runDir, `${file}.P${p}`));
  if (b.length !== PLANE + 7 || b[0] !== 0xfd) throw new Error(`${file}.P${p}: not a ${PLANE}-byte BSAVE file (got ${b.length} bytes)`);
  return b.subarray(7);
}

// QBasic and QB64 print a DOUBLE differently in the last digit (QB64 falls back to 15 digits when the 16th is a 9, QBasic does not), so the decimal
// x/y of EVENTS.TXT is not comparable. The xHex/yHex bytes are exact: rewrite x and y from them with the port's num16 rule (src/demo/match-frames.ts).
const num16 = (v) => { const s = v.toExponential(15); return Number(s.charAt(s.indexOf('e') - 1) === '9' ? v.toExponential(14) : s); };
const fromHex = (h) => Buffer.from(h, 'hex').readDoubleLE(0);
function withHexDecimals(o) {
  if (o && typeof o === 'object') {
    for (const k of Object.keys(o)) o[k] = withHexDecimals(o[k]);
    if (typeof o.xHex === 'string' && typeof o.yHex === 'string') { o.x = num16(fromHex(o.xHex)); o.y = num16(fromHex(o.yHex)); }
  }
  return o;
}

let pointChecks = 0;
for (const ev of events) {
  const pl = [0, 1, 2, 3].map((p) => plane(ev.file, p));
  const attr = Buffer.alloc(W * H);
  for (let y = 0; y < H; y++) {
    for (let bx = 0; bx < W / 8; bx++) {
      const o = y * 80 + bx;
      for (let k = 0; k < 8; k++) {
        const s = 7 - k;
        attr[y * W + bx * 8 + k] = ((pl[0][o] >> s) & 1) | (((pl[1][o] >> s) & 1) << 1) | (((pl[2][o] >> s) & 1) << 2) | (((pl[3][o] >> s) & 1) << 3);
      }
    }
  }
  const pt = join(runDir, `PT${ev.file.slice(1)}.BIN`);
  if (existsSync(pt)) {
    const ref = readFileSync(pt);
    let bad = 0;
    for (let i = 0; i < W * H; i++) if (ref[i] !== attr[i]) bad++;
    console.log(`${ev.frame}: planes vs POINT: ${ref.length === W * H ? bad + ' differing bytes of ' + W * H : 'bad POINT size ' + ref.length}`);
    pointChecks++;
  }
  writeFileSync(join(outDir, `oracle-${match}-${ev.frame}.attr`), attr);
}
writeFileSync(join(outDir, `oracle-${match}-events.json`), JSON.stringify({ match, events: events.map((e) => withHexDecimals(Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'file')))), end, frames: events.length, dumpMode: 'planes' }));
console.log(`${match}: ${events.length} frames, end '${end}', ${pointChecks} POINT check(s) -> ${outDir}`);






