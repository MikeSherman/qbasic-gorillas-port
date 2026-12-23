/**
 * `npm run ui-screens -- [out dir]`: headless stand-in for a browser check of the original-style UI.
 * Drives the same Flow the page uses with scripted keys and writes one PNG per screen (text screens
 * 640x400 in the default text palette, game screens 640x350 in the SetScreen palette).
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Flow } from '../ui/flow.ts';
import { buildDefaultPalette, buildGamePalette } from '../ui/palettes.ts';
import { attrBufferToRGBA } from '../render/scene.ts';
import { LiveMatch } from '../render/live-match.ts';
import { aimingPlayer } from '../sim/player.ts';
import { encodePng } from '../tools/png.ts';

const dir = process.argv[2] ?? join(process.cwd(), 'evidence', 'compare', 'ui');
mkdirSync(dir, { recursive: true });

const f = new Flow({ seed: () => 2024 });
const shot = (name: string): void => {
  const fr = f.frame();
  const pal = fr.screen === 'text' ? buildDefaultPalette() : buildGamePalette();
  writeFileSync(join(dir, `${name}.png`), encodePng(attrBufferToRGBA(fr.buf, pal), fr.buf.width, fr.buf.height));
  console.log(`ui-screens: ${name}.png (${fr.buf.width}x${fr.buf.height}, phase ${f.phase})`);
};
const type = (s: string): void => {
  for (const ch of s) f.key(ch === '\n' ? 'Enter' : ch);
};

f.advance(60 * 2);
shot('01-intro-sparkle');
f.key('x');
type('Ann\nBob');
shot('02-getinputs-name');
type('\n1\n\n');
shot('03-gorillaintro-choice');
f.key('v');
f.advance(1200);
shot('04-view-intro-pose');
for (let i = 0; i < 2000 && f.phase === 'view'; i++) f.advance(20); // the view intro runs ~15.9 s
shot('05-aim-empty');
const twin = new LiveMatch(2024, { rounds: 1 });
const ai = aimingPlayer();
let shown = false;
while (!twin.over) {
  const mv = ai.decide(twin.view());
  const v = Math.round(mv.velocity);
  if (!shown) {
    type(`${mv.angleDeg}\n${v}`);
    shot('06-aim-typed');
    type('\n');
    for (let i = 0; i < 25; i++) f.advance(20);
    shot('07-banana-flight');
    shown = true;
  } else type(`${mv.angleDeg}\n${v}\n`);
  twin.throwShot(mv.angleDeg, v);
  while (f.phase !== 'aim' && f.phase !== 'gameover') {
    f.advance(20);
    if (f.phase === 'sleep') shot('08-round-end-dance-or-hit');
    if (f.phase === 'sleep') break;
  }
  if (f.phase === 'sleep') break;
}
for (let i = 0; f.phase !== 'gameover'; i++) {
  if (i > 20000) throw new Error(`ui-screens: stuck in phase ${f.phase} before GAME OVER`);
  f.advance(50);
}
f.advance(60 * 3);
shot('09-game-over');
f.key('x');
shot('10-play-again');

// --- second run: non-default names, rounds and gravity (setup prompts -> throw -> real GAME OVER data) ---
const g = new Flow({ seed: () => 2024 });
const shotOf = (name: string): void => {
  const fr = g.frame();
  const pal = fr.screen === 'text' ? buildDefaultPalette() : buildGamePalette();
  writeFileSync(join(dir, `${name}.png`), encodePng(attrBufferToRGBA(fr.buf, pal), fr.buf.width, fr.buf.height));
  console.log(`ui-screens: ${name}.png (${fr.buf.width}x${fr.buf.height}, phase ${g.phase})`);
};
const typeG = (s: string): void => {
  for (const ch of s) g.key(ch === '\n' ? 'Enter' : ch);
};
g.key('x');
typeG('Alexandria the Great\nZed\n2');
shotOf('11-setup-rounds-2');
typeG('\n5');
shotOf('12-setup-gravity-5');
typeG('\np');
g.advance(20);
typeG('45\n50\n');
for (let i = 0; i < 12; i++) g.advance(20);
shotOf('13-throw-gravity-5');
// finish: self-hits (velocity 0) until the two rounds are played
for (let i = 0; i < 4000 && g.phase !== 'gameover'; i++) {
  if (g.phase === 'aim') typeG('45\n0\n');
  g.advance(50);
}
g.advance(60 * 3);
shotOf('14-game-over-real-stats');
