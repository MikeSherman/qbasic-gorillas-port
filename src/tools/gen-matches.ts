/**
 * `npm run gen-matches -- --seed <campaign seed> --count N --out <dir> [--first i]`
 *
 * Writes N whole-game move files (format: tools/oracle/FRAMES.md), one per
 * `<out>/<name>.txt`, name = cg<seed>_<NNN>. Same campaign seed + index gives the same
 * file. Each game has 2..4 rounds with their own seeds (small, large, negative, 0) and
 * throws until the last round is hit (the oracle plays exactly one round per `round seed`
 * line, so every round must end for the match to complete).
 *
 * To make rounds end and to cover shot kinds, throws are chosen by trial: candidate
 * (angle, velocity) pairs are played with doShot on a copy of the live board (the same
 * path match-frames uses), then the first one with the wanted result is kept:
 *   hit (opponent), self-hit, sun shot, off-screen, building miss, or a plain random lob.
 * Every throw line carries a comment with what the port did, e.g. `# r1 t3 P2 sun`.
 *
 * Default (campaign 1): integer velocity >= 2, angle 0..180, integer round seeds, default names and gravity.
 * `--edge` (campaign 2) adds gravity, names, rounds and extreme values; `--frac` (campaign 3) adds fractional,
 * above-2^32 and TIMER-form round seeds and decimal velocities (written as typed, e.g. `throw 45 55.5`).
 * shortcut: the style mix is fixed weights, not coverage-driven; upgrade by reading the
 * per-style totals this prints.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { doShot, type GorillaBox } from '../sim/play-shot.ts';
import { centerCol, stampText } from '../render/hud.ts';
import { LiveMatch } from '../render/live-match.ts';
import { QB64_TARGET } from '../sim/target.ts';
import { cint, toIntegerVelocity } from '../sim/qb-math.ts';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Style = 'random' | 'hit' | 'self' | 'sun' | 'offscreen' | 'building';

export interface GeneratedMatch {
  name: string;
  text: string;
  rounds: number;
  throws: number;
  complete: boolean;
  /** what actually happened, by kind, over all throws */
  seen: Record<string, number>;
}

const MAX_THROWS = 150;
/** After this many throws in a round, only aimed hits are chosen so the round ends. */
const FORCE_HIT_AFTER = 6;

export function matchName(campaignSeed: number, index: number): string {
  return `cg${campaignSeed < 0 ? 'n' : ''}${Math.abs(campaignSeed)}_${String(index).padStart(3, '0')}`;
}

function pickSeed(rnd: () => number, round: number): number {
  const r = rnd();
  if (round === 1 && r < 0.1) return 0;
  if (r < 0.15) return 0;
  if (r < 0.4) return -(1 + Math.floor(rnd() * 32000));
  if (r < 0.6) return 1 + Math.floor(rnd() * 2147483646);
  if (r < 0.7) return -(1 + Math.floor(rnd() * 2147483646));
  return 1 + Math.floor(rnd() * 32000);
}

interface Trial {
  hit: boolean;
  victim: number;
  kinds: string[];
  impactX: number;
  impactY: number;
}

/** Edge coverage (campaign 2, `--edge`): only values the original's input routine accepts and the move-file parser takes. */
const EDGE_GRAVITY = [0.5, 1, 1.62, 3.7, 4.9, 6.25, 12.5, 15.5, 25, 50, 100];
const EDGE_NAMES = ['Al', 'Zed', 'X', 'Alexandria the Great', 'Bob 2', "Ms. O'Neil", '1234567890A', 'a b c d e f g'];
const EDGE_ROUNDS = [1, 1, 2, 3, 5, 6, 8];
const EDGE_ANGLES = [0, 90, 180, 270, 360, 0.25, 0.333, 0.75, 89.9, 90.5, 135, 179.5, 200, 225.5, 315];
const EDGE_VELOCITIES = [0, 1, 2, 201, 250, 300, 500, 1000];
const FRAC_VELOCITY_FRACTIONS = [0.5, 0.5, 0.25, 0.49, 0.51, 0.75, 0.9];

/** A seed as RANDOMIZE (TIMER) gives it: a 1/18.2 s tick of the day, stored as a SINGLE. */
function timerLike(fr: () => number): number {
  return Math.fround(cint(fr() * 86400 * 18.2) / 18.2);
}

/** Fractional round seeds: TIMER form, x.5, 1..6 decimals, above 2^32 with a fraction, sometimes negative. */
function fracSeed(fr: () => number): number {
  const k = fr();
  if (k < 0.4) return timerLike(fr);
  if (k < 0.55) return Math.floor(fr() * 86400) + 0.5;
  if (k < 0.8) return Number((fr() * 90000).toFixed(1 + Math.floor(fr() * 6)));
  if (k < 0.9) return 4294967296 + Math.floor(fr() * 4e9) + 0.5;
  return -Number((fr() * 90000).toFixed(2));
}

export interface GenOptions {
  /** campaign-2 coverage: gravity, names, rounds 1..8, extreme angles/velocities. Off = campaign-1 files, byte for byte. */
  edge?: boolean;
  /** campaign 3 (--frac): fractional, above-2^32 and TIMER-form round seeds, decimal velocities. Own random stream; off = campaign-1/2 files byte for byte. */
  frac?: boolean;
}

export function generateMatch(campaignSeed: number, index: number, opts: GenOptions = {}): GeneratedMatch {
  const rnd = mulberry32((campaignSeed * 7919 + index * 104729 + 12345) | 0);
  const edge = opts.edge === true;
  // separate stream so the campaign-1 stream (rnd) is untouched when edge is off
  const er = mulberry32((campaignSeed * 6007 + index * 15485863 + 99) | 0);
  const pick = <T>(a: readonly T[]): T => a[Math.floor(er() * a.length)]!;
  const frac = opts.frac === true;
  const fr = mulberry32((campaignSeed * 4813 + index * 32452843 + 7) | 0); // campaign-3 stream, untouched when frac is off
  const rounds = edge ? pick(EDGE_ROUNDS) : 2 + Math.floor(rnd() * 3);
  const seeds: number[] = [];
  for (let r = 1; r <= rounds; r++) seeds.push(pickSeed(edge ? er : rnd, r));
  if (frac) for (let r = 0; r < rounds; r++) if (fr() < 0.6) seeds[r] = fracSeed(fr);
  const gravity = edge && er() < 0.7 ? pick(EDGE_GRAVITY) : undefined;
  const names = edge && er() < 0.5 ? [pick(EDGE_NAMES), pick(EDGE_NAMES)] : undefined;
  const name = matchName(campaignSeed, index);
  // the campaign compares against QB64, so its games are generated on the qb64 target (the default is qbasic since #125)
  const lm = new LiveMatch(seeds[0]!, { rounds, roundSeed: (r) => seeds[r - 1]!, target: QB64_TARGET, ...(gravity === undefined ? {} : { gravity }) });
  const lines: string[] = [
    `match ${name}`,
    `# generated by src/tools/gen-matches.ts: campaign seed ${campaignSeed}, index ${index}, ${rounds} rounds${edge ? ', edge' : ''}`,
  ];
  if (gravity !== undefined) lines.push(`gravity ${gravity}`);
  if (names) lines.push(`name1 ${names[0]}`, `name2 ${names[1]}`);
  if (edge) lines.push(`rounds ${rounds}`);
  const seen: Record<string, number> = {};
  const bump = (k: string): void => void (seen[k] = (seen[k] ?? 0) + 1);

  /** campaign 3: sometimes type a decimal velocity; the original rounds it to the INTEGER (half to even). */
  const fracVelocity = (v: number): number => (frac && fr() < 0.4 ? v + FRAC_VELOCITY_FRACTIONS[Math.floor(fr() * FRAC_VELOCITY_FRACTIONS.length)]! : v);

  const randomMove = (): [number, number] => {
    if (edge && er() < 0.45) {
      const odd = er() < 0.5;
      const a = odd ? pick(EDGE_ANGLES) : 5 + Math.floor(er() * 80) + pick([0.25, 0.333, 0.5, 0.75]);
      const v = odd ? 20 + Math.floor(er() * 150) : pick(EDGE_VELOCITIES);
      return [a, v];
    }
    const angle = 5 + Math.floor(rnd() * 80) + (rnd() < 0.1 ? 0.5 : 0);
    const velocity = rnd() < 0.3 ? 2 + Math.floor(rnd() * 30) : 30 + Math.floor(rnd() * 170);
    return [angle, fracVelocity(velocity)];
  };

  /** Play (angle, velocity) on a copy-free trial: stamp the score line like throwShot, play, rewind. */
  const trial = (angle: number, velocity: number): Trial => {
    const buf = lm.buf;
    const score = `${lm.scores[1]}>Score<${lm.scores[2]}`;
    stampText(buf, 23, centerCol(score), score, undefined, undefined, QB64_TARGET);
    buf.journal = [];
    const c = lm.view().cityscape;
    const gorillas: [GorillaBox, GorillaBox] = [
      { x: c.leftGorilla.x - 14, y: c.leftGorilla.y - 30 },
      { x: c.rightGorilla.x - 14, y: c.rightGorilla.y - 30 },
    ];
    const kinds: string[] = [];
    let ix = 0;
    let iy = 0;
    const out = doShot(buf, { player: lm.current, angle, velocity: toIntegerVelocity(velocity), wind: lm.wind, gorillas, target: QB64_TARGET, ...(gravity === undefined ? {} : { gravity }) }, (kind, data) => {
      kinds.push(kind);
      if (kind === 'flightend') {
        const p = (data as { impact: { x: number; y: number } }).impact;
        ix = p.x;
        iy = p.y;
      }
    });
    buf.rewind();
    return { hit: out.hit, victim: out.victim, kinds, impactX: ix, impactY: iy };
  };

  const wanted = (style: Style, t: Trial, me: number): boolean => {
    switch (style) {
      case 'hit': return t.hit && t.victim !== me;
      case 'self': return t.hit && t.victim === me;
      case 'sun': return t.kinds.includes('sun-shock');
      case 'offscreen': return !t.hit && (t.impactX < 0 || t.impactX > 639);
      case 'building': return !t.hit && t.kinds.some((k) => k.startsWith('exp-e')) && !t.kinds.includes('sun-shock');
      default: return true;
    }
  };

  const choose = (style: Style): [number, number] => {
    if (style === 'random') return randomMove();
    const me = lm.current;
    for (let i = 0; i < 600; i++) {
      let angle = style === 'self' && rnd() < 0.5 ? 60 + Math.floor(rnd() * 121) : 1 + Math.floor(rnd() * 89);
      if (edge && er() < 0.3) angle += pick([0.25, 0.333, 0.5, 0.75]);
      let velocity = style === 'self' && rnd() < 0.5 ? 2 + Math.floor(rnd() * 25) : 5 + Math.floor(rnd() * (style === 'offscreen' ? 196 : 120));
      if (edge && er() < 0.1) velocity = pick(EDGE_VELOCITIES);
      velocity = fracVelocity(velocity);
      if (wanted(style, trial(angle, velocity), me)) return [angle, velocity];
    }
    return randomMove();
  };

  let round = 0;
  let inRound = 0;
  let throws = 0;
  while (!lm.over && throws < MAX_THROWS) {
    if (lm.round !== round) {
      round = lm.round;
      inRound = 0;
      lines.push(`round seed ${seeds[round - 1]}`);
    }
    inRound++;
    const r = rnd();
    const style: Style =
      inRound > FORCE_HIT_AFTER ? 'hit'
      : r < 0.3 ? 'random'
      : r < 0.55 ? 'hit'
      : r < 0.65 ? 'self'
      : r < 0.78 ? 'sun'
      : r < 0.88 ? 'offscreen'
      : 'building';
    const [angle, velocity] = choose(style);
    const player = lm.current;
    const pb = lm.throwShot(angle, velocity);
    throws++;
    const kinds = pb.frames.map((f) => f.name);
    const result = pb.hit ? (pb.winner === player ? 'hit' : 'self-hit') : 'miss';
    const extras = [kinds.some((k) => k.startsWith('sun-shock')) ? 'sun' : '', kinds.some((k) => k.startsWith('exp-e')) ? 'building' : ''].filter(Boolean);
    bump(result);
    for (const e of extras) bump(e);
    lines.push(`throw ${angle} ${velocity}   # r${pb.round} t${pb.throwNo} P${player} ${style} -> ${[result, ...extras].join(' ')}`);
  }
  return { name, text: lines.join('\n') + '\n', rounds, throws, complete: lm.over, seen };
}

function main(): void {
  const args = process.argv.slice(2);
  const get = (n: string): string | undefined => {
    const i = args.indexOf(n);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const edge = args.includes('--edge');
  const frac = args.includes('--frac');
  const seed = Number(get('--seed'));
  const count = Number(get('--count'));
  const first = Number(get('--first') ?? 1);
  const out = get('--out');
  if (!Number.isInteger(seed) || !Number.isInteger(count) || count < 1 || !Number.isInteger(first) || !out) {
    console.error('usage: gen-matches --seed <int> --count <n> --out <dir> [--first <index>] [--edge] [--frac]');
    process.exit(2);
  }
  mkdirSync(out, { recursive: true });
  const totals: Record<string, number> = {};
  for (let i = first; i < first + count; i++) {
    const m = generateMatch(seed, i, { edge, frac });
    writeFileSync(join(out, `${m.name}.txt`), m.text);
    for (const [k, v] of Object.entries(m.seen)) totals[k] = (totals[k] ?? 0) + v;
    console.log(`${m.name}: ${m.rounds} rounds, ${m.throws} throws${m.complete ? '' : ' INCOMPLETE (throw cap reached)'}`);
  }
  console.log(`totals: ${Object.entries(totals).map(([k, v]) => `${k}=${v}`).join(' ')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
