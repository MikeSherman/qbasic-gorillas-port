// Score Stryker mutants on a set of games: which games make the mutant's frames differ from the clean port's.
// Usage: node tools/hunter/score.mjs --report <stryker mutation.json> --mutants <list.json> --games <dir> --out <result.json>
//        [--timeout-ms 120000] [--keep]
// <list.json> is a JSON array of mutants as survivors() in mutants.mjs returns them (each with its `file`).
// Every mutant is applied in ONE throwaway worktree (git worktree add --detach, HEAD of this checkout), one at a
// time, and the file is restored after each run; nothing in this checkout changes. The worktree is removed at the
// end unless --keep. The out file is rewritten after every mutant, and a rerun skips mutants already in it.
// This is the cheap signal only: a kill here still needs a real-QBasic capture of the game (design.md).
/* global process, console */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { runProcess } from '../lib/proc.mjs';
import { applyMutant, diffHashes, mutantKey, parseRun } from './mutants.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');

function git(args, cwd = root) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout;
}

/** Play every game in the tree; a run that hangs past timeoutMs marks its current game {error: 'timeout'} and goes on. */
async function hashes(tree, games, timeoutMs, scratch) {
  const result = {};
  let left = [...games];
  while (left.length > 0) {
    const out = path.join(scratch, 'run.jsonl');
    rmSync(out, { force: true });
    const tsx = path.join(root, 'node_modules', '.bin', 'tsx');
    const r = await runProcess(tsx, [path.join(here, 'frame-hashes.ts'), '--root', tree, '--out', out, ...left], { stdio: 'ignore', timeoutMs });
    const got = existsSync(out) ? parseRun(readFileSync(out, 'utf8')) : {};
    Object.assign(result, got);
    const done = new Set(Object.keys(got));
    left = left.filter((g) => !done.has(path.basename(g, '.txt')));
    if (left.length === 0) break;
    // the first unfinished game hung (timeout) or crashed the process: count it, then go on with the rest
    result[path.basename(left[0], '.txt')] = { error: r.timedOut ? 'timeout' : `exit ${r.code}` };
    left = left.slice(1);
  }
  return result;
}

async function main() {
  const { values: v } = parseArgs({
    options: { report: { type: 'string' }, mutants: { type: 'string' }, games: { type: 'string' }, out: { type: 'string' }, 'timeout-ms': { type: 'string' }, keep: { type: 'boolean' } },
  });
  if (!v.report || !v.mutants || !v.games || !v.out) {
    console.error('usage: score.mjs --report <json> --mutants <json> --games <dir> --out <json> [--timeout-ms n] [--keep]');
    process.exit(2);
  }
  const report = JSON.parse(readFileSync(v.report, 'utf8'));
  const mutants = JSON.parse(readFileSync(v.mutants, 'utf8'));
  const games = readdirSync(v.games).filter((f) => f.endsWith('.txt')).sort().map((f) => path.resolve(v.games, f));
  const timeoutMs = Number(v['timeout-ms'] ?? 120000);
  const prev = existsSync(v.out) ? JSON.parse(readFileSync(v.out, 'utf8')) : { mutants: {} };

  const scratch = mkdtempSync(path.join(tmpdir(), 'hunter-'));
  const tree = path.join(scratch, 'tree');
  git(['worktree', 'add', '--detach', tree, 'HEAD']);
  symlinkSync(path.join(root, 'node_modules'), path.join(tree, 'node_modules'));
  try {
    // a report made from other sources would put each mutant at the wrong place: refuse it
    for (const file of new Set(mutants.map((m) => m.file))) {
      if (readFileSync(path.join(tree, file), 'utf8') !== report.files[file]?.source) throw new Error(`${file} differs from the report's source; rerun Stryker on this HEAD`);
    }
    const t0 = Date.now();
    const clean = await hashes(tree, games, timeoutMs, scratch);
    const bad = Object.entries(clean).filter(([, h]) => !Array.isArray(h));
    if (bad.length > 0) throw new Error(`clean port failed on ${bad.map(([g]) => g).join(', ')}`);
    const out = { head: git(['rev-parse', 'HEAD']).trim(), games: games.map((g) => path.basename(g, '.txt')), cleanSeconds: (Date.now() - t0) / 1000, mutants: prev.mutants };
    for (const m of mutants) {
      const key = mutantKey(m);
      if (out.mutants[key]) continue;
      const file = path.join(tree, m.file);
      const original = readFileSync(file, 'utf8');
      const t1 = Date.now();
      writeFileSync(file, applyMutant(original, m));
      let diff;
      try {
        diff = diffHashes(clean, await hashes(tree, games, timeoutMs, scratch));
      } finally {
        writeFileSync(file, original);
      }
      const killing = Object.entries(diff).filter(([, d]) => d.killed).map(([g]) => g);
      out.mutants[key] = { id: m.id, file: m.file, line: m.location.start.line, status: m.status, killing, seconds: (Date.now() - t1) / 1000, diff };
      writeFileSync(v.out, JSON.stringify(out, null, 1));
      console.log(`${key}: ${killing.length}/${games.length} games differ (${((Date.now() - t1) / 1000).toFixed(1)} s)`);
    }
    writeFileSync(v.out, JSON.stringify(out, null, 1));
  } finally {
    if (!v.keep) {
      git(['worktree', 'remove', '--force', tree]);
      rmSync(scratch, { recursive: true, force: true });
    }
  }
}

await main();
