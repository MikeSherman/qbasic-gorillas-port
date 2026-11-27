/**
 * Headless PNG snapshot of the rendered scene (no browser, no dev server).
 *
 * Uses the same pure render modules the canvas uses (rasterizeScene +
 * attrBufferToRGBA) so the PNG is exactly what the React canvas paints for a
 * given seed. Writes an uncompressed (stored) PNG with a dependency-free
 * encoder so this runs anywhere Node runs.
 *
 * Also writes evidence/scene-<seed>.attr: width*height bytes, one attribute
 * index (0..15) per pixel, row-major from the top-left, the same layout as the
 * QB64 oracle's evidence/oracle/oracle-<seed>.attr. `npm run compare` reads it.
 * The snapshot draws the round-start HUD (Player 1, Player 2, 0>Score<0) with the
 * original's 8x14 glyphs, like the oracle does.
 *
 *   npm run snapshot                 # seed 2024 -> evidence/scene-2024.png
 *   npm run snapshot -- 777          # seed 777
 *   npm run snapshot -- 777 --target qbasic   # writes scene-qbasic-777.*
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createGame } from '../sim/game.ts';
import { hudTexts } from '../render/hud.ts';
import { rasterizeScene, attrBufferToRGBA } from '../render/scene.ts';
import { encodePng } from '../tools/png.ts';
import { DEFAULT_TARGET, parseTarget, targetSuffix, type RenderTarget } from '../sim/target.ts';

const argv = process.argv.slice(2);
const tIdx = argv.indexOf('--target');
let target: RenderTarget = DEFAULT_TARGET;
if (tIdx >= 0) {
  try {
    target = parseTarget(argv[tIdx + 1] ?? '');
  } catch (e) {
    console.error(`snapshot: ${(e as Error).message}`);
    process.exit(2);
  }
}
const seedArg = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--target');
const seed = seedArg === undefined ? 2024 : Number(seedArg);
if (Number.isNaN(seed)) {
  console.error(`snapshot: seed must be a number, got "${seedArg}"`);
  process.exit(2);
}
const game = createGame({ seed, target });
const scene = game.cityscape;
// The HUD the original prints at the start of a round: both names and the 0>Score<0 line.
const hud = hudTexts(game, { player1Name: 'Player 1', player2Name: 'Player 2', current: 1 });
const buf = rasterizeScene(scene, hud, target);
const rgba = attrBufferToRGBA(buf);
const png = encodePng(rgba, buf.width, buf.height);

const attrs = new Uint8Array(buf.width * buf.height);
for (let y = 0; y < buf.height; y++) {
  for (let x = 0; x < buf.width; x++) attrs[y * buf.width + x] = buf.attrAt(x, y);
}

const dir = join(process.cwd(), 'evidence');
mkdirSync(dir, { recursive: true });
const path = join(dir, `scene${targetSuffix(target)}-${seed}.png`);
writeFileSync(path, png);
writeFileSync(join(dir, `scene${targetSuffix(target)}-${seed}.attr`), attrs);
console.log(`wrote ${path} (${buf.width}x${buf.height}, seed ${seed}, slope ${scene.slope}, ${scene.buildings.length} buildings) + .attr`);
