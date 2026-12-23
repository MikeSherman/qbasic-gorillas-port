// Oracle determinism check: capture seed 2024 twice and seed 7 once, print the hashes. Exits 1 if the 2024 repeat is not
// identical or seed 7 does not match 2024 (it does not compare the port to the oracle). Node port of verify.ps1.
// Usage: node tools/oracle/verify.mjs [--qb64 <qb64>] [--source <original GORILLA.BAS>]
/* global process, console */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { repoRoot } from '../lib/paths.mjs';
import { capture } from './capture.mjs';
import { cli, isMain, oracleDir } from './oracle-common.mjs';
import path from 'node:path';

const hash = (f) => createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 16);

/** @returns {Promise<{ok: boolean, lines: string[]}>} `capture` is injectable for tests. */
export async function verify({ root = repoRoot(), captureFn = capture, ...opts } = {}) {
  const o = oracleDir(root);
  const shot = async (seed) => {
    await captureFn({ seed, root, sideBySide: false, ...opts });
    return { png: hash(path.join(o, `oracle-${seed}.png`)), attr: hash(path.join(o, `oracle-${seed}.attr`)), json: hash(path.join(o, `oracle-${seed}.json`)) };
  };
  const a = await shot(2024);
  const b = await shot(2024);
  const c = await shot(7);
  const identical = a.png === b.png && a.attr === b.attr && a.json === b.json;
  const differs = c.attr !== a.attr;
  const png = readFileSync(path.join(o, 'oracle-2024.png'));
  const attr = readFileSync(path.join(o, 'oracle-2024.attr'));
  const pal = readFileSync(path.join(o, 'oracle-2024.pal'));
  const counts = new Map();
  for (const v of attr) counts.set(v, (counts.get(v) ?? 0) + 1);
  const lines = [
    `2024 run1 png/attr/json: ${a.png} ${a.attr} ${a.json}`,
    `2024 run2 png/attr/json: ${b.png} ${b.attr} ${b.json}`,
    `identical: ${identical}`,
    `7 png/attr: ${c.png} ${c.attr}`,
    `differs from 2024: ${differs}`,
    `size: ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`,
    `attr bytes: ${attr.length}`,
    `attr histogram: ${[...counts].sort((x, y) => x[0] - y[0]).map(([k, n]) => `${k}=${n}`).join(' ')}`,
    `palette (attr: R,G,B): ${Array.from({ length: 16 }, (_, i) => `${i}:${pal[3 * i]},${pal[3 * i + 1]},${pal[3 * i + 2]}`).join(' ')}`,
    `json7: ${readFileSync(path.join(o, 'oracle-7.json'), 'utf8').trim()}`,
  ];
  if (!identical || !differs) lines.push(`verify FAILED: repeat identical=${identical}, seed 7 differs=${differs}`);
  return { ok: identical && differs, lines };
}

if (isMain(import.meta.url)) {
  await cli(async () => {
    const { values } = parseArgs({ options: { qb64: { type: 'string' }, source: { type: 'string' } } });
    const r = await verify({ qb64: values.qb64, source: values.source });
    console.log(r.lines.join('\n'));
    if (!r.ok) process.exit(1);
  });
}
