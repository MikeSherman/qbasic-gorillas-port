// Opening-frame oracle for one seed: build GORILLA_oracle.BAS if needed, compile it with QB64, run it, write
// evidence/oracle/oracle-<seed>[-nohud].attr/.pal/.json/.png, then (HUD only) evidence/compare/side-by-side-<seed>.png.
// Node port of capture.ps1 and sidebyside.ps1.
// Usage: node tools/oracle/capture.mjs --seed 2024 [--no-hud] [--rebuild] [--qb64 <qb64>] [--source <original GORILLA.BAS>]
// QB64 defaults to QB64_EXE or <repo>/qb64/qb64[.exe]; the original .BAS to GORILLA_BAS or evidence/oracle/GORILLA.BAS (README.md).
/* global process, console */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { evidenceDir, repoRoot } from '../lib/paths.mjs';
import { runProcess } from '../lib/proc.mjs';
import { attrToPng } from './attr-to-png.mjs';
import { cli, ensureExe, here, isMain, oracleDir, readText, runInScratch } from './oracle-common.mjs';
import { makeOracle } from './make-oracle.mjs';

/**
 * @returns {Promise<{png: string, attr: string, pal: string, json: string}>}
 */
export async function capture({ seed, noHud = false, rebuild = false, qb64, source, root = repoRoot(), run = runProcess, sideBySide = true, timeoutMs = 60000 }) {
  if (!Number.isInteger(seed)) throw new Error('pass --seed <integer>');
  const dir = oracleDir(root);
  const exe = await ensureExe({
    bas: 'GORILLA_oracle.BAS', exeBase: 'gorilla_oracle', builder: path.join(here, 'make-oracle.mjs'),
    make: () => makeOracle({ source, outDir: dir, root }), qb64, rebuild, dir, root, run,
  });
  // -nohud writes oracle-<seed>-nohud.*, so HUD and no-HUD captures never overwrite each other.
  const tag = noHud ? '-nohud' : '';
  await runInScratch(
    { exe, dir, prefix: '_run', args: noHud ? [String(seed), 'nohud'] : [String(seed)], timeoutMs, timeoutMessage: 'oracle exe did not exit within 60s', run },
    (work) => {
      const errf = path.join(work, `oracle-${seed}.err`);
      if (existsSync(errf)) throw new Error(`oracle runtime error: ${readText(errf)}`);
      if (!existsSync(path.join(work, `oracle-${seed}.attr`))) throw new Error('oracle did not write the .attr file');
      for (const ext of ['attr', 'pal', 'json']) renameSync(path.join(work, `oracle-${seed}.${ext}`), path.join(dir, `oracle-${seed}${tag}.${ext}`));
    },
  );
  const out = Object.fromEntries(['attr', 'pal', 'json', 'png'].map((e) => [e, path.join(dir, `oracle-${seed}${tag}.${e}`)]));
  writeFileSync(out.png, attrToPng(readFileSync(out.attr), readFileSync(out.pal), out.attr));
  // the port snapshot draws the HUD, so a side-by-side only makes sense for the HUD capture
  if (sideBySide && !noHud) await makeSideBySide({ seed, root, run });
  return out;
}

/** evidence/compare/side-by-side-<seed>.png: oracle left, port right (tools/dos/side-by-side.mjs). Overwrites. */
export async function makeSideBySide({ seed, root = repoRoot(), run = runProcess }) {
  const ev = evidenceDir(root);
  const left = path.join(ev, 'oracle', `oracle-${seed}.attr`);
  const right = path.join(ev, `scene-${seed}.attr`);
  const tsx = path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  if (!existsSync(right) && existsSync(tsx)) {
    // QB64 oracle side by side: pin qb64 (#125)
    await run(process.execPath, [tsx, 'src/demo/snapshot.ts', String(seed), '--target', 'qb64'], { cwd: root, stdio: 'inherit' });
  }
  const out = path.join(ev, 'compare', `side-by-side-${seed}.png`);
  mkdirSync(path.dirname(out), { recursive: true });
  const frames = existsSync(right) ? [left, right] : [left];
  const r = await run(
    process.execPath,
    [path.join(root, 'tools', 'dos', 'side-by-side.mjs'), out, path.join(ev, 'oracle', `oracle-${seed}.pal`), '0', '0', '640', '350', '1', ...frames],
    { cwd: root, stdio: 'inherit' },
  );
  if (r.code !== 0) throw new Error('side-by-side.mjs failed (see above)');
  return out;
}

if (isMain(import.meta.url)) {
  await cli(async () => {
    const { values } = parseArgs({
      options: { seed: { type: 'string' }, 'no-hud': { type: 'boolean' }, rebuild: { type: 'boolean' }, qb64: { type: 'string' }, source: { type: 'string' } },
    });
    const r = await capture({ seed: values.seed === undefined ? NaN : Number(values.seed), noHud: values['no-hud'], rebuild: values.rebuild, qb64: values.qb64, source: values.source });
    console.log(`wrote ${r.png}`);
  });
}
