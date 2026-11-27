/**
 * `npm run ui-frames -- <move-file> [--target qb64|qbasic] [--ban-every k] [--top] [--out dir]`
 *
 * Plays a scripted match (tools/oracle/matches/*.txt) through the page's own Flow with typed keys
 * (names, points, gravity, P, then each throw's angle and velocity) and writes the board frames the
 * player sees, under the names of tools/oracle/FRAMES.md:
 *
 *   <out>/scene[-qbasic]-<match>-<frame>.attr   640x350 attribute bytes, what `npm run compare-match` reads
 *   <out>/scene[-qbasic]-<match>-events.json    the events `match-frames` writes for the same match
 *
 * The pixels come from the UI (Flow.onFrame); the events JSON (banana doubles, gorilla boxes) come from
 * match-frames' runMatch, because the page does not carry them. The tool fails if the UI's frame names
 * differ from runMatch's, so a UI that drifts from the sim cannot pass unnoticed.
 *
 * Default out dir is ./evidence, the same place `match-frames` writes, so `npm run compare-match -- <match>
 * [--target qbasic]` pairs these frames with the QB64 or real-QBasic ones. Run `match-frames` again to
 * get the sim-only frames back. A match with a throw the page cannot take (velocity > 360: GetNum# rejects those keys) is refused. Round seeds are injected, so out-of-range seeds run.
 */

import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Flow } from '../ui/flow.ts';
import { DEFAULT_TARGET, parseTarget, targetSuffix, type RenderTarget } from '../sim/target.ts';
import { parseMoveFile, runMatch, type FrameEvent, type MoveFile } from './match-frames.ts';
import type { DenseAttrBuffer } from '../sim/collision.ts';

export interface UiFrame {
  name: string;
  attrs: Uint8Array;
}

function snapshot(buf: DenseAttrBuffer): Uint8Array {
  const a = new Uint8Array(buf.width * buf.height);
  for (let y = 0; y < buf.height; y++) for (let x = 0; x < buf.width; x++) a[y * buf.width + x] = buf.attrAt(x, y);
  return a;
}

/** Play the move file through the Flow with keys; returns every frame in the order the player saw it. */
export function runUiMatch(mf: MoveFile, target: RenderTarget, opts: { banEvery?: number; top?: boolean } = {}): UiFrame[] {
  // round seeds are injected (the page seeds from the clock), but GetNum# rejects a velocity above 360 as typed input
  const big = mf.throws.filter((t) => t.velocity > 360).map((t) => `velocity ${t.velocity} (GetNum# rejects > 360)`);
  if (big.length > 0) throw new Error(`the page cannot take this match's inputs: ${[...new Set(big)].slice(0, 3).join('; ')}`);
  const k = opts.banEvery ?? 1;
  const frames: UiFrame[] = [];
  const rounds = mf.rounds ?? mf.seeds.length;
  const flow: Flow = new Flow({
    target,
    roundSeed: (r) => mf.seeds[r - 1]!,
    onFrame: ({ round, throwNo, name }, buf) => {
      if (name.startsWith('top-') && (!opts.top || Number(name.slice(4)) % k !== 0)) return;
      if (name.startsWith('ban-') && Number(name.slice(4)) % k !== 0) return;
      const full = name === 'open' || name === 'final' ? `r${round}-${name}` : `r${round}-t${throwNo}-${name}`;
      const attrs = snapshot(buf);
      frames.push({ name: full, attrs });
      if (name === 'final' && flow.matchOver) frames.push({ name: `r${round}-gameover`, attrs });
    },
  });
  const type = (s: string): void => {
    for (const ch of s) flow.key(ch);
  };
  const phase = (): string => flow.phase; // not narrowed by the checks below
  flow.key('x'); // Intro: any key
  type(mf.name1);
  flow.key('Enter');
  type(mf.name2);
  flow.key('Enter');
  type(String(rounds));
  flow.key('Enter');
  if (mf.gravity !== undefined) type(String(mf.gravity));
  flow.key('Enter');
  flow.key('p'); // GorillaIntro: Play Game
  for (const t of mf.throws) {
    if (phase() !== 'aim') break; // the match ended before the throws ran out
    type(String(t.angle));
    flow.key('Enter');
    type(String(t.velocity));
    flow.key('Enter');
    for (let i = 0; i < 100000 && (phase() === 'fly' || phase() === 'sleep'); i++) flow.advance(20);
  }
  return frames;
}

function main(): void {
  const args = process.argv.slice(2);
  const fail = (msg: string): never => {
    console.error(`ui-frames: ${msg}`);
    process.exit(2);
  };
  const flag = (name: string): string | undefined => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const file = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1]!.startsWith('--')));
  if (!file) fail('usage: ui-frames <move-file> [--target qb64|qbasic] [--ban-every k] [--top] [--out dir]');
  const banEvery = flag('--ban-every') === undefined ? 1 : Number(flag('--ban-every'));
  if (!Number.isInteger(banEvery) || banEvery < 1) fail('--ban-every must be a positive integer');
  let target: RenderTarget = DEFAULT_TARGET;
  const targetArg = flag('--target');
  if (targetArg !== undefined) {
    try {
      target = parseTarget(targetArg);
    } catch (e) {
      fail((e as Error).message);
    }
  }
  const mf = parseMoveFile(readFileSync(file!, 'utf8'));
  const match = mf.match ?? basename(file!).replace(/\.[^.]*$/, '');
  const top = args.includes('--top');
  let ui: UiFrame[];
  try {
    ui = runUiMatch(mf, target, { banEvery, top });
  } catch (e) {
    return fail(`${match}: ${(e as Error).message}`);
  }
  // the events and the expected frame list come from the sim run of the same match
  const events: FrameEvent[] = [];
  runMatch(mf, (_n, _a, ev) => events.push(ev), { banEvery, target, top });
  const want = events.map((e) => e.frame);
  const got = ui.map((f) => f.name);
  if (want.join('\n') !== got.join('\n')) {
    const missing = want.filter((n) => !got.includes(n));
    const extra = got.filter((n) => !want.includes(n));
    fail(`${match}: the UI's frames differ from match-frames: missing ${missing.slice(0, 5).join(', ') || '-'}; extra ${extra.slice(0, 5).join(', ') || '-'}; ${want.length} vs ${got.length}`);
  }
  const dir = flag('--out') ?? join(process.cwd(), 'evidence');
  mkdirSync(dir, { recursive: true });
  const prefix = `scene${targetSuffix(target)}-${match}-`;
  for (const f of readdirSync(dir)) if (f.startsWith(prefix) && /^r\d+-/.test(f.slice(prefix.length)) && f.endsWith('.attr')) unlinkSync(join(dir, f));
  for (const f of ui) writeFileSync(join(dir, `${prefix}${f.name}.attr`), f.attrs);
  writeFileSync(join(dir, `${prefix}events.json`), JSON.stringify(events, null, 1));
  console.log(`ui-frames: ${match}: ${ui.length} frames (target ${target}) -> ${dir}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
