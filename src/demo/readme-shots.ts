/**
 * `npm run readme-shots -- [out dir]`: the README screenshots, headless, under the default qbasic target.
 * Drives the page's own Flow with typed keys (names Alice and Bob typed through the real prompts) and
 * writes PNGs of the GorillaIntro STARRING screen, the opening scene, a banana in flight and the
 * explosion. Needs no oracle files. shortcut: the shot that hits is searched with the AI over a twin
 * LiveMatch, so the frames depend on seed 2024 and the AI; upgrade if those change.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Flow } from '../ui/flow.ts';
import { buildDefaultPalette, buildGamePalette } from '../ui/palettes.ts';
import { attrBufferToRGBA } from '../render/scene.ts';
import { LiveMatch } from '../render/live-match.ts';
import { aimingPlayer } from '../sim/player.ts';
import { encodePng } from '../tools/png.ts';

const dir = process.argv[2] ?? join(process.cwd(), 'docs', 'images');
mkdirSync(dir, { recursive: true });

const f = new Flow({ seed: () => 2024, target: 'qbasic' });
const shot = (name: string): void => {
  const fr = f.frame();
  const pal = fr.screen === 'text' ? buildDefaultPalette() : buildGamePalette();
  writeFileSync(join(dir, `${name}.png`), encodePng(attrBufferToRGBA(fr.buf, pal), fr.buf.width, fr.buf.height));
  console.log(`readme-shots: ${name}.png (${fr.buf.width}x${fr.buf.height}, phase ${f.phase})`);
};
const type = (s: string): void => {
  for (const ch of s) f.key(ch === '\n' ? 'Enter' : ch);
};

f.advance(60 * 2);
shot('01-intro');
f.key('x');
type('Alice\nBob\n1\n\n');
f.key('v');
// GorillaIntro: STARRING line with both names and the gorillas
f.advance(300);
shot('02-starring');
for (let i = 0; i < 400 && f.phase === 'view'; i++) f.advance(100);
for (let i = 0; i < 400 && f.phase !== 'aim'; i++) f.advance(100);
shot('03-opening-scene');

// find a move that hits, using a twin of the same match
const twin = new LiveMatch(2024, { rounds: 1, names: ['Alice', 'Bob'] });
const mv = aimingPlayer().decide(twin.view());
const v = Math.round(mv.velocity);
type(`${mv.angleDeg}\n${v}\n`);
const ring: { fr: ReturnType<Flow['frame']>; copy: Uint8ClampedArray }[] = [];
for (let i = 0; i < 3000 && f.phase !== 'sleep'; i++) {
  f.advance(20);
  if (f.phase !== 'fly') continue;
  const fr = f.frame();
  const copy = attrBufferToRGBA(fr.buf, buildGamePalette());
  const last = ring[ring.length - 1];
  if (last && last.copy.every((b, k) => b === copy[k])) continue;
  ring.push({ fr, copy });
  if (ring.length > 40) ring.shift();
}
// the changed frames of the last part of the flight: a banana mid-air, and the banana at the target
const save = (name: string, r: (typeof ring)[number] | undefined): void => {
  if (!r) throw new Error(`readme-shots: no frame for ${name}`);
  writeFileSync(join(dir, `${name}.png`), encodePng(r.copy, r.fr.buf.width, r.fr.buf.height));
  console.log(`readme-shots: ${name}.png`);
};
save('04-banana-flight', ring[ring.length - 20]);
save('05-banana-at-target', ring[ring.length - 9]);
shot('06-hit-and-dance');