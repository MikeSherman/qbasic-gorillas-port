/**
 * Batch (match) compare: pair `oracle-<match>-<frame>.attr` with `scene-<match>-<frame>.attr`
 * by frame name, diff each pair, and diff the two events JSON files.
 * Frame names follow evidence/compare/midgame-plan-review.md section 3:
 *   r<R>-open | r<R>-t<T>-<kind>[-<idx>] | r<R>-final
 * I/O lives in runMatch; everything else is pure.
 */

import { Buffer } from 'node:buffer';
import { num16 } from '../demo/match-frames.ts';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildGorillaPalette } from '../render/ega-palette.ts';
import { defaultRegions, diffBuffers, renderDiffRgba, type Region } from './pixel-diff.ts';
import { encodePng } from './png.ts';
import { DEFAULT_TARGET, targetSuffix, type RenderTarget } from '../sim/target.ts';

export const W = 640;
export const H = 350;

/** Hook order inside one throw (section 3). `ban-erase` is optional and sits after the banana frames. */
const KIND_ORDER = [
  'pose', 'armsdown', 'ban', 'ban-erase', 'flightend', 'sun-shock', 'exp-e', 'exp-c', 'crater',
  'gx1', 'gx2', 'gx3', 'gx-end', 'dance', 'sun-reset',
];

export interface FrameKey {
  round: number;
  throw: number;
  rank: number;
  index: number;
  sub: number;
}

/** Parse a frame name; unknown shapes sort last (round Infinity) and keep name order. */
export function parseFrame(name: string): FrameKey {
  const unknown: FrameKey = { round: Infinity, throw: 0, rank: 0, index: 0, sub: 0 };
  let m = /^r(\d+)-(open|final)$/.exec(name);
  if (m) {
    const open = m[2] === 'open';
    return { round: +m[1]!, throw: open ? -1 : Infinity, rank: 0, index: 0, sub: 0 };
  }
  m = /^r(\d+)-t(\d+)-(.+)$/.exec(name);
  if (!m) return unknown;
  const round = +m[1]!;
  const thr = +m[2]!;
  const rest = m[3]!;
  const num = (s: string) => (s === '' ? 0 : +s);
  let mm: RegExpExecArray | null;
  if ((mm = /^ban-erase-(\d+)$/.exec(rest))) return { round, throw: thr, rank: KIND_ORDER.indexOf('ban-erase'), index: num(mm[1]!), sub: 0 };
  if ((mm = /^ban-(\d+)$/.exec(rest))) return { round, throw: thr, rank: KIND_ORDER.indexOf('ban'), index: num(mm[1]!), sub: 0 };
  // explosion circles back down 14..0 (c counts down), so a larger NN comes first.
  if ((mm = /^exp-c(\d+)$/.exec(rest))) return { round, throw: thr, rank: KIND_ORDER.indexOf('exp-c'), index: -num(mm[1]!), sub: 0 };
  if ((mm = /^exp-e(\d+)$/.exec(rest))) return { round, throw: thr, rank: KIND_ORDER.indexOf('exp-e'), index: num(mm[1]!), sub: 0 };
  // gx3 loops 48 to 1, so a larger NN comes first there.
  if ((mm = /^(gx[123])-(\d+)$/.exec(rest))) return { round, throw: thr, rank: KIND_ORDER.indexOf(mm[1]!), index: mm[1] === 'gx3' ? -num(mm[2]!) : num(mm[2]!), sub: 0 };
  if ((mm = /^dance-(\d+)([LR])$/.exec(rest))) return { round, throw: thr, rank: KIND_ORDER.indexOf('dance'), index: num(mm[1]!), sub: mm[2] === 'L' ? 0 : 1 };
  const rank = KIND_ORDER.indexOf(rest);
  if (rank >= 0) return { round, throw: thr, rank, index: 0, sub: 0 };
  return unknown;
}

export function compareFrameNames(a: string, b: string): number {
  const x = parseFrame(a);
  const y = parseFrame(b);
  const d = (p: number, q: number) => (p === q ? 0 : p < q ? -1 : 1);
  return d(x.round, y.round) || d(x.throw, y.throw) || d(x.rank, y.rank) || d(x.index, y.index) || d(x.sub, y.sub) || (a < b ? -1 : a > b ? 1 : 0);
}

export interface Pair {
  frame: string;
  oracle: boolean;
  port: boolean;
}

/** Union of both sides, sorted in frame order. */
export function pairFrames(oracleFrames: readonly string[], portFrames: readonly string[]): Pair[] {
  const o = new Set(oracleFrames);
  const p = new Set(portFrames);
  return [...new Set([...o, ...p])]
    .sort(compareFrameNames)
    .map((frame) => ({ frame, oracle: o.has(frame), port: p.has(frame) }));
}

/** Frame names for files `<prefix>-<match>-<frame>.attr` (frames must start with `r<digits>-`). */
export function listFrames(dir: string, prefix: string, match: string): string[] {
  if (!existsSync(dir)) return [];
  const head = `${prefix}-${match}-`;
  return readdirSync(dir)
    .filter((f) => f.startsWith(head) && f.endsWith('.attr'))
    .map((f) => f.slice(head.length, -'.attr'.length))
    .filter((f) => /^r\d+-/.test(f));
}

export interface FrameResult {
  frame: string;
  status: 'ok' | 'diff' | 'missing-oracle' | 'missing-port' | 'bad-size' | 'blank';
  attrDiff: number;
  regions: Record<string, number>;
}

export interface EventMismatch {
  frame: string;
  field: string;
  oracle: unknown;
  port: unknown;
}

/** Normalise gorilla positions given as [x,y] or {x,y}. */
export function normGorillas(g: unknown): [number, number][] {
  if (!Array.isArray(g)) return [];
  const out: [number, number][] = [];
  for (const e of g) {
    if (Array.isArray(e) && typeof e[0] === 'number' && typeof e[1] === 'number') out.push([e[0], e[1]]);
    else if (e && typeof e === 'object' && typeof (e as { x?: unknown }).x === 'number' && typeof (e as { y?: unknown }).y === 'number') {
      out.push([(e as { x: number }).x, (e as { y: number }).y]);
    }
  }
  return out;
}

export function compareFrameBuffers(
  frame: string,
  oracle: Uint8Array | null,
  port: Uint8Array | null,
  regions: readonly Region[] = [],
): { result: FrameResult; diffPng: Uint8Array | null } {
  const empty = {};
  if (!oracle) return { result: { frame, status: 'missing-oracle', attrDiff: 0, regions: empty }, diffPng: null };
  if (!port) return { result: { frame, status: 'missing-port', attrDiff: 0, regions: empty }, diffPng: null };
  if (oracle.length !== W * H || port.length !== W * H) {
    return { result: { frame, status: 'bad-size', attrDiff: 0, regions: empty }, diffPng: null };
  }
  const pal = buildGorillaPalette();
  const res = diffBuffers(oracle, port, W, H, pal, pal, regions);
  const png = res.attrDiff > 0 ? encodePng(renderDiffRgba(oracle, port, W, H, pal, res.bbox), W, H) : null;
  // identical but one flat colour: a failed dump that failed the same way on both sides (R4-2). Real frames always hold buildings.
  const blank = res.attrDiff === 0 && oracle.every((v) => v === oracle[0]);
  return {
    result: { frame, status: res.attrDiff > 0 ? 'diff' : blank ? 'blank' : 'ok', attrDiff: res.attrDiff, regions: res.regions },
    diffPng: png,
  };
}

type Ev = Record<string, unknown>;

/** Accept `[...]`, `{events:[...]}` or `{frames:[...]}`; index by `frame`. */
export function indexEvents(json: unknown): Map<string, Ev> {
  let arr: unknown = json;
  if (arr && !Array.isArray(arr) && typeof arr === 'object') {
    const o = arr as Ev;
    arr = o['events'] ?? o['frames'];
  }
  const map = new Map<string, Ev>();
  if (Array.isArray(arr)) for (const e of arr) if (e && typeof e === 'object' && typeof (e as Ev)['frame'] === 'string') map.set((e as Ev)['frame'] as string, e as Ev);
  return map;
}

/** Frame names that occur more than once in an events file (indexEvents would keep only the last). */
export function duplicateFrames(json: unknown): string[] {
  let arr: unknown = json;
  if (arr && !Array.isArray(arr) && typeof arr === 'object') arr = (arr as Ev)['events'] ?? (arr as Ev)['frames'];
  const seen = new Set<string>();
  const dup = new Set<string>();
  if (Array.isArray(arr)) {
    for (const e of arr) {
      const f = e && typeof e === 'object' ? (e as Ev)['frame'] : undefined;
      if (typeof f !== 'string') continue;
      if (seen.has(f)) dup.add(f);
      seen.add(f);
    }
  }
  return [...dup];
}

/**
 * QBasic prints a DOUBLE's last decimal digit differently from QB64 (QB64 falls back to 15 digits when the 16th is a 9), so the
 * decimal x/y of a real-QBasic events file is not comparable; xHex/yHex are exact. Rewrite x and y from the hex with the port's rule,
 * as dos-frames-to-attr.mjs does when it writes new captures (older stored captures predate it).
 */
function withHexDecimals(v: unknown): unknown {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const o = v as Ev;
  const xh = o['xHex'];
  const yh = o['yHex'];
  if (typeof xh !== 'string' || typeof yh !== 'string' || !/^[0-9A-Fa-f]{16}$/.test(xh) || !/^[0-9A-Fa-f]{16}$/.test(yh)) return v;
  const d = (h: string): number => Buffer.from(h, 'hex').readDoubleLE(0);
  return { ...o, x: num16(d(xh)), y: num16(d(yh)) };
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Field by field, in frame order. Missing frame on one side is a mismatch with field `(frame)`. */
export function diffEvents(oracle: unknown, port: unknown): EventMismatch[] {
  const o = indexEvents(oracle);
  const p = indexEvents(port);
  const out: EventMismatch[] = [];
  for (const [side, json] of [['oracle', oracle], ['port', port]] as const) {
    for (const frame of duplicateFrames(json)) out.push({ frame, field: '(duplicate)', oracle: side === 'oracle' ? 'duplicate' : 'ok', port: side === 'port' ? 'duplicate' : 'ok' });
  }
  for (const frame of [...new Set([...o.keys(), ...p.keys()])].sort(compareFrameNames)) {
    const a = o.get(frame);
    const b = p.get(frame);
    if (!a || !b) {
      out.push({ frame, field: '(frame)', oracle: a ? 'present' : 'missing', port: b ? 'present' : 'missing' });
      continue;
    }
    for (const field of [...new Set([...Object.keys(a), ...Object.keys(b)])]) {
      if (field === 'file') continue; // real-QBasic events carry the DOS capture's internal file key (dos-frames-to-attr.mjs drops it too)
      if (!same(withHexDecimals(a[field]), withHexDecimals(b[field]))) out.push({ frame, field, oracle: a[field], port: b[field] });
    }
  }
  return out;
}

export interface MatchReport {
  match: string;
  frames: FrameResult[];
  firstDivergingFrame: string | null;
  failures: number;
  events: { checked: boolean; mismatches: EventMismatch[]; first: EventMismatch | null; note?: string };
}

function readAttr(path: string): Uint8Array | null {
  return existsSync(path) ? new Uint8Array(readFileSync(path)) : null;
}

function readJson(path: string): unknown {
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as unknown) : undefined;
}

/** Reads evidence/, writes evidence/compare/match-<match>.json and match-<match>-<frame>.png per nonzero frame. */
export interface MatchOptions {
  /** where the reference frames live (default evidence/oracle; evidence/dos/frames pairs the real-QBasic capture) */
  oracleDir?: string;
  /** which port target's frames to read: scene-<match>-* for qb64, scene-qbasic-<match>-* otherwise */
  target?: RenderTarget;
}

export function runMatch(evidenceDir: string, match: string, opts: MatchOptions = {}): MatchReport {
  const oracleDir = opts.oracleDir ?? join(evidenceDir, 'oracle');
  const scene = `scene${targetSuffix(opts.target ?? DEFAULT_TARGET)}`;
  const tsuf = targetSuffix(opts.target ?? DEFAULT_TARGET);
  const outDir = join(evidenceDir, 'compare');
  mkdirSync(outDir, { recursive: true });
  const oEvents = readJson(join(oracleDir, `oracle-${match}-events.json`));
  const pEvents = readJson(join(evidenceDir, `${scene}-${match}-events.json`));
  const oIdx = indexEvents(oEvents);
  const pIdx = indexEvents(pEvents);

  const frames: FrameResult[] = [];
  // every frame an events file names must have a frame file on both sides (R4-2); a missing one reports missing-oracle/missing-port
  const oFiles = listFrames(oracleDir, 'oracle', match);
  const pFiles = listFrames(evidenceDir, scene, match);
  const names = [...new Set([...oFiles, ...pFiles, ...oIdx.keys(), ...pIdx.keys()])].sort(compareFrameNames);
  for (const frame of names) {
    const gor = normGorillas(oIdx.get(frame)?.['gorillas'] ?? pIdx.get(frame)?.['gorillas']);
    const { result, diffPng } = compareFrameBuffers(
      frame,
      readAttr(join(oracleDir, `oracle-${match}-${frame}.attr`)),
      readAttr(join(evidenceDir, `${scene}-${match}-${frame}.attr`)),
      defaultRegions(gor, H),
    );
    if (diffPng) writeFileSync(join(outDir, `match${tsuf}-${match}-${frame}.png`), diffPng);
    frames.push(result);
  }

  const events: MatchReport['events'] =
    oEvents === undefined || pEvents === undefined
      ? { checked: false, mismatches: [], first: null, note: `events file missing on ${oEvents === undefined ? 'oracle' : ''}${oEvents === undefined && pEvents === undefined ? ' and ' : ''}${pEvents === undefined ? 'port' : ''} side` }
      : (() => {
          const mismatches = diffEvents(oEvents, pEvents);
          return { checked: true, mismatches, first: mismatches[0] ?? null };
        })();

  const bad = frames.filter((f) => f.status !== 'ok');
  const report: MatchReport = {
    match,
    frames,
    firstDivergingFrame: bad[0]?.frame ?? null,
    // zero frames is a failure: a capture that wrote nothing (or misnamed frames) must not read as "identical"
    failures: bad.length + (events.checked ? events.mismatches.length : 1) + (frames.length === 0 ? 1 : 0),
    events,
  };
  writeFileSync(join(outDir, `match${tsuf}-${match}.json`), JSON.stringify(report, null, 2));
  return report;
}

export function formatTable(report: MatchReport): string {
  const lines = [`${'frame'.padEnd(26)} ${'status'.padEnd(15)} ${'diff px'.padStart(8)}  regions`];
  for (const f of report.frames) {
    const reg = Object.entries(f.regions).filter(([, n]) => n > 0).map(([k, n]) => `${k}=${n}`).join(' ');
    lines.push(`${f.frame.padEnd(26)} ${f.status.padEnd(15)} ${String(f.attrDiff).padStart(8)}  ${reg}`);
  }
  lines.push(report.firstDivergingFrame ? `first diverging frame: ${report.firstDivergingFrame}` : report.frames.length === 0 ? 'no frames found on either side' : 'all frames identical');
  const e = report.events;
  if (!e.checked) lines.push(`events: not compared (${e.note})`);
  else if (e.first) lines.push(`events: ${e.mismatches.length} mismatches, first: ${e.first.frame} ${e.first.field} oracle=${JSON.stringify(e.first.oracle)} port=${JSON.stringify(e.first.port)}`);
  else lines.push('events: identical');
  return lines.join('\n');
}
