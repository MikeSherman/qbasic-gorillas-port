// Run the match oracle (QB64) under a wall-clock limit and report how far it got. Node port of run-endless.ps1.
// With top dumps (default): GORILLA.BAS is DEFINT A-Z, so banevery=K is an INTEGER and wraps at 65536 in QB64 (QB64 does not raise Overflow
// there); use K below 32768. Steps ~ topDumps * K. --no-top runs without dumps (the flight is not slowed by file writes).
// Usage: node tools/oracle/run-endless.mjs --move-file <path> [--seconds 120] [--every 30000] [--no-top]
// shortcut: the .ps1 also printed the peak working set; not ported. Sample `ps -o rss= -p <pid>` (macOS, Linux) or
// `tasklist` (Windows) in the wait loop if the figure is needed again.
/* global process, console */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { exeName, repoRoot } from '../lib/paths.mjs';
import { runProcess } from '../lib/proc.mjs';
import { cli, isMain, listDir, oracleDir, readText, runInScratch } from './oracle-common.mjs';

/** "end=... flightend=x .. y .." from the text of an events file. */
export function describeEvents(text) {
  const end = /"end":"(\w[^"]*)"/.exec(text)?.[1] ?? 'none';
  const fe = /"frame":"r1-t1-flightend"[^}]*"impact":\{"x":([-0-9.eE+]+),"y":([-0-9.eE+]+)/.exec(text);
  return `end=${end} flightend=${fe ? `x ${fe[1]} y ${fe[2]}` : 'none'}`;
}

export async function runEndless({ moveFile, seconds = 120, every = 30000, noTop = false, root = repoRoot(), run = runProcess, platform = process.platform }) {
  const dir = oracleDir(root);
  const exe = path.join(dir, exeName('gorilla_match', platform));
  if (!existsSync(exe)) throw new Error('build the match oracle first (capture-match.mjs)');
  if (!moveFile || !existsSync(moveFile)) throw new Error(`move file not found: ${moveFile}`);
  const args = ['moves.txt', `banevery=${every}`, 'nocheck', ...(noTop ? [] : ['top'])];
  return runInScratch(
    { exe, dir, prefix: '_endless', copies: { 'moves.txt': moveFile }, args, timeoutMs: seconds * 1000, run, platform },
    (work, r) => {
      const dumps = listDir(work).filter((f) => /-top-.*\.attr$/.test(f)).length;
      const errf = path.join(work, 'oracle-match-error.err');
      const err = existsSync(errf) ? readText(errf).trim() : '';
      const evf = listDir(work).find((f) => f.endsWith('-events.json'));
      const ev = evf ? describeEvents(readText(path.join(work, evf))) : 'no events file';
      const state = r.timedOut ? 'killed at limit' : 'exited';
      return `state=${state} secs=${r.seconds.toFixed(1)} topDumps=${dumps} (every ${every}, steps ~ ${dumps * every}) error='${err}' ${ev}`;
    },
  );
}

if (isMain(import.meta.url)) {
  await cli(async () => {
    const { values } = parseArgs({ options: { 'move-file': { type: 'string' }, seconds: { type: 'string', default: '120' }, every: { type: 'string', default: '30000' }, 'no-top': { type: 'boolean' } } });
    console.log(await runEndless({ moveFile: values['move-file'], seconds: Number(values.seconds), every: Number(values.every), noTop: values['no-top'] }));
  });
}
