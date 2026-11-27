/* global process, console */
// Count banana and flight-end impact bit mismatches between two directories of events files.
//   node tools/campaign/banana-hex.mjs <oracle dir> <port dir> [port prefix]
// oracle files: oracle-<match>-events.json (real QBasic); port files: <prefix><match>-events.json
// (default prefix scene-qbasic-, written by `match-frames --target qbasic --ban-every 1`).
// Compares xHex and yHex only (never the decimal text). Prints one JSON line per match and a total.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [oDir, pDir, prefix = 'scene-qbasic-'] = process.argv.slice(2);
if (!oDir || !pDir) {
  console.error('usage: banana-hex.mjs <oracle dir> <port dir> [port prefix]');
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
