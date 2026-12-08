// One-canvas guard: the production build must carry no test hook. Scans every file under dist/ (run
// `npm run build` first) for the names the browser tests use on the test side only: the negative-control
// switches, the e2e environment variables, the audio probe's window properties and the control frame name.
// If one of them shows up in the shipped page, a test hook has leaked into src/ or index.html.
// usage: node e2e/check-dist-hooks.mjs [dist dir]   (from the repo root; no dependencies)
/* global process, console */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const HOOK_NAMES = ['NEG_CONTROL', 'VITE_NEG_CONTROL', 'ORACLE_DIR', 'PW_BASE', '__ctx', '__osc', 'neg-extra-first'];

const dir = process.argv[2] ?? 'dist';
const files = [];
const walk = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(p);
  }
};
walk(dir);
if (files.length === 0) {
  console.error(`check-dist-hooks: ${dir} is empty; run npm run build first`);
  process.exit(1);
}
const hits = [];
for (const f of files) {
  const text = readFileSync(f, 'latin1'); // byte-for-byte, so binary files (favicon) cannot throw
  for (const name of HOOK_NAMES) if (text.includes(name)) hits.push(`${f}: ${name}`);
}
if (hits.length > 0) {
  console.error(`check-dist-hooks: test-hook names in the production build:\n  ${hits.join('\n  ')}`);
  process.exit(1);
}
console.log(`check-dist-hooks: ${files.length} files in ${dir}, none contains ${HOOK_NAMES.join(', ')}`);
