// Run every probe three ways (QBasic 1.1 in DOSBox-X, QB64, the port) one after the other (one emulator at a time) and compare.
// Node port of tools/dos/run-probes.ps1. Usage: node tools/dos/run-probes.mjs [--out <dir>] [--probes floats,rnd,round,timer]
// Results: <out>/<NAME>.qbasic.txt, .qb64.txt, .port.txt (default out = <repo>/evidence/dos/probes, gitignored).
// Needs QBASIC.EXE (see run-dos.mjs) and QB64 (see run-qb64.mjs). Never commit QBASIC.EXE.
/* global process, console */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { evidenceDir, repoRoot } from '../lib/paths.mjs';
import { runProcess } from '../lib/proc.mjs';
import { runDos } from './run-dos.mjs';
import { runQb64 } from './run-qb64.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Run `node <script> ...args` (tsx for .ts) and fail on a non-zero exit. */
async function runNode(script, args, root) {
  const cli = script.endsWith('.ts') ? [path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs'), script] : [script];
  const r = await runProcess(process.execPath, [...cli, ...args], { cwd: root });
  if (r.code !== 0) throw new Error(`${path.basename(script)} failed (exit ${r.code})`);
}

/** `dos`, `qb64` and `node` are for tests; production uses runDos, runQb64 and child processes. */
export async function runProbes({ out = '', probes = ['floats', 'rnd', 'round', 'timer'], root = repoRoot(), dos = runDos, qb64 = runQb64, node = runNode } = {}) {
  const dir = out || path.join(evidenceDir(root), 'dos', 'probes');
  for (const p of probes) {
    const bas = path.join(here, 'probes', `${p}.bas`);
    if (!(await dos({ bas, out: dir, timeout: 120, root })).ok) throw new Error(`DOSBox-X run of ${p} failed`);
    await qb64({ bas, out: dir, timeout: 120, root });
  }
  await node(path.join(here, 'port-probes.ts'), [dir], root);
  await node(path.join(here, 'compare-probes.mjs'), [dir], root);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values: v } = parseArgs({ options: { out: { type: 'string' }, probes: { type: 'string' } } });
  try {
    await runProbes({ out: v.out, probes: v.probes ? v.probes.split(',').filter(Boolean) : undefined });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
