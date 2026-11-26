/**
 * Headless PNG snapshot of the rendered scene — no browser, no dev server.
 *
 * Uses the same pure render modules the canvas uses (rasterizeScene +
 * attrBufferToRGBA) so the PNG is exactly what the React canvas paints for a
 * given seed. Writes an uncompressed (stored) PNG with a dependency-free
 * encoder so this runs anywhere Node runs.
 *
 * Also writes evidence/scene-<seed>.attr: width*height bytes, one attribute
 * index (0..15) per pixel, row-major from the top-left, the same layout as the
 * QB64 oracle's evidence/oracle/oracle-<seed>.attr. `npm run compare` reads it.
 * The snapshot draws no HUD text, so there is nothing to hide for HUD parity.
 *
 *   npm run snapshot                 # seed 2024 -> evidence/scene-2024.png
 *   npm run snapshot -- 777          # seed 777
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { QBasicRng } from '../sim/rng.ts';
import { generateCityscape } from '../sim/cityscape.ts';
import { rasterizeScene, attrBufferToRGBA } from '../render/scene.ts';
import { encodePng } from '../tools/png.ts';

const seed = Number(process.argv[2]) || 2024;
const scene = generateCityscape(new QBasicRng(seed));
const buf = rasterizeScene(scene);
const rgba = attrBufferToRGBA(buf);
const png = encodePng(rgba, buf.width, buf.height);

const attrs = new Uint8Array(buf.width * buf.height);
for (let y = 0; y < buf.height; y++) {
  for (let x = 0; x < buf.width; x++) attrs[y * buf.width + x] = buf.attrAt(x, y);
}

const dir = join(process.cwd(), 'evidence');
mkdirSync(dir, { recursive: true });
const path = join(dir, `scene-${seed}.png`);
writeFileSync(path, png);
writeFileSync(join(dir, `scene-${seed}.attr`), attrs);
console.log(`wrote ${path} (${buf.width}x${buf.height}, seed ${seed}, slope ${scene.slope}, ${scene.buildings.length} buildings) + .attr`);
