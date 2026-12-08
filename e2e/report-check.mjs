// Reads a Playwright JSON report and prints one line per test: status and the first line of each error.
// usage: node e2e/report-check.mjs <report.json> [mustRegex] [forbidRegex]
// With mustRegex: exit 0 only if at least one test failed, some error matches mustRegex and no error matches
// forbidRegex. This is how a negative control proves it failed on the check it targets and on no other.
/* global process, console */
import { readFileSync } from 'node:fs';

const [file, must, forbid] = process.argv.slice(2);
const report = JSON.parse(readFileSync(file, 'utf8'));
const ANSI = new RegExp(String.fromCharCode(27) + '\\[[0-9;]*m', 'g');
const strip = (s) => s.replace(ANSI, '');
const rows = [];
const walk = (suite, path) => {
  for (const s of suite.suites ?? []) walk(s, [...path, s.title]);
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests ?? []) {
      const r = t.results?.[t.results.length - 1] ?? {};
      const errors = (r.errors ?? []).map((e) => strip(e.message ?? '').split('\n')[0].replace(/^Error: /, ''));
      rows.push({ title: spec.title, status: r.status ?? t.status, errors });
    }
  }
};
walk(report, []);
for (const r of rows) console.log(`${r.status}\t${r.title}\t${r.errors.join(' | ')}`);
if (must) {
  const all = rows.flatMap((r) => r.errors);
  const failed = rows.filter((r) => r.status !== 'passed' && r.status !== 'skipped').length;
  const hit = all.some((e) => new RegExp(must).test(e));
  const bad = forbid ? all.filter((e) => new RegExp(forbid).test(e)) : [];
  console.log(`check: failed tests ${failed}; error matching /${must}/ ${hit ? 'yes' : 'NO'}; errors matching /${forbid ?? ''}/ ${bad.length}`);
  process.exit(failed > 0 && hit && bad.length === 0 ? 0 : 1);
}
