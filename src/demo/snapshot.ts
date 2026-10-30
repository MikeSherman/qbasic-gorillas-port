/**
 * Headless PNG snapshot of the rendered scene — no browser, no dev server.
 *
 * Uses the same pure render modules the canvas uses (rasterizeScene +
 * attrBufferToRGBA) so the PNG is exactly what the React canvas paints for a
 * given seed. Writes an uncompressed (stored) PNG with a dependency-free
 * encoder so this runs anywhere Node runs.
 *
 *   npm run snapshot                 # seed 2024 -> evidence/scene-2024.png
 *   npm run snapshot -- 777          # seed 777
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { QBasicRng } from '../sim/rng.ts';
import { generateCityscape } from '../sim/cityscape.ts';
import { rasterizeScene, attrBufferToRGBA } from '../render/scene.ts';

function crc32(buf: Uint8Array): number {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]!;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type);
  const body = new Uint8Array(typeBytes.length + data.length);
  body.set(typeBytes, 0);
  body.set(data, typeBytes.length);
  const len = data.length;
  const out = new Uint8Array(4 + body.length + 4);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, len);
  out.set(body, 4);
  dv.setUint32(4 + body.length, crc32(body));
  return out;
}

function encodePng(rgba: Uint8ClampedArray, w: number, h: number): Uint8Array {
  // Build raw scanlines (filter byte 0 per row) then zlib-compress for IDAT.
  const raw = new Uint8Array(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 4)] = 0;
    for (let x = 0; x < w * 4; x++) raw[y * (1 + w * 4) + 1 + x] = rgba[y * w * 4 + x]!;
  }
  const idatData = deflateSync(raw);
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w);
  dv.setUint32(4, h);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [sig, chunk('IHDR', ihdr), chunk('IDAT', idatData), chunk('IEND', new Uint8Array(0))];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const png = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { png.set(p, o); o += p.length; }
  return png;
}

const seed = Number(process.argv[2]) || 2024;
const scene = generateCityscape(new QBasicRng(seed));
const buf = rasterizeScene(scene);
const rgba = attrBufferToRGBA(buf);
const png = encodePng(rgba, buf.width, buf.height);

const dir = join(process.cwd(), 'evidence');
mkdirSync(dir, { recursive: true });
const path = join(dir, `scene-${seed}.png`);
writeFileSync(path, png);
console.log(`wrote ${path} (${buf.width}x${buf.height}, seed ${seed}, slope ${scene.slope}, ${scene.buildings.length} buildings)`);
