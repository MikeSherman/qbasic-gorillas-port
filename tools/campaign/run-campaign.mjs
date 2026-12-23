// Whole-game campaign: random full matches, original (QB64 or real QBasic) vs port, frame by frame.
//
//   node tools/campaign/run-campaign.mjs --seed 1 --count 20 [--first 1] [--ban-every 2] [--min-free-mb 1024] [--retry-errors]
//        [--edge] [--frac] [--target qb64|qbasic] [--dos-timeout 1500]
//
// For each generated match (gen-matches): tools/oracle/capture-match.mjs (qb64) or tools/dos/run-dos-oracle.mjs (qbasic) with
// --move-file, then match-frames, then compare-match. One match at a time (never two emulator runs at once).
// Output: evidence/campaign/<seed>/moves/*.txt, summary.jsonl (one row per finished match), summary.md.
// Resumable: a match with a row in summary.jsonl is skipped (rows with an error status are retried only with --retry-errors).
// Frame files of a match are deleted after the compare unless it diverged (or errored), to keep disk use down.
// When free memory is below --min-free-mb the runner waits (30 s steps) and continues; it never stops for memory.
// Needs: QB64 and evidence/oracle/GORILLA.BAS (tools/oracle/README.md), or DOSBox-X and QBASIC.EXE (tools/dos/README.md).
// Node port of run-campaign.ps1. Tested by run-campaign.test.ts with injected deps (no emulator, no port run).
/* global process, console */
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { freeMB } from '../lib/memory.mjs';
import { repoRoot } from '../lib/paths.mjs';
import { sleep } from '../lib/sleep.mjs';

const isError = (status) => /error$/.test(String(status));
const list = (dir) => (existsSync(dir) ? readdirSync(dir) : []);

/**
 * @param {{seed: number, count: number, first: number, banEvery: number, minFreeMb: number, retryErrors: boolean, edge: boolean, frac: boolean, target: string, dosTimeout: number}} o
 * @param {{root: string, log: (s: string) => void, sleep: (ms: number) => Promise<void>, freeMB: () => number, now: () => Date,
 *   capture: (kind: 'oracle'|'dos', moveFile: string, banEvery: number, timeout: number) => Promise<void>,
 *   runTsx: (script: string, args: string[]) => Promise<{code: number, out: string}>,
 *   runNode: (script: string, args: string[]) => Promise<{code: number, out: string}>}} deps
 */
export async function runCampaign(o, deps) {
  const { root, log, sleep: nap, freeMB: free } = deps;
  const qbasic = o.target === 'qbasic';
  const campName = qbasic ? `qbasic-${o.seed}` : `${o.seed}`; // qb64 keeps its folder names
  const camp = path.join(root, 'evidence', 'campaign', campName);
  const moves = path.join(camp, 'moves');
  const summary = path.join(camp, 'summary.jsonl');
  const orc = qbasic ? path.join(root, 'evidence', 'dos', 'frames') : path.join(root, 'evidence', 'oracle'); // where the original's frames land
  const tsuf = qbasic ? '-qbasic' : ''; // port scene and compare json suffix (targetSuffix in src/sim/target.ts)
  const compareDir = path.join(root, 'evidence', 'compare');
  mkdirSync(moves, { recursive: true });
  mkdirSync(orc, { recursive: true });
  if (!existsSync(summary)) writeFileSync(summary, '');
  const sum = path.join(root, 'tools', 'campaign', 'summarize.mjs');

  const getRows = () => readFileSync(summary, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
  const addRow = (obj) => appendFileSync(summary, `${JSON.stringify(obj)}\n`);
  const removeFrames = (name) => {
    for (const f of list(orc)) if (f.startsWith(`oracle-${name}-`)) rmSync(path.join(orc, f), { force: true });
    rmSync(path.join(orc, `oracle-${name}.pal`), { force: true });
    if (qbasic) rmSync(path.join(root, 'evidence', 'dos', `run-${name}`), { recursive: true, force: true });
    for (const f of list(path.join(root, 'evidence'))) if (f.startsWith(`scene${tsuf}-${name}-`)) rmSync(path.join(root, 'evidence', f), { force: true });
  };
  const waitMemory = async () => {
    for (let mb = free(); mb < o.minFreeMb; mb = free()) {
      log(`  free memory ${Math.round(mb)} MB < ${o.minFreeMb} MB, waiting 30 s`);
      await nap(30000);
    }
  };

  const genArgs = ['--seed', String(o.seed), '--count', String(o.count), '--first', String(o.first), '--out', moves];
  if (o.edge) genArgs.push('--edge');
  if (o.frac) genArgs.push('--frac');
  const gen = await deps.runTsx(path.join('src', 'tools', 'gen-matches.ts'), genArgs);
  log(gen.out.split(/\r?\n/).filter(Boolean).slice(-3).join('\n'));
  if (gen.code !== 0) throw new Error('gen-matches failed');

  const files = list(moves).filter((f) => /^cg.*\.txt$/.test(f)).sort();
  let todo = 0;
  for (const file of files) {
    const name = path.basename(file, '.txt');
    const moveFile = path.join(moves, file);
    const done = getRows().find((r) => r.match === name);
    if (done && !(o.retryErrors && isError(done.status))) continue;
    if (done) writeFileSync(summary, getRows().filter((r) => r.match !== name).map((r) => `${JSON.stringify(r)}\n`).join('')); // drop the old error row before retrying
    todo++;
    const t = deps.now();
    log(`[${[t.getHours(), t.getMinutes(), t.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':')}] ${name}`);
    await waitMemory();
    let status = null;
    let note = '';
    let stress = false;
    // stale files of an earlier run of this name must not be read as this run's result (review-3 M2)
    removeFrames(name);
    const json = path.join(compareDir, `match${tsuf}-${name}.json`);
    rmSync(json, { force: true });
    for (const f of list(compareDir)) if (f.startsWith(`match${tsuf}-${name}-`) && f.endsWith('.png')) rmSync(path.join(compareDir, f), { force: true }); // R4-5: old diff images
    try {
      await deps.capture(qbasic ? 'dos' : 'oracle', moveFile, o.banEvery, o.dosTimeout);
      // no events file or no frames = a failed capture even when the exit code is 0 (same rule on both targets)
      if (!existsSync(path.join(orc, `oracle-${name}-events.json`))) throw new Error('original wrote no events file');
      if (!list(orc).some((f) => f.startsWith(`oracle-${name}-`) && f.endsWith('.attr'))) throw new Error('original wrote no frames');
    } catch (e) {
      status = 'oracle-error';
      note = (e instanceof Error ? e.message : String(e)).replace(/[\r\n]+/g, ' ');
    }
    if (!status) {
      // the port side is pinned to the campaign target (the default is qbasic since #125)
      const mf = await deps.runTsx(path.join('src', 'demo', 'match-frames.ts'), [moveFile, '--ban-every', String(o.banEvery), '--target', o.target]);
      log(mf.out.split(/\r?\n/).filter(Boolean).slice(-2).join('\n'));
      stress = /match-frames: stress/.test(mf.out); // R4-8: recorded per game
      if (mf.code !== 0) {
        status = 'port-error';
        note = `match-frames exit ${mf.code}`;
      }
    }
    if (!status) {
      const cmp = await deps.runTsx(path.join('src', 'tools', 'compare.ts'), ['--match', name, '--target', o.target]);
      log(cmp.out.split(/\r?\n/).filter(Boolean).slice(-3).join('\n'));
      // exit 0 = identical, 1 = differences found, anything else = tool failure
      if (cmp.code !== 0 && cmp.code !== 1) {
        status = 'compare-error';
        note = `compare-match exit ${cmp.code}`;
      }
    }
    if (status) {
      addRow({ match: name, status, note });
      log(`  ${status} : ${note}`);
      continue; // frames kept for inspection
    }
    if (!existsSync(json)) {
      addRow({ match: name, status: 'compare-error', note: 'no compare json' });
      continue;
    }
    const r = await deps.runNode(sum, ['row', json]);
    if (r.code !== 0) throw new Error(`summarize.mjs row failed: ${r.out}`);
    const obj = JSON.parse(r.out);
    if (obj.frames === 0) {
      addRow({ match: name, status: 'compare-error', note: 'compare json has 0 frames' });
      continue;
    }
    if (obj.status === 'ok') {
      removeFrames(name);
      rmSync(json, { force: true });
    } else {
      copyFileSync(json, path.join(camp, `${name}.compare.json`)); // frames and diff PNGs stay in evidence/
    }
    addRow({ ...obj, banEvery: o.banEvery, stress });
    log(`  ${obj.status}: ${obj.frames} frames, ${obj.zeroPx} at 0 px, first diverging: ${obj.firstDiverging ?? ''}`);
  }
  const table = await deps.runNode(sum, ['table', summary]);
  writeFileSync(path.join(camp, 'summary.md'), table.out.endsWith('\n') ? table.out : `${table.out}\n`);
  log(`campaign ${campName} (target ${o.target}): ${todo} match(es) run this time; table: ${path.join(camp, 'summary.md')}`);
  return { todo };
}

/** Run a child process, collect stdout and stderr (interleaved), no shell. */
function exec(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, windowsHide: true });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code: code ?? 1, out }));
  });
}

/** The real deps: tsx and node child processes, the two capture tools, the platform's free memory. */
export function productionDeps(root = repoRoot()) {
  const tsx = path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs'); // no npm, so no npm.cmd and no `--` quirk
  return {
    root,
    log: (s) => console.log(s),
    sleep,
    freeMB: () => freeMB(),
    now: () => new Date(),
    runTsx: (script, args) => exec(process.execPath, [tsx, script, ...args], root),
    runNode: (script, args) => exec(process.execPath, [script, ...args], root),
    async capture(kind, moveFile, banEvery, timeout) {
      // read the output as text and judge by exit code; the last lines are the note
      const r = kind === 'dos'
        ? await exec(process.execPath, [path.join(root, 'tools', 'dos', 'run-dos-oracle.mjs'), '--move-file', moveFile, '--ban-every', String(banEvery), '--timeout', String(timeout)], root)
        : await exec(process.execPath, [path.join(root, 'tools', 'oracle', 'capture-match.mjs'), '--move-file', moveFile, '--ban-every', String(banEvery)], root);
      const lines = r.out.split(/\r?\n/).filter((l) => l.trim());
      console.log(lines.slice(-8).join('\n'));
      if (r.code !== 0) throw new Error(`original capture exit ${r.code}: ${lines.slice(-3).join(' | ')}`);
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const num = { type: 'string' };
  const { values: v } = parseArgs({
    options: {
      seed: num, count: num, first: num, 'ban-every': num, 'min-free-mb': num, 'dos-timeout': num, target: { type: 'string' },
      'retry-errors': { type: 'boolean' }, edge: { type: 'boolean' }, frac: { type: 'boolean' },
    },
  });
  const int = (key, def, min) => {
    const n = v[key] === undefined ? def : Number(v[key]);
    if (!Number.isInteger(n) || n < min) {
      console.error(`--${key} must be a whole number of ${min} or more`);
      process.exit(2);
    }
    return n;
  };
  const target = v.target ?? 'qb64';
  if (target !== 'qb64' && target !== 'qbasic') {
    console.error('--target must be qb64 or qbasic');
    process.exit(2);
  }
  try {
    await runCampaign(
      {
        seed: int('seed', 1, 0), count: int('count', 20, 1), first: int('first', 1, 1), banEvery: int('ban-every', 2, 1),
        minFreeMb: int('min-free-mb', 1024, 0), dosTimeout: int('dos-timeout', 1500, 1), retryErrors: !!v['retry-errors'],
        edge: !!v.edge, frac: !!v.frac, target,
      },
      productionDeps(),
    );
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
