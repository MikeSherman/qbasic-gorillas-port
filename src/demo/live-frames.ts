/**
 * `npx tsx src/demo/live-frames.ts [seed] [out dir]` (no npm script): headless stand-in for a browser check of the live canvas.
 * Drives the AI through LiveMatch (the path `Flow` and `LiveMatch` replay) until a throw hits, and writes
 * PNGs of the board at: the middle of the hit throw's flight, the first banana frame after, and the end
 * of the throw (gorilla hit, crater, dance). Palette and rendering are the canvas's.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DenseAttrBuffer } from '../sim/collision.ts';
import { aimingPlayer } from '../sim/player.ts';
import { applyJournal, copyBuffer, LiveMatch } from '../render/live-match.ts';
import { attrBufferToRGBA } from '../render/scene.ts';
import { encodePng } from '../tools/png.ts';

const seed = process.argv[2] === undefined ? 2024 : Number(process.argv[2]);
const dir = process.argv[3] ?? join(process.cwd(), 'evidence', 'live');
mkdirSync(dir, { recursive: true });
const png = (name: string, b: DenseAttrBuffer): void => {
  writeFileSync(join(dir, name), encodePng(attrBufferToRGBA(b), b.width, b.height));
  console.log(`live-frames: ${join(dir, name)}`);
};

const m = new LiveMatch(seed);
const ai = aimingPlayer();
for (let i = 0; i < 30 && !m.over; i++) {
  const mv = ai.decide(m.view());
  console.log(`live-frames: throw ${i + 1} player ${m.current} angle ${mv.angleDeg} velocity ${mv.velocity}`);
  const pb = m.throwShot(mv.angleDeg, mv.velocity);
  if (!pb.hit) continue;
  const bans = pb.frames.map((f, k) => (f.name.startsWith('ban-') ? k : -1)).filter((k) => k >= 0);
  const disp = copyBuffer(pb.start, new DenseAttrBuffer(640, 350));
  const mid = bans[Math.floor(bans.length / 2)]!;
  let at = 0;
  pb.frames.forEach((f, k) => {
    applyJournal(disp, pb.journal, at, f.upto);
    at = f.upto;
    if (k === mid) png(`mid-flight-${seed}.png`, disp);
    if (k === mid + 1) png(`mid-flight-next-${seed}.png`, disp);
    if (k === pb.frames.length - 1) png(`after-hit-${seed}.png`, disp);
  });
  console.log(`live-frames: hit by player ${pb.winner}, ${bans.length} banana frames, ${pb.frames.length} frames total`);
  break;
}
