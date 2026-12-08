/**
 * Which scripted matches the browser oracle mode (e2e/oracle.pw.ts) can run, and why the others cannot.
 *
 * A match runs under a target when every round seed is a value that target's TIMER produces (some instant
 * of the day gives timerSeed === seed, so the fake clock can be set to it), no velocity is above 360 (the
 * page's prompt cannot take it), and the local oracle frames exist. Multi-round matches are fine: the test
 * sets the clock to each round's instant before that round starts.
 *
 * Needs TZ=UTC (timerSeed reads local hours; the browser context runs with timezoneId UTC).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { timerSeed } from '../src/sim/game.ts';
import { parseMoveFile, type MoveFile } from '../src/demo/match-frames.ts';
import type { RenderTarget } from '../src/sim/target.ts';

export const DAY0 = Date.UTC(2026, 0, 1);
export const MATCH_DIR = 'tools/oracle/matches';
/** where each target's oracle frames live under the evidence folder */
export const ORACLE_SUBDIR: Record<RenderTarget, string> = { qb64: 'oracle', qbasic: 'dos/frames' };

/** first instant of 2026-01-01 (UTC) whose timerSeed under `target` is exactly `seed`, or undefined */
export function instantFor(seed: number, target: RenderTarget): number | undefined {
  if (!(seed >= 0 && seed < 86400)) return undefined;
  const c = Math.round(seed * 1000);
  for (let ms = Math.max(0, c - 3000); ms < Math.min(86_400_000, c + 3000); ms++) if (timerSeed(new Date(DAY0 + ms), target) === seed) return DAY0 + ms;
  return undefined;
}

export interface CaseVerdict {
  match: string;
  target: RenderTarget;
  rounds: number;
  /** clock instant per round, when every seed is reachable */
  instants: number[] | undefined;
  /** why it cannot run; empty = it runs */
  reasons: string[];
}

export function readMove(match: string): MoveFile {
  return parseMoveFile(readFileSync(join(MATCH_DIR, `${match}.txt`), 'utf8'));
}

/** the 20 scripted matches a_ .. t_ */
export function scriptedMatches(): string[] {
  return readdirSync(MATCH_DIR)
    .filter((f) => /^[a-t]_.*\.txt$/.test(f))
    .map((f) => f.replace(/\.txt$/, ''))
    .sort();
}

/** verdict for one match and target; the frames check only when an evidence folder is given */
export function verdict(match: string, target: RenderTarget, evidence?: string): CaseVerdict {
  const mf = readMove(match);
  const reasons: string[] = [];
  const instants = mf.seeds.map((s) => instantFor(s, target));
  const unreachable = mf.seeds.filter((_, i) => instants[i] === undefined);
  if (unreachable.length > 0) reasons.push(`round seed ${unreachable.join(', ')} is not a value ${target}'s TIMER produces`);
  const fast = mf.throws.filter((t) => t.velocity > 360).map((t) => t.velocity);
  if (fast.length > 0) reasons.push(`velocity ${fast.join(', ')} is above 360 (the page's prompt refuses it)`);
  if (evidence !== undefined && !existsSync(join(evidence, ORACLE_SUBDIR[target], `oracle-${match}-events.json`))) reasons.push(`no local oracle frames in ${ORACLE_SUBDIR[target]}`);
  return { match, target, rounds: mf.seeds.length, instants: unreachable.length === 0 ? (instants as number[]) : undefined, reasons };
}
