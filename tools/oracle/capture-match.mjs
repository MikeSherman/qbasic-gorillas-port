// Scripted-match oracle for tools/oracle/matches/<match>.txt (or --move-file <path>). Writes, into evidence/oracle/:
//   oracle-<match>-<frame>.attr/.png (frame names: FRAMES.md), oracle-<match>-events.json, oracle-<match>.pal
// Node port of capture-match.ps1.
// Usage: node tools/oracle/capture-match.mjs --match a_crater [--ban-every 1] [--top] [--rebuild] [--qb64 <qb64>] [--source <original GORILLA.BAS>]
// QB64 defaults to QB64_EXE or <repo>/qb64/qb64[.exe]; the original .BAS to GORILLA_BAS or evidence/oracle/GORILLA.BAS (README.md).
/* global console */
import { existsSync, readFileSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { repoRoot } from '../lib/paths.mjs';
import { runProcess } from '../lib/proc.mjs';
import { moveFileName } from '../lib/textio.mjs';
import { convertMatch } from './attr-to-png.mjs';
import { cli, ensureExe, here, isMain, listDir, oracleDir, readText, runInScratch } from './oracle-common.mjs';
import { makeMatchOracle } from './make-match-oracle.mjs';

/** @returns {Promise<{name: string, frames: number, end: string, dumpMode: unknown, oracleSeconds: number, pngSeconds: number}>} */
export async function captureMatch({ match = '', moveFile = '', banEvery = 1, top = false, rebuild = false, qb64, source, root = repoRoot(), run = runProcess, timeoutMs = 900000, warn = console.warn }) {
  const dir = oracleDir(root);
  if (!moveFile) {
    if (!match) throw new Error('pass --match <name> (tools/oracle/matches/<name>.txt) or --move-file <path>');
    moveFile = path.join(here, 'matches', `${match}.txt`);
  }
  if (!existsSync(moveFile)) throw new Error(`move file not found: ${moveFile}`);
  moveFile = path.resolve(moveFile);
  const name = moveFileName(readText(moveFile));
  if (!name) throw new Error('move file has no "match <name>" line');
  const exe = await ensureExe({
    bas: 'GORILLA_match.BAS', exeBase: 'gorilla_match', builder: path.join(here, 'make-match-oracle.mjs'),
    make: () => makeMatchOracle({ source, outDir: dir, root }), qb64, rebuild, dir, root, run,
  });
  const args = ['moves.txt', `banevery=${banEvery}`, ...(top ? ['top'] : [])];
  const { json, seconds } = await runInScratch(
    { exe, dir, prefix: '_run', copies: { 'moves.txt': moveFile }, args, timeoutMs, timeoutMessage: 'match oracle did not exit within 15 min', run },
    (work, r) => {
      const errf = path.join(work, 'oracle-match-error.err');
      if (existsSync(errf)) throw new Error(`oracle runtime error: ${readText(errf)}`);
      const ev = path.join(work, `oracle-${name}-events.json`);
      if (!existsSync(ev)) throw new Error('oracle did not write the events file');
      const parsed = JSON.parse(readFileSync(ev, 'utf8'));
      if (parsed.end !== 'complete') warn(`match ended early: ${parsed.end} (moves ran out before the last round ended)`);
      // replace any previous capture of this match, then move the new one in
      for (const f of listDir(dir)) if (f.startsWith(`oracle-${name}-`)) rmSync(path.join(dir, f), { force: true });
      rmSync(path.join(dir, `oracle-${name}.pal`), { force: true });
      for (const f of listDir(work)) if (f.startsWith(`oracle-${name}`)) renameSync(path.join(work, f), path.join(dir, f));
      return { json: parsed, seconds: r.seconds };
    },
  );
  const t1 = Date.now();
  convertMatch(dir, name);
  const pngSeconds = (Date.now() - t1) / 1000;
  const frames = listDir(dir).filter((f) => f.startsWith(`oracle-${name}-`) && f.endsWith('.attr')).length;
  return { name, frames, end: json.end, dumpMode: json.dumpMode, oracleSeconds: seconds, pngSeconds };
}

if (isMain(import.meta.url)) {
  await cli(async () => {
    const { values } = parseArgs({
      options: {
        match: { type: 'string' }, 'move-file': { type: 'string' }, 'ban-every': { type: 'string', default: '1' }, top: { type: 'boolean' },
        rebuild: { type: 'boolean' }, qb64: { type: 'string' }, source: { type: 'string' },
      },
    });
    const banEvery = Number(values['ban-every']);
    if (!Number.isInteger(banEvery) || banEvery < 1) throw new Error('--ban-every must be a whole number of 1 or more');
    const r = await captureMatch({ match: values.match, moveFile: values['move-file'], banEvery, top: values.top, rebuild: values.rebuild, qb64: values.qb64, source: values.source });
    console.log(`match ${r.name}: ${r.frames} frames, dump mode ${r.dumpMode}, end '${r.end}', oracle run ${r.oracleSeconds.toFixed(1)}s, png ${r.pngSeconds.toFixed(1)}s`);
  });
}
