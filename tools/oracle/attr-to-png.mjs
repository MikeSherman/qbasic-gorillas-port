// Turn oracle frames (oracle-<match>-<frame>.attr + oracle-<match>.pal) into PNGs, no dependencies.
// Usage: node tools/oracle/attr-to-png.mjs <dir> <match>
// Also exports attrToPng (one frame) and convertMatch (a folder), used by capture.mjs and capture-match.mjs.
/* global process, console, Buffer */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

const W = 640, H = 350;

const table = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, 'latin1'); data.copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};

/** PNG bytes of one 640x350 attribute frame, coloured by a 48-byte palette (16 x RGB). */
export function attrToPng(a, pal, name = 'frame') {
  if (a.length !== W * H) throw new Error(`${name}: size ${a.length}`);
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    let o = y * (W * 3 + 1) + 1;
    for (let x = 0; x < W; x++) { const c = (a[y * W + x] & 15) * 3; raw[o++] = pal[c]; raw[o++] = pal[c + 1]; raw[o++] = pal[c + 2]; }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** Write a .png next to every oracle-<match>-*.attr in dir. Returns how many. */
export function convertMatch(dir, match) {
  const pal = fs.readFileSync(path.join(dir, `oracle-${match}.pal`));
  let n = 0;
  const prefix = `oracle-${match}-`;
  for (const f of fs.readdirSync(dir)) {
    if (!f.startsWith(prefix) || !f.endsWith('.attr')) continue;
    fs.writeFileSync(path.join(dir, f.replace(/\.attr$/, '.png')), attrToPng(fs.readFileSync(path.join(dir, f)), pal, f));
    n++;
  }
  return n;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [dir, match] = process.argv.slice(2);
  if (!dir || !match) { console.error('usage: node attr-to-png.mjs <dir> <match>'); process.exit(2); }
  console.log(`wrote ${convertMatch(dir, match)} png`);
}
