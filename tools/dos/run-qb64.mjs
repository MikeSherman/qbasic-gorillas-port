// Compile and run one probe with QB64 in a scratch folder, judge success by DONE.TXT / ERROR.TXT (not the exit code).
// Node port of tools/dos/run-qb64.ps1. Usage: node tools/dos/run-qb64.mjs --bas tools/dos/probes/floats.bas --out <dir> [--timeout 120] [--qb64 <qb64>]
// Writes the probe's result files (FLOATS.TXT ...) into --out as <NAME>.qb64.txt. QB64: --qb64, QB64_EXE or <repo>/qb64/qb64[.exe] (gitignored).
// On macOS use the x86_64 QB64 build (under Rosetta); the arm64 build does not match the original (docs/dos/dosbox-x-settings.md).
/* global process, console */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { findQb64 } from '../lib/locate.mjs';
import { exeName } from '../lib/paths.mjs';
import { runProcess } from '../lib/proc.mjs';
import { withScratch } from '../lib/scratch.mjs';
import { toCrlf, writeAscii } from '../lib/textio.mjs';

/**
 * @param {{bas: string, out: string, timeout?: number, qb64?: string, runner?: typeof runProcess, platform?: string}} o
 *   `runner` is for tests (a stub emulator); production uses runProcess.
 * @returns {Promise<{name: string}>} throws on a compile failure, a hang, a runtime error or a missing DONE.TXT
 */
export async function runQb64({ bas, out, timeout = 120, qb64, runner = runProcess, platform = process.platform, root } = {}) {
  const exe = findQb64({ flag: qb64, ...(root ? { root } : {}), platform });
  mkdirSync(out, { recursive: true });
  const name = path.basename(bas, path.extname(bas));
  return withScratch(out, `_qb64-${name}`, async (scratch) => {
    const src = path.join(scratch, `${name}.bas`);
    writeAscii(src, toCrlf(readFileSync(bas, 'latin1')));
    const program = path.join(scratch, exeName(name, platform));
    // QB64 looks for its internal folder next to itself, so it compiles from there.
    await runner(exe, ['-x', '-c', src, '-o', program], { cwd: path.dirname(exe), stdio: 'ignore' });
    if (!existsSync(program)) throw new Error(`QB64 compile failed for ${bas}`);
    // QB64 programs chdir to their own folder, so the program writes next to itself
    const r = await runner(program, [], { cwd: scratch, stdio: 'ignore', timeoutMs: timeout * 1000 });
    if (r.timedOut) throw new Error(`${name} hung (killed after ${timeout}s)`);
    if (existsSync(path.join(scratch, 'ERROR.TXT'))) throw new Error(`runtime error: ${readFileSync(path.join(scratch, 'ERROR.TXT'), 'latin1')}`);
    if (!existsSync(path.join(scratch, 'DONE.TXT'))) throw new Error(`${name} ended without DONE.TXT`);
    for (const f of readdirSync(scratch)) {
      if (/^done\.txt$/i.test(f)) continue;
      if (/\.txt$/i.test(f)) copyFileSync(path.join(scratch, f), path.join(out, `${path.basename(f, path.extname(f))}.qb64.txt`));
      else if (/\.bin$/i.test(f)) copyFileSync(path.join(scratch, f), path.join(out, f));
    }
    console.log(`qb64: ${name} ok`);
    return { name };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { bas: { type: 'string' }, out: { type: 'string' }, timeout: { type: 'string' }, qb64: { type: 'string' } } });
  try {
    if (!values.bas || !values.out) throw new Error('usage: node tools/dos/run-qb64.mjs --bas <file> --out <dir> [--timeout 120] [--qb64 <path>]');
    await runQb64({ bas: values.bas, out: values.out, timeout: values.timeout ? Number(values.timeout) : 120, qb64: values.qb64 });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
