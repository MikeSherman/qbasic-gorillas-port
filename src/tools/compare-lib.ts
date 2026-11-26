/**
 * Pure/small helpers for `npm run compare`: seed parsing and provenance.
 */

import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';

export const DEFAULT_SEED = 2024;

/**
 * Parse the seed argument. Undefined -> DEFAULT_SEED; anything that is not an
 * integer -> null (the caller exits 2). Seed 0 is a real seed, not "missing".
 */
export function parseSeed(arg: string | undefined): number | null {
  if (arg === undefined) return DEFAULT_SEED;
  if (arg.trim() === '') return null;
  const n = Number(arg);
  return Number.isInteger(n) ? n : null;
}

export interface Provenance {
  gitHead: string;
  dirty: boolean;
  /** unix seconds of the newest commit on HEAD that touched src/, or null if unknown */
  srcCommitTime: number | null;
  inputs: { path: string; mtime: string }[];
  warnings: string[];
}

function git(args: string[], cwd: string): string | null {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

/** Warnings for a stale scene attr or a dirty tree. Pure, so it is unit-testable. */
export function provenanceWarnings(p: {
  dirty: boolean;
  srcCommitTime: number | null;
  sceneMtimeMs: number | null;
}): string[] {
  const w: string[] = [];
  if (p.dirty) w.push('working tree is dirty: the port output may include uncommitted changes');
  if (p.srcCommitTime !== null && p.sceneMtimeMs !== null && p.sceneMtimeMs < p.srcCommitTime * 1000) {
    w.push('scene-<seed>.attr is older than the last commit that changed src/: re-run npm run snapshot');
  }
  return w;
}

/** Collect git HEAD, dirty flag and input mtimes. `scenePath` is the port attr file. */
export function gatherProvenance(cwd: string, inputPaths: string[], scenePath: string | null): Provenance {
  const gitHead = git(['rev-parse', 'HEAD'], cwd) ?? 'unknown';
  const status = git(['status', '--porcelain'], cwd);
  const dirty = status === null ? false : status.length > 0;
  const ct = git(['log', '-1', '--format=%ct', 'HEAD', '--', 'src'], cwd);
  const srcCommitTime = ct && /^\d+$/.test(ct) ? Number(ct) : null;
  const inputs = inputPaths.map((path) => ({ path, mtime: statSync(path).mtime.toISOString() }));
  const sceneMtimeMs = scenePath === null ? null : statSync(scenePath).mtimeMs; // null: port frame is rendered in-process
  return { gitHead, dirty, srcCommitTime, inputs, warnings: provenanceWarnings({ dirty, srcCommitTime, sceneMtimeMs }) };
}
