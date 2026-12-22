// Run one QBasic program under DOSBox-X with the pinned conf, judge success by marker file (not exit code).
// Node port of tools/dos/run-dos.ps1.
// Usage: node tools/dos/run-dos.mjs --bas tools/dos/probes/hello.bas [--work <dir>] [--out <dir>: copies each result as <name>.qbasic.txt]
//   [--moves <file>: copied to MOVES.TXT] [--copy-all: copy every result file to --out unchanged] [--timeout 120] [--fpu true|false]
//   [--cycles "fixed 30000"|max] [--machine ega|vgaonly|svga_s3] [--pre "<DOS command run before qbasic, e.g. TIME 23:59:59>"] [--qbasic <exe>] [--dosbox <exe>]
// Needs QBASIC.EXE (gitignored; never commit): --qbasic, QBASIC_EXE or <repo>/evidence/dos/QBASIC.EXE.
// DOSBox-X: --dosbox, DOSBOX_X, then dosbox-x on PATH (and /opt/homebrew/bin on macOS). Mike's dosbox-x.conf is never touched.
// The work folder is mounted as C:; the .bas is copied in as PROBE.BAS together with QBASIC.EXE; DOS runs
//   ver > VER.TXT, qbasic /run probe.bas, exit.
// The probe must end with SYSTEM and write its own results (and a DONE.TXT marker). The process is killed on timeout.
// There is no minimised window on macOS or Linux: the DOSBox-X window opens and may take focus.
/* global process, console */
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { findDosBoxX, findQBasic } from '../lib/locate.mjs';
import { evidenceDir, repoRoot } from '../lib/paths.mjs';
import { killTree } from '../lib/proc.mjs';
import { sleep } from '../lib/sleep.mjs';
import { readLines, toCrlf, writeAscii } from '../lib/textio.mjs';

const IGNORED_COPY = new Set(['QBASIC.EXE', 'PROBE.BAS', 'run.conf']);

/** The run.conf text: the pinned conf, then the [cpu] and [autoexec] sections (a later [cpu] overrides the pinned fpu). */
export function buildConf({ pinned, work, fpu = 'true', cycles = 'fixed 30000', machine = '', pre = '' }) {
  const lines = [...pinned];
  if (machine) lines.push('', '[dosbox]', `machine=${machine}`);
  lines.push('', '[cpu]', `fpu=${fpu}`, `cycles=${cycles}`, '', '[autoexec]', '@echo off', `mount c "${work}"`, 'c:', 'ver > VER.TXT');
  if (pre) lines.push(pre);
  lines.push('qbasic /run probe.bas', 'exit');
  return lines.join('\n') + '\n';
}

/**
 * @returns {Promise<{ok: boolean, seconds: number, timedOut: boolean, work: string, error?: string}>}
 * `spawnFn`, `graceSec` and `pollMs` are for tests (a stub emulator).
 */
export async function runDos({
  bas, work, out, moves, copyAll = false, timeout = 120, fpu = 'true', cycles = 'fixed 30000', machine = '', pre = '',
  qbasic, dosbox, root = repoRoot(), spawnFn = spawn, graceSec = 10, pollMs = 500, platform = process.platform,
}) {
  const qbasicExe = findQBasic({ flag: qbasic, root });
  const dosboxExe = findDosBoxX({ flag: dosbox, platform });
  const workDir = path.resolve(work || path.join(evidenceDir(root), 'dos', 'work'));
  mkdirSync(workDir, { recursive: true });
  // clean results of an earlier run, keep QBASIC.EXE
  for (const f of readdirSync(workDir)) {
    const p = path.join(workDir, f);
    if (statSync(p).isFile() && f !== 'QBASIC.EXE') rmSync(p, { force: true });
  }
  copyFileSync(qbasicExe, path.join(workDir, 'QBASIC.EXE'));
  // DOS wants CRLF; the original text may be LF
  if (moves) writeAscii(path.join(workDir, 'MOVES.TXT'), toCrlf(readFileSync(moves, 'latin1')));
  writeAscii(path.join(workDir, 'PROBE.BAS'), toCrlf(readFileSync(bas, 'latin1')));

  const pinned = readLines(path.join(root, 'docs', 'dos', 'dosbox-x.pinned.conf'));
  const conf = path.join(workDir, 'run.conf');
  writeAscii(conf, buildConf({ pinned, work: workDir, fpu, cycles, machine, pre }));

  const args = ['-conf', conf, '-fastlaunch', '-nolog', '-exit', '-time-limit', String(timeout)];
  const start = Date.now();
  const child = spawnFn(dosboxExe, args, { cwd: workDir, stdio: 'ignore', windowsHide: true, detached: platform !== 'win32' });
  let exited = false;
  let spawnError;
  child.on('error', (e) => { spawnError = e; exited = true; });
  const closed = new Promise((resolve) => child.on('close', () => { exited = true; resolve(); }));
  const done = path.join(workDir, 'DONE.TXT');
  while (!exited && !existsSync(done) && Date.now() - start < (timeout + graceSec) * 1000) await sleep(pollMs);
  if (spawnError) throw spawnError;
  await sleep(pollMs);
  let timedOut = false;
  if (!exited) {
    timedOut = !existsSync(done);
    killTree(child.pid, platform);
    await Promise.race([closed, sleep(5000)]);
  }
  const ok = existsSync(done);
  const seconds = (Date.now() - start) / 1000;
  console.log(`dosbox-x: marker DONE.TXT ${ok ? 'present' : 'MISSING'}, ${seconds.toFixed(1)}s${timedOut ? ' (killed on timeout)' : ''}, work ${workDir}`);
  if (!ok) return { ok: false, seconds, timedOut, work: workDir };
  const errFile = path.join(workDir, 'ERROR.TXT');
  if (existsSync(errFile)) {
    const error = readFileSync(errFile, 'latin1');
    console.log(`probe error: ${error}`);
    return { ok: false, seconds, timedOut, work: workDir, error };
  }
  if (out) {
    mkdirSync(out, { recursive: true });
    for (const f of readdirSync(workDir)) {
      if (!statSync(path.join(workDir, f)).isFile()) continue;
      if (copyAll) {
        if (!IGNORED_COPY.has(f)) copyFileSync(path.join(workDir, f), path.join(out, f));
      } else if (/\.txt$/i.test(f) && !/^(done|ver)\.txt$/i.test(f)) {
        copyFileSync(path.join(workDir, f), path.join(out, `${path.basename(f, path.extname(f))}.qbasic.txt`));
      }
    }
  }
  return { ok: true, seconds, timedOut, work: workDir };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const str = { type: 'string' };
  const { values: v } = parseArgs({
    options: { bas: str, work: str, out: str, moves: str, 'copy-all': { type: 'boolean' }, timeout: str, fpu: str, cycles: str, machine: str, pre: str, qbasic: str, dosbox: str },
  });
  try {
    if (!v.bas) throw new Error('usage: node tools/dos/run-dos.mjs --bas <file> [--work <dir>] [--out <dir>] [--moves <file>] [--copy-all] [--timeout 120] [--fpu true|false] [--cycles <c>] [--machine <m>] [--pre <cmd>] [--qbasic <exe>] [--dosbox <exe>]');
    const r = await runDos({
      bas: v.bas, work: v.work, out: v.out, moves: v.moves, copyAll: v['copy-all'], timeout: v.timeout ? Number(v.timeout) : 120,
      fpu: v.fpu, cycles: v.cycles, machine: v.machine, pre: v.pre, qbasic: v.qbasic, dosbox: v.dosbox,
    });
    if (!r.ok) process.exit(1);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
