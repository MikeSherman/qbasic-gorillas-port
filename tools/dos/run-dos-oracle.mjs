// Run scripted matches on REAL QBasic (DOSBox-X) and turn the dumps into oracle-<match>-<frame>.attr files.
// Node port of tools/dos/run-dos-oracle.ps1.
// Usage: node tools/dos/run-dos-oracle.mjs --match a_crater[,b_sun,...] [--ban-every 1] [--timeout 1500] [--point-check] [--base <evidence dir>]
//        node tools/dos/run-dos-oracle.mjs --move-file <path> [...]
// Move files: tools/dos/matches/<name>.txt or tools/oracle/matches/<name>.txt. Results: <repo>/evidence/dos/frames/ (gitignored),
// run folders in evidence/dos/run-<name>. Needs QBASIC.EXE and DOSBox-X (see run-dos.mjs) and the original GORILLA.BAS (see make-dos-oracle.mjs).
// --move-file runs one move file anywhere (campaign games) under the name on its 'match' line instead of --match.
// Runs one emulator at a time. Never commit QBASIC.EXE, GORILLA.BAS or anything under evidence/.
/* global process, console */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { evidenceDir, repoRoot } from '../lib/paths.mjs';
import { runProcess } from '../lib/proc.mjs';
import { withScratch } from '../lib/scratch.mjs';
import { moveFileName, readLines, writeAscii } from '../lib/textio.mjs';
import { makeDosOracle } from './make-dos-oracle.mjs';
import { runDos } from './run-dos.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

/** The default converter: dos-frames-to-attr.mjs <run folder> <frames folder>. */
async function convertFrames(run, frames) {
  const r = await runProcess(process.execPath, [path.join(here, 'dos-frames-to-attr.mjs'), run, frames]);
  if (r.code !== 0) throw new Error(`dos-frames-to-attr failed for ${run}`);
}

/**
 * `makeOracle`, `dos` and `convert` are for tests; production uses makeDosOracle, runDos and dos-frames-to-attr.mjs.
 * @returns {Promise<{match: string, seconds: number}[]>}
 */
export async function runDosOracle({
  match = [], moveFile = '', banEvery = 1, timeout = 1500, pointCheck = false, base = '', root = repoRoot(),
  makeOracle = makeDosOracle, dos = runDos, convert = convertFrames, tmp = tmpdir(), now = Date.now,
} = {}) {
  const ev = base || evidenceDir(root);
  const dosOut = path.join(ev, 'dos', 'oracle');
  const oracle = makeOracle({ outDir: dosOut, root });
  let names = match;
  if (moveFile) {
    if (!existsSync(moveFile)) throw new Error(`move file not found: ${moveFile}`);
    const name = moveFileName(readFileSync(moveFile, 'latin1'));
    if (!name) throw new Error('move file has no match <name> line');
    names = [name];
  } else if (names.length === 0) throw new Error('pass --match <names> or --move-file <path>');
  const results = [];
  for (const m of names) {
    const mf = moveFile || [path.join(root, 'tools', 'dos', 'matches', `${m}.txt`), path.join(root, 'tools', 'oracle', 'matches', `${m}.txt`)].find(existsSync);
    if (!mf) throw new Error(`no move file for ${m}`);
    const extra = [`banevery ${banEvery}`, ...(pointCheck ? ['pointcheck'] : [])];
    const run = path.join(ev, 'dos', `run-${m}`);
    const start = now();
    await withScratch(tmp, `dos-moves-${m}`, async (dir) => {
      const moves = path.join(dir, `dos-moves-${m}.txt`);
      writeAscii(moves, [...readLines(mf), ...extra].join('\r\n') + '\r\n');
      const r = await dos({ bas: oracle.file, moves, work: path.join(ev, 'dos', 'work'), out: run, copyAll: true, timeout, root });
      if (!r.ok) throw new Error(`DOS run of ${m} failed (see ${run})`);
    });
    mkdirSync(path.join(ev, 'dos', 'frames'), { recursive: true });
    await convert(run, path.join(ev, 'dos', 'frames'));
    const seconds = Math.round((now() - start) / 1000);
    console.log(`${m}: ${seconds.toLocaleString('en-US')} s`);
    results.push({ match: m, seconds });
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const str = { type: 'string' };
  const { values: v } = parseArgs({ options: { match: str, 'move-file': str, 'ban-every': str, timeout: str, 'point-check': { type: 'boolean' }, base: str } });
  try {
    await runDosOracle({
      match: v.match ? v.match.split(',').filter(Boolean) : [], moveFile: v['move-file'] ?? '', banEvery: v['ban-every'] ? Number(v['ban-every']) : 1,
      timeout: v.timeout ? Number(v.timeout) : 1500, pointCheck: v['point-check'], base: v.base ?? '',
    });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
