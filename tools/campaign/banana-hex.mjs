/* global process, console */
// Count banana and flight-end impact bit mismatches between two directories of events files.
//   node tools/campaign/banana-hex.mjs <oracle dir> <port dir> [port prefix]
//   node tools/campaign/banana-hex.mjs --regen <oracle dir> [--out <dir>]   (default out evidence/pb)
// --regen first regenerates every scripted match in tools/oracle/matches that has an events file in <oracle dir>
// (match-frames --ban-every 1 --target qbasic --out <dir>), then compares against that folder. Replaces banana-hex.ps1.
// oracle files: oracle-<match>-events.json (real QBasic); port files: <prefix><match>-events.json
// (default prefix scene-qbasic-, written by `match-frames --target qbasic --ban-every 1`).
// Compares xHex and yHex only (never the decimal text). Prints one JSON line per match and a total.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

let args = process.argv.slice(2);
if (args[0] === '--regen') {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const o = args.indexOf('--out');
  const out = o < 0 ? 'evidence/pb' : args[o + 1];
  const oracle = args[1];
  if (!oracle || oracle.startsWith('--') || (o >= 0 && !out)) {
    console.error('usage: banana-hex.mjs --regen <oracle dir> [--out <dir>]');
    process.exit(2);
  }
  mkdirSync(out, { recursive: true });
  const tsx = join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs'); // no npx: it is npx.cmd on Windows
  const mdir = join(root, 'tools', 'oracle', 'matches');
  for (const f of readdirSync(mdir).filter((n) => n.endsWith('.txt')).sort()) {
    if (!existsSync(join(oracle, `oracle-${f.slice(0, -4)}-events.json`))) continue;
    const r = spawnSync(process.execPath, [tsx, join(root, 'src', 'demo', 'match-frames.ts'), join(mdir, f), '--ban-every', '1', '--target', 'qbasic', '--out', out], { cwd: root, stdio: 'ignore' });
    if (r.status !== 0) {
      console.error(`match-frames failed for ${f}`);
      process.exit(1);
    }
  }
  args = [oracle, out];
}
const [oDir, pDir, prefix = 'scene-qbasic-'] = args;
if (!oDir || !pDir) {
  console.error('usage: banana-hex.mjs <oracle dir> <port dir> [port prefix] | --regen <oracle dir> [--out <dir>]');
  process.exit(2);
}
const load = (f) => {
  const j = JSON.parse(readFileSync(f, 'utf8'));
  return new Map((Array.isArray(j) ? j : j.events).map((e) => [e.frame, e]));
};
const pos = (e) => e.banana ?? e.impact;
const tot = { matches: 0, compared: 0, mismatches: 0, missing: 0 };
for (const f of readdirSync(oDir).filter((n) => /^oracle-.*-events\.json$/.test(n)).sort()) {
  const match = f.slice('oracle-'.length, -'-events.json'.length);
  const o = load(join(oDir, f));
  let p;
  try {
    p = load(join(pDir, `${prefix}${match}-events.json`));
  } catch {
    continue;
  }
  const g = { match, compared: 0, mismatches: 0, missing: 0, first: null };
  for (const [name, e] of o) {
    if (!/-ban-\d+$|-flightend$/.test(name)) continue;
    const q = p.get(name);
    if (!q) {
      g.missing++;
      continue;
    }
    g.compared++;
    const a = pos(e), b = pos(q);
    if (a.xHex !== b.xHex || a.yHex !== b.yHex) {
      g.mismatches++;
      g.first ??= name;
      if (process.env.LIST) console.log(`  ${match} ${name} x ${a.xHex}/${b.xHex} y ${a.yHex}/${b.yHex}`);
    }
  }
  tot.matches++;
  for (const k of ['compared', 'mismatches', 'missing']) tot[k] += g[k];
  console.log(JSON.stringify(g));
}
console.log(JSON.stringify({ total: tot }));
