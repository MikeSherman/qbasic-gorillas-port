/**
 * Headless CLI demo — run the deterministic sim core with no browser/UI.
 *
 * Generates a seeded scene, fires a shot, and prints the skyline + banana arc
 * as ASCII plus the outcome. Lets you *see* the engine work before the React
 * renderer (S3) exists. Fully deterministic: same seed + move => same picture.
 *
 * Run:
 *   npm run demo                 # defaults: seed 2024, 45deg, velocity 55
 *   npm run demo -- 777 60 70    # seed angle velocity
 */

import { createGame, step, type Move } from '../sim/game.ts';
import { DenseAttrBuffer, OBJECTCOLOR } from '../sim/collision.ts';

const COLS = 80;
const ROWS = 25;

function arg(i: number, fallback: number): number {
  const v = Number(process.argv[2 + i]);
  return Number.isFinite(v) ? v : fallback;
}

const seed = arg(0, 2024);
const angleDeg = arg(1, 45);
const velocity = arg(2, 55);

const game = createGame({ seed });

// Build an attribute buffer the collision model reads: skyline buildings +
// gorilla silhouettes stamped as OBJECTCOLOR (what the renderer will do later).
const buf = new DenseAttrBuffer(game.config.width, game.config.height);
for (const b of game.cityscape.buildings) {
  buf.fillRect(b.x, b.top, b.width, b.height, 5); // building attr
}
const stampGorilla = (x: number, y: number) =>
  buf.fillRect(x - 6, y - 14, 12, 16, OBJECTCOLOR);
stampGorilla(game.cityscape.leftGorilla.x, game.cityscape.leftGorilla.y);
stampGorilla(game.cityscape.rightGorilla.x, game.cityscape.rightGorilla.y);

const move: Move = { angleDeg, velocity };
const result = step(game, move, buf);

// Render to an ASCII grid scaled from 640x350 down to 80x25.
const grid: string[][] = Array.from({ length: ROWS }, () =>
  Array.from({ length: COLS }, () => ' '),
);
const sx = (x: number) => Math.min(COLS - 1, Math.max(0, Math.round((x / game.config.width) * (COLS - 1))));
const sy = (y: number) => Math.min(ROWS - 1, Math.max(0, Math.round((y / game.config.height) * (ROWS - 1))));

// buildings
for (const b of game.cityscape.buildings) {
  for (let x = b.x; x < b.x + b.width; x += 8) {
    for (let y = b.top; y < b.height + b.top; y += 14) {
      grid[sy(y)]![sx(x)] = '#';
    }
  }
}
// gorillas
grid[sy(game.cityscape.leftGorilla.y)]![sx(game.cityscape.leftGorilla.x)] = 'G';
grid[sy(game.cityscape.rightGorilla.y)]![sx(game.cityscape.rightGorilla.x)] = 'G';
// banana arc
for (const p of result.path) {
  const r = sy(p.y);
  const c = sx(p.x);
  if (grid[r]![c] === ' ') grid[r]![c] = '.';
}
// impact marker
const last = result.path[result.path.length - 1];
if (last) grid[sy(last.y)]![sx(last.x)] = '*';

console.log(`\n  GORILLAS — headless sim demo`);
console.log(`  seed=${seed}  slope=${game.cityscape.slope}  wind=${game.wind}  buildings=${game.cityscape.buildings.length}`);
console.log(`  shot: angle=${angleDeg}deg  velocity=${velocity}  (player ${game.current})\n`);
console.log('  +' + '-'.repeat(COLS) + '+');
for (const row of grid) console.log('  |' + row.join('') + '|');
console.log('  +' + '-'.repeat(COLS) + '+');
console.log(`\n  outcome: ${JSON.stringify(result.outcome)}`);
console.log(`  scores : P1=${result.state.scores[1]}  P2=${result.state.scores[2]}`);
console.log(`  path   : ${result.path.length} steps (fixed dt=0.1)\n`);
