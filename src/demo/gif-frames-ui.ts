/**
 * `npx tsx src/demo/gif-frames-ui.ts <move-file> [out dir]`: PNG frames and an ffmpeg concat list for the README
 * gameplay GIF, played as a real game through the page's own Flow (headless): the name, points and gravity
 * prompts typed key by key, then each throw's Angle and Velocity typed key by key, the flight, explosion and dance.
 * Every picture is Flow.frame(), the same one the page draws. Typing speed is an assumption (the original waits for a
 * human): TYPE_MS per key and PAUSE_MS after Enter. The play frames keep the original's pacing (Flow.advance).
 * Frames that do not change are merged. The encoder is an external ffmpeg: see tools/make-readme-gif.mjs --ui.
 * Default out dir is ./evidence/gif.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Flow } from '../ui/flow.ts';
import { buildDefaultPalette, buildGamePalette } from '../ui/palettes.ts';
import { attrBufferToRGBA } from '../render/scene.ts';
import { encodePng } from '../tools/png.ts';
import { parseMoveFile } from './match-frames.ts';

const TYPE_MS = 170;
const PAUSE_MS = 450;
const TICK_MS = 10;
const HOLD_MS = 1000;

const file = process.argv[2];
if (file === undefined) throw new Error('usage: gif-frames-ui <move-file> [out dir]');
const dir = process.argv[3] ?? join(process.cwd(), 'evidence', 'gif');
mkdirSync(dir, { recursive: true });

const mf = parseMoveFile(readFileSync(file, 'utf8'));
const flow = new Flow({ target: 'qbasic', roundSeed: (r) => mf.seeds[r - 1]! });
const game = buildGamePalette();
const text = buildDefaultPalette();

const list: string[] = [];
let n = 0;
let prev: Uint8ClampedArray | undefined;
let prevSize = [0, 0];
let shownMs = 0; // centisecond-exact: rounded end times, so the total stays exact
let clockMs = 0;
let pending: { rgba: Uint8ClampedArray; w: number; h: number; from: number } | undefined;

const flush = (until: number): void => {
  if (!pending) return;
  const secs = (Math.round(until / 10) * 10 - shownMs) / 1000;
  if (secs <= 0.001) return;
  shownMs += Math.round(secs * 1000);
  const name = `f${String(n++).padStart(4, '0')}.png`;
  writeFileSync(join(dir, name), encodePng(pending.rgba, pending.w, pending.h));
  list.push(`file '${name}'`, `duration ${secs.toFixed(3)}`);
};
const sample = (): void => {
  const fr = flow.frame();
  const rgba = attrBufferToRGBA(fr.buf, fr.screen === 'text' ? text : game);
  if (prev && prevSize[0] === fr.buf.width && Buffer.compare(Buffer.from(prev), Buffer.from(rgba)) === 0) return;
  flush(clockMs);
  pending = { rgba, w: fr.buf.width, h: fr.buf.height, from: clockMs };
  prev = rgba;
  prevSize = [fr.buf.width, fr.buf.height];
};
let lastPhase = '';
const wait = (ms: number): void => {
  for (let t = 0; t < ms; t += TICK_MS) {
    flow.advance(TICK_MS);
    clockMs += TICK_MS;
    if (flow.phase !== lastPhase) {
      lastPhase = flow.phase;
      console.log(`  ${(clockMs / 1000).toFixed(2)} s phase ${lastPhase}`);
    }
    sample();
  }
};
const press = (k: string, ms: number): void => {
  flow.key(k);
  sample();
  wait(ms);
};
const typeLine = (s: string): void => {
  for (const ch of s) press(ch, TYPE_MS);
  press('Enter', PAUSE_MS);
};

const phase = (): string => flow.phase; // not narrowed by the checks below
flow.key('x'); // skip the title screen (SparklePause) so the GIF starts at the first prompt
sample();
wait(PAUSE_MS);
typeLine(mf.name1);
typeLine(mf.name2);
typeLine(String(mf.rounds ?? mf.seeds.length));
typeLine(mf.gravity === undefined ? '' : String(mf.gravity));
wait(PAUSE_MS);
press('p', 0); // GorillaIntro: Play Game
for (const t of mf.throws) {
  for (let i = 0; i < 2000 && phase() !== 'aim'; i++) wait(TICK_MS); // sun/final screens between throws
  if (phase() !== 'aim') break;
  wait(PAUSE_MS);
  typeLine(String(t.angle));
  typeLine(String(t.velocity));
  for (let i = 0; i < 100000 && (phase() === 'fly' || phase() === 'sleep'); i++) wait(TICK_MS);
}
wait(HOLD_MS);
flush(clockMs);
// shortcut: the concat demuxer gives the last frame the previous frame's duration, so the final hold is that long
writeFileSync(join(dir, 'frames.txt'), list.join('\n') + '\n');
console.log(`gif-frames-ui: ${n} frames, ${(clockMs / 1000).toFixed(2)} s, phase ${flow.phase} -> ${dir}`);
