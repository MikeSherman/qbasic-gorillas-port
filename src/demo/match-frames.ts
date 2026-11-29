/**
 * `npm run match-frames -- <move-file> [--ban-every k] [--out dir] [--target qb64|qbasic] [--strict] [--top]`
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
 * `--target qbasic` writes scene-qbasic-<match>-<frame>.attr (qb64 names are unchanged).
 *
 * Default out dir is ./evidence (gitignored), like `npm run snapshot`.
 */

import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DEFAULT_CONFIG, finalScores, normalizeName, startRound, type GameConfig } from '../sim/game.ts';
import { INITIAL_STATE } from '../sim/rng.ts';
import { toIntegerVelocity } from '../sim/qb-math.ts';
import { doShot, type FrameHook, type GorillaBox } from '../sim/play-shot.ts';
import { centerCol, hudTexts, stampText } from '../render/hud.ts';
import { rasterizeScene } from '../render/scene.ts';
import { DEFAULT_TARGET, parseTarget, targetSuffix, type RenderTarget } from '../sim/target.ts';
import type { DenseAttrBuffer } from '../sim/collision.ts';

export interface MoveFile {
  match: string | undefined;
  seeds: number[];
  throws: { angle: number; velocity: number }[];
  /** `gravity <n>` line (GetInputs' gravity#, > 0); undefined = the default 9.8 */
  gravity: number | undefined;
  /** `name1 <text>` / `name2 <text>` (GetInputs names; LEFT$ 10, empty = default) */
  name1: string;
  name2: string;
  /** `rounds <n>` = NumGames; undefined = one round per `round seed` line */
  rounds: number | undefined;
  /** values the original cannot produce (velocity > 360, round seed < 0 or >= 86400): physics stress for the oracle harness, not real play */
  stress: string[];
}

export function parseMoveFile(text: string): MoveFile {
  const out: MoveFile = { match: undefined, seeds: [], throws: [], gravity: undefined, name1: '', name2: '', rounds: undefined, stress: [] };
  text.split(/\r?\n/).forEach((raw, n) => {
    const line = raw.replace(/#.*/, '').trim();
    if (line === '') return;
    const bad = (why: string): never => {
      throw new Error(`move file line ${n + 1}: ${why}: '${raw.trim()}'`);
    };
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^match\s+(\S+)$/i))) out.match = m[1];
    else if ((m = line.match(/^name([12])(?:\s+(.*))?$/i))) {
      if (m[1] === '1') out.name1 = m[2] ?? '';
      else out.name2 = m[2] ?? '';
    } else if ((m = line.match(/^rounds\s+(\d+)$/i))) {
      out.rounds = Number(m[1]);
      if (!(out.rounds >= 1)) bad('rounds must be >= 1');
    } else if ((m = line.match(/^gravity\s+(\d+(?:\.\d+)?)$/i))) {
      if (!(Number(m[1]) > 0)) bad('gravity must be > 0 (GetInputs asks again otherwise)');
      out.gravity = Number(m[1]);
    } else if ((m = line.match(/^round(?:\s+seed)?\s+(-?\d+(?:\.\d+)?)$/i))) {
      const s = Number(m[1]);
      out.seeds.push(s);
      if (s < 0 || s >= 86400) out.stress.push(`round seed ${s} (RANDOMIZE (TIMER) gives 0..86400)`);
    } else if ((m = line.match(/^throw\s+(-?\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)$/i))) {
      const angle = Number(m[1]);
      let velocity: number;
      try {
        velocity = toIntegerVelocity(Number(m[2])); // GetNum# is a DOUBLE, Velocity an INTEGER
      } catch (e) {
        return bad((e as Error).message);
      }
      if (Number(m[2]) > 360) out.stress.push(`velocity ${m[2]} (GetNum# rejects > 360)`);
      if (!(angle >= 0 && angle <= 360)) bad('angle must be 0..360');
      out.throws.push({ angle, velocity });
    } else bad('unrecognised line');
  });
  if (out.rounds !== undefined && out.rounds > out.seeds.length) throw new Error(`move file: rounds ${out.rounds} needs ${out.rounds} 'round seed' lines, has ${out.seeds.length}`);
  return out;
}

export interface FrameEvent {
  frame: string;
  round: number;
  throw?: number;
  player?: 0 | 1 | 2;
  wind: number;
  gorillas: [[number, number], [number, number]];
  step?: number;
  banana?: { x: number; y: number; rot: number; xHex: string; yHex: string };
  impact?: { x: number; y: number; xHex: string; yHex: string };
  idx?: number;
  /** `r<R>-gameover` only: the GAME OVER screen data (finalScores) */
  final?: { scores: [number, number]; names: [string, string] };
}

/**
 * The decimal x/y the oracle prints: QB64 qbs_str(double) formats "% .15E"
 * (16 significant digits) and falls back to 15 when the 16th digit is a 9.
 * The exact bits travel separately as xHex/yHex.
 */
export function num16(v: number): number {
  const s = v.toExponential(15);
  return Number(s.charAt(s.indexOf('e') - 1) === '9' ? v.toExponential(14) : s);
}
const num2 = (x: number, y: number): { x: number; y: number } => ({ x: num16(x), y: num16(y) });
function hex(v: number): string {
  const dv = new DataView(new ArrayBuffer(8));
  dv.setFloat64(0, v, true);
  return Array.from({ length: 8 }, (_, i) => dv.getUint8(i).toString(16).padStart(2, '0')).join('').toUpperCase();
}
const hex2 = (x: number, y: number): { xHex: string; yHex: string } => ({ xHex: hex(x), yHex: hex(y) });

export type FrameSink = (name: string, attrs: Uint8Array, event: FrameEvent) => void;

function snapshot(buf: DenseAttrBuffer): Uint8Array {
  const a = new Uint8Array(buf.width * buf.height);
  for (let y = 0; y < buf.height; y++) for (let x = 0; x < buf.width; x++) a[y * buf.width + x] = buf.attrAt(x, y);
  return a;
}

export interface RunOptions {
  /** capture banana steps whose number (CINT(t * 10)) is a multiple of k, like the oracle's BanEvery */
  banEvery?: number;
  /** also emit the top-<S> frames (banana above the screen); the oracle only has them when captured with the top option */
  top?: boolean;
  /** raster target (default qbasic) */
  target?: RenderTarget;
}

/** Play the match and hand every frame to `sink`. Returns the final scores. */
export function runMatch(mf: MoveFile, sink: FrameSink, opts: RunOptions = {}): { 1: number; 2: number } {
  const k = opts.banEvery ?? 1;
  const target = opts.target ?? DEFAULT_TARGET;
  const scores = { 1: 0, 2: 0 };
  let rngState = INITIAL_STATE;
  let lastThrower: 1 | 2 | undefined; // J carries across rounds: a round opens with the opponent of the last thrower
  let throwIdx = 0;
  const numGames = mf.rounds ?? mf.seeds.length;
  const config: GameConfig = {
    ...DEFAULT_CONFIG,
    seed: mf.seeds[0]!,
    rounds: numGames,
    player1Name: normalizeName(mf.name1, DEFAULT_CONFIG.player1Name),
    player2Name: normalizeName(mf.name2, DEFAULT_CONFIG.player2Name),
    roundSeed: (r) => mf.seeds[r - 1]!,
    target,
  };

  for (let round = 1; round <= numGames; round++) {
    const game = startRound(config, rngState, round, scores, lastThrower);
    rngState = game.rngState;
    const names = { player1Name: config.player1Name, player2Name: config.player2Name, current: 1 as const };
    const buf = rasterizeScene(game.cityscape, hudTexts({ ...game, scores: { ...scores } }, names), target);
    const c = game.cityscape;
    const gorillas: [GorillaBox, GorillaBox] = [
      { x: c.leftGorilla.x - 14, y: c.leftGorilla.y - 30 },
      { x: c.rightGorilla.x - 14, y: c.rightGorilla.y - 30 },
    ];
    const base = { wind: game.wind, gorillas: [[gorillas[0].x, gorillas[0].y], [gorillas[1].x, gorillas[1].y]] as FrameEvent['gorillas'] };
    sink(`r${round}-open`, snapshot(buf), { frame: `r${round}-open`, round, throw: 0, player: 0, ...base });

    let hitRound = false;
    let next = game.current;
    let t = 0;
    while (!hitRound) {
      const mv = mf.throws[throwIdx];
      if (!mv) return scores; // throws exhausted mid-round
      throwIdx++;
      t++;
      const player = next;
      next = (3 - player) as 1 | 2;
      lastThrower = player;
      const score = `${scores[1]}>Score<${scores[2]}`;
      stampText(buf, 23, centerCol(score), score, undefined, undefined, target); // PlayGame re-prints the score line every throw

      const event = (kind: string, data?: Record<string, unknown>): FrameEvent => {
        const ev: FrameEvent = { frame: `r${round}-t${t}-${kind}`, round, throw: t, player, ...data, wind: base.wind, gorillas: base.gorillas };
        const m = kind.match(/^(?:exp-[ec]|gx\d-|top-)(\d+)$/);
        if (m) ev.idx = Number(m[1]);
        return ev;
      };
      const hook: FrameHook = (kind, data) => {
        // `top-<S>` frames (banana above the screen) exist for the live display; the oracle captures omit them unless
        // made with the `top` option, so the frame list stays the one the committed hashes pin.
        if (kind.startsWith('top-') && (!opts.top || Number(kind.slice(4)) % k !== 0)) return;
        let d = data;
        if (kind.startsWith('ban-')) {
          const step = (data as { step: number }).step;
          if (step % k !== 0) return; // the oracle's `CINT(t# * 10) MOD BanEvery = 0`
          const b = (data as { banana: { x: number; y: number; rot: number } }).banana;
          d = { step, banana: { ...num2(b.x, b.y), rot: b.rot, ...hex2(b.x, b.y) } };
        } else if (kind === 'flightend') {
          const i = (data as { impact: { x: number; y: number } }).impact;
          d = { impact: { ...num2(i.x, i.y), ...hex2(i.x, i.y) } };
        }
        const ev = event(kind, d);
        sink(ev.frame, snapshot(buf), ev);
      };
      const out = doShot(buf, { player, angle: mv.angle, velocity: mv.velocity, wind: game.wind, gorillas, target, fastTop: !opts.top, ...(mf.gravity === undefined ? {} : { gravity: mf.gravity }) }, hook);
      if (out.hit) {
        scores[out.winner as 1 | 2]++;
        hitRound = true;
        sink(`r${round}-final`, snapshot(buf), { frame: `r${round}-final`, round, throw: t, player: 0, ...base });
        if (round === numGames) {
          // the loop at 1735 has ended; the oracle dumps the board before 1791 `SCREEN 0` with the GAME OVER data
          const f = finalScores(config, scores);
          sink(`r${round}-gameover`, snapshot(buf), { frame: `r${round}-gameover`, round, throw: t, player: 0, ...base, final: { scores: f.scores, names: f.names } });
        }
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
  if (mf.stress.length > 0) {
    // allowed (the oracle harness needs them) but labelled; `--strict` rejects them for "real" matches
    console.log(`match-frames: stress, outside the original's input range: ${[...new Set(mf.stress)].slice(0, 5).join('; ')}`);
    if (process.argv.includes('--strict')) fail('--strict: move file has stress values');
  }
  let target: RenderTarget = DEFAULT_TARGET;
  const targetArg = flag('--target');
  if (targetArg !== undefined) {
    try {
      target = parseTarget(targetArg);
    } catch (e) {
      fail((e as Error).message);
    }
  }
  const match = mf.match ?? basename(file!).replace(/\.[^.]*$/, '');
  const dir = flag('--out') ?? join(process.cwd(), 'evidence');
  mkdirSync(dir, { recursive: true });
  // A previous run with other options may have left frames this run does not emit; compare would pair them as stale.
  const prefix = `scene${targetSuffix(target)}-${match}-`;
  for (const f of readdirSync(dir)) if (f.startsWith(prefix) && /^r\d+-/.test(f.slice(prefix.length)) && f.endsWith('.attr')) unlinkSync(join(dir, f));
  const events: FrameEvent[] = [];
  const scores = runMatch(
    mf,
    (name, attrs, ev) => {
      writeFileSync(join(dir, `${prefix}${name}.attr`), attrs);
      events.push(ev);
    },
    { banEvery, target, top: process.argv.includes('--top') },
  );
  writeFileSync(join(dir, `${prefix}events.json`), JSON.stringify(events, null, 1));
  console.log(`match-frames: ${match}: ${events.length} frames, ${mf.seeds.length} round(s), score ${scores[1]}>Score<${scores[2]} -> ${dir}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
