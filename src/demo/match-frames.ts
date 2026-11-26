/**
 * `npm run match-frames -- <move-file> [--ban-every k] [--out dir]`
 *
 * Plays a scripted match through the mutable shot layer (src/sim/play-shot.ts)
 * and writes the attribute frames the oracle writes, under the shared names of
 * tools/oracle/FRAMES.md:
 *
 *   <out>/scene-<match>-<frame>.attr    640x350 bytes, one attribute per pixel, row-major
 *   <out>/scene-<match>-events.json     array: frame, round, throw, player, wind, gorillas,
 *                                       and step/banana/idx where the frame has them
 *
 * Move file (one format for both sides): `match <name>`, `round seed <int>` (a new
 * round starts at each such line; seeds are used in order), `throw <angle> <int velocity>`
 * (one global queue in play order), `#` comments. J (who throws first) carries across
 * rounds as in PlayGame, and the RNG state carries too (RANDOMIZE keeps its low byte).
 *
 * Default out dir is ./evidence (gitignored), like `npm run snapshot`.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createGame } from '../sim/game.ts';
import { INITIAL_STATE } from '../sim/rng.ts';
import { doShot, type FrameHook, type GorillaBox } from '../sim/play-shot.ts';
import { centerCol, hudTexts, stampText } from '../render/hud.ts';
import { rasterizeScene } from '../render/scene.ts';
import type { DenseAttrBuffer } from '../sim/collision.ts';

export interface MoveFile {
  match: string | undefined;
  seeds: number[];
  throws: { angle: number; velocity: number }[];
}

export function parseMoveFile(text: string): MoveFile {
  const out: MoveFile = { match: undefined, seeds: [], throws: [] };
  text.split(/\r?\n/).forEach((raw, n) => {
    const line = raw.replace(/#.*/, '').trim();
    if (line === '') return;
    const bad = (why: string): never => {
      throw new Error(`move file line ${n + 1}: ${why}: '${raw.trim()}'`);
    };
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^match\s+(\S+)$/i))) out.match = m[1];
    else if ((m = line.match(/^round(?:\s+seed)?\s+(-?\d+)$/i))) out.seeds.push(Number(m[1]));
    else if ((m = line.match(/^throw\s+(-?\d+(?:\.\d+)?)\s+(\S+)$/i))) {
      const angle = Number(m[1]);
      const velocity = Number(m[2]);
      if (!Number.isInteger(velocity)) bad('velocity must be an integer (the original Velocity is an INTEGER)');
      if (!(angle >= 0 && angle <= 360)) bad('angle must be 0..360');
      out.throws.push({ angle, velocity });
    } else bad('unrecognised line');
  });
  return out;
}

export interface FrameEvent {
  frame: string;
  round: number;
  throw?: number;
  player?: 1 | 2;
  wind: number;
  gorillas: [[number, number], [number, number]];
  step?: number;
  banana?: { x: number; y: number; rot: number };
  idx?: number;
}

export type FrameSink = (name: string, attrs: Uint8Array, event: FrameEvent) => void;

function snapshot(buf: DenseAttrBuffer): Uint8Array {
  const a = new Uint8Array(buf.width * buf.height);
  for (let y = 0; y < buf.height; y++) for (let x = 0; x < buf.width; x++) a[y * buf.width + x] = buf.attrAt(x, y);
  return a;
}

export interface RunOptions {
  /** capture every k-th banana step (plus the first and last drawn step) */
  banEvery?: number;
}

/** Play the match and hand every frame to `sink`. Returns the final scores. */
export function runMatch(mf: MoveFile, sink: FrameSink, opts: RunOptions = {}): { 1: number; 2: number } {
  const k = opts.banEvery ?? 1;
  const scores = { 1: 0, 2: 0 };
  let rngState = INITIAL_STATE;
  let j = 1; // J, declared outside the round loop in PlayGame
  let throwIdx = 0;

  for (let round = 1; round <= mf.seeds.length; round++) {
    const game = createGame({ seed: mf.seeds[round - 1]! }, rngState);
    rngState = game.rngState;
    const names = { player1Name: 'Player 1', player2Name: 'Player 2', current: 1 as const };
    const buf = rasterizeScene(game.cityscape, hudTexts({ ...game, scores: { ...scores } }, names));
    const c = game.cityscape;
    const gorillas: [GorillaBox, GorillaBox] = [
      { x: c.leftGorilla.x - 14, y: c.leftGorilla.y - 30 },
      { x: c.rightGorilla.x - 14, y: c.rightGorilla.y - 30 },
    ];
    const base = { round, wind: game.wind, gorillas: [[gorillas[0].x, gorillas[0].y], [gorillas[1].x, gorillas[1].y]] as FrameEvent['gorillas'] };
    sink(`r${round}-open`, snapshot(buf), { frame: `r${round}-open`, ...base });

    let hitRound = false;
    let t = 0;
    while (!hitRound) {
      const mv = mf.throws[throwIdx];
      if (!mv) return scores; // throws exhausted mid-round
      throwIdx++;
      t++;
      j = 1 - j;
      const player = (j + 1) as 1 | 2;
      const score = `${scores[1]}>Score<${scores[2]}`;
      stampText(buf, 23, centerCol(score), score); // PlayGame re-prints the score line every throw

      let pending: { name: string; attrs: Uint8Array; ev: FrameEvent } | undefined;
      let firstBan = true;
      const event = (kind: string, data?: Record<string, unknown>): FrameEvent => {
        const ev: FrameEvent = { frame: `r${round}-t${t}-${kind}`, ...base, throw: t, player, ...data };
        const m = kind.match(/^(?:exp-[ec]|gx\d-)(\d+)$/);
        if (m) ev.idx = Number(m[1]);
        return ev;
      };
      const hook: FrameHook = (kind, data) => {
        if (kind.startsWith('ban-')) {
          const ev = event(kind, data);
          if (firstBan || (data as { step: number }).step % k === 0) {
            firstBan = false;
            pending = undefined;
            sink(ev.frame, snapshot(buf), ev);
          } else pending = { name: ev.frame, attrs: snapshot(buf), ev };
          return;
        }
        if (kind === 'flightend' && pending) {
          sink(pending.name, pending.attrs, pending.ev); // the last drawn step is always captured
          pending = undefined;
        }
        const ev = event(kind, data);
        sink(ev.frame, snapshot(buf), ev);
      };      const out = doShot(buf, { player, angle: mv.angle, velocity: mv.velocity, wind: game.wind, gorillas }, hook);
      if (out.hit) {
        scores[out.winner as 1 | 2]++;
        hitRound = true;
        sink(`r${round}-final`, snapshot(buf), { frame: `r${round}-final`, ...base });
      }
    }
  }
  return scores;
}

function main(): void {
  const args = process.argv.slice(2);
  const fail = (msg: string): never => {
    console.error(`match-frames: ${msg}`);
    process.exit(2);
  };
  const flag = (name: string): string | undefined => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const file = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1]!.startsWith('--')));
  if (!file) fail('usage: match-frames <move-file> [--ban-every k] [--out dir]');
  const banEvery = flag('--ban-every') === undefined ? 1 : Number(flag('--ban-every'));
  if (!Number.isInteger(banEvery) || banEvery < 1) fail('--ban-every must be a positive integer');
  const mf = parseMoveFile(readFileSync(file!, 'utf8'));
  const match = mf.match ?? basename(file!).replace(/\.[^.]*$/, '');
  const dir = flag('--out') ?? join(process.cwd(), 'evidence');
  mkdirSync(dir, { recursive: true });
  const events: FrameEvent[] = [];
  const scores = runMatch(
    mf,
    (name, attrs, ev) => {
      writeFileSync(join(dir, `scene-${match}-${name}.attr`), attrs);
      events.push(ev);
    },
    { banEvery },
  );
  writeFileSync(join(dir, `scene-${match}-events.json`), JSON.stringify(events, null, 1));
  console.log(`match-frames: ${match}: ${events.length} frames, ${mf.seeds.length} round(s), score ${scores[1]}>Score<${scores[2]} -> ${dir}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
