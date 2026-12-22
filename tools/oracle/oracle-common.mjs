// Shared steps of capture.mjs, capture-match.mjs and run-endless.mjs: build the patched .BAS, compile it with QB64,
// run the exe in a scratch folder. Every external process goes through `run` so tests can pass a stub QB64.
/* global process, console */
import { copyFileSync, existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { exeName, evidenceDir, repoRoot } from '../lib/paths.mjs';
import { findQb64 } from '../lib/locate.mjs';
import { runProcess } from '../lib/proc.mjs';
import { withScratch } from '../lib/scratch.mjs';

export const oracleDir = (root = repoRoot()) => path.join(evidenceDir(root), 'oracle');

/** True when `metaUrl` is the script node was started with (so a module can export functions and still be a CLI). */
export const isMain = (metaUrl) => Boolean(process.argv[1]) && metaUrl === pathToFileURL(process.argv[1]).href;

/** Run a CLI main function; print the message of an error and exit 1. */
export async function cli(main) {
  try {
    await main();
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}

const mtime = (file) => statSync(file).mtimeMs;

/**
 * Make sure `<dir>/<exeBase>` exists and is newer than the patched .BAS, which is newer than its builder.
 * @param {{name: string, bas: string, exeBase: string, builder: string, make: () => unknown, qb64?: string, rebuild?: boolean, dir: string, root?: string, run?: typeof runProcess, platform?: string}} o
 * @returns {Promise<string>} path of the exe
 */
export async function ensureExe(o) {
  const { bas: basName, exeBase, builder, make, rebuild, dir, root = repoRoot(), run = runProcess, platform = process.platform } = o;
  const bas = path.join(dir, basName);
  const exe = path.join(dir, exeName(exeBase, platform));
  if (rebuild || !existsSync(bas) || mtime(bas) < mtime(builder)) {
    make();
    rmSync(exe, { force: true });
  }
  if (!existsSync(exe)) {
    const qb64 = findQb64({ flag: o.qb64, root, platform });
    // QB64 finds its internal/ folder from its own folder, so it runs there. On macOS and Linux `-o` takes no .exe.
    const r = await run(qb64, ['-x', '-c', bas, '-o', exe], { cwd: path.dirname(qb64), stdio: 'inherit' });
    if (r.code !== 0 || !existsSync(exe)) throw new Error('QB64 compile failed');
  }
  return exe;
}

/**
 * Copy the exe (and files) into a scratch folder under `dir`, run it there and hand the folder to `after`.
 * QB64 programs change to their own folder at start, so the exe itself runs from the scratch folder.
 */
export async function runInScratch({ exe, dir, prefix, copies = {}, args, timeoutMs, timeoutMessage, env, run = runProcess, platform = process.platform }, after) {
  return withScratch(dir, prefix, async (work) => {
    const runExe = path.join(work, exeName(path.basename(exe).replace(/\.exe$/i, ''), platform));
    copyFileSync(exe, runExe);
    for (const [name, src] of Object.entries(copies)) copyFileSync(src, path.join(work, name));
    const t0 = Date.now();
    const r = await run(runExe, args, { cwd: work, timeoutMs, env, stdio: 'ignore' });
    if (r.timedOut && timeoutMessage) throw new Error(timeoutMessage);
    return after(work, { ...r, seconds: (Date.now() - t0) / 1000 });
  });
}

export const readText = (file) => readFileSync(file, 'latin1');
export const listDir = (dir) => (existsSync(dir) ? readdirSync(dir) : []);
export const here = path.dirname(fileURLToPath(import.meta.url));
