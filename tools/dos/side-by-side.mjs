/* global process, console, Buffer */
// Side-by-side PNG of 2 or 3 attribute frames (QBasic | QB64 | port), optionally a zoomed crop.
// Usage: node tools/dos/side-by-side.mjs <out.png> <palette.pal> <x> <y> <w> <h> <scale> <a.attr> <b.attr> [c.attr]
// Pixels where a frame differs from the FIRST one get a thin red border mark only in the legend row (kept simple: no overlay).
// Palette: 16 x RGB (48 bytes), as written next to the QB64 captures (oracle-<seed>.pal).
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const [out, palFile, X, Y, Wc, Hc, S, ...files] = process.argv.slice(2);
if (!files.length) throw new Error('usage: side-by-side.mjs <out.png> <pal> <x> <y> <w> <h> <scale> <a.attr> <b.attr> [c.attr]');
const x0 = +X, y0 = +Y, w = +Wc, h = +Hc, s = +S, W = 640;
const pal = readFileSync(palFile);
const frames = files.map((f) => readFileSync(f));
const gap = 6;
const outW = (w * s + gap) * frames.length - gap, outH = h * s;
const rgb = Buffer.alloc(outW * outH * 3, 255);
frames.forEach((fr, k) => {
  const ox = k * (w * s + gap);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = fr[(y0 + y) * W + x0 + x] & 15;
    for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) {
      const o = ((y * s + dy) * outW + ox + x * s + dx) * 3;
      rgb[o] = pal[a * 3]; rgb[o + 1] = pal[a * 3 + 1]; rgb[o + 2] = pal[a * 3 + 2];
    }
  }
});
const raw = Buffer.alloc((outW * 3 + 1) * outH);
for (let y = 0; y < outH; y++) rgb.copy(raw, y * (outW * 3 + 1) + 1, y * outW * 3, (y + 1) * outW * 3);
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(outW, 0); ihdr.writeUInt32BE(outH, 4); ihdr[8] = 8; ihdr[9] = 2;
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(`wrote ${out} (${outW}x${outH})`);
