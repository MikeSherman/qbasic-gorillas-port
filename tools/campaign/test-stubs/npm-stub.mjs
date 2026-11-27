/* global process */
// Stand-in for `npm.cmd run <script> -- ...` in the run-campaign.ps1 Pester tests (run-campaign.Tests.ps1).
// Root = the fake repo root (parent of bin/). Behaviour per game comes from <root>/scenario.json; every call is logged
// to <root>/calls.log as one line: npm <script> <args...>.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const sc = JSON.parse(readFileSync(join(root, 'scenario.json'), 'utf8'));
const argv = process.argv.slice(2);
const script = argv[1];
const rest = argv.slice(argv.indexOf('--') + 1);
appendFileSync(join(root, 'calls.log'), `npm ${script} ${rest.join(' ')}\n`);
const opt = (k) => rest[rest.indexOf(k) + 1];

if (script === 'gen-matches') {
  const out = opt('--out');
  mkdirSync(out, { recursive: true });
  for (const g of sc.games) writeFileSync(join(out, `${g}.txt`), `match ${g}\n`);
  process.exit(0);
}
if (script === 'match-frames') {
  const name = rest[0].replace(/^.*[\\/]/, '').replace(/\.txt$/, '');
  process.exit(sc.matchFrames?.[name] ?? 0);
}
if (script === 'compare-match') {
  const name = rest[0];
  const target = opt('--target');
  const c = sc.compare?.[name] ?? { exit: 0, json: 'ok' };
  const suf = target === 'qbasic' ? '-qbasic' : '';
  const file = join(root, 'evidence', 'compare', `match${suf}-${name}.json`);
  const dup = c.json === 'duplicate';
  const res = {
    match: name,
    failures: c.json === 'ok' ? 0 : 1,
    frames: [{ frame: 'r1-open', status: 'ok' }, { frame: 'r1-t1-ban01', status: 'ok' }],
    firstDivergingFrame: null,
    events: dup
      ? { checked: true, mismatches: [{ frame: 'r1-open', field: '(duplicate)', oracle: 'duplicate', port: 'ok' }], first: { frame: 'r1-open', field: '(duplicate)' } }
      : { checked: true, mismatches: [] },
  };
  if (c.json !== 'none') writeFileSync(file, JSON.stringify(res));
  process.exit(c.exit);
}
process.exit(0);
