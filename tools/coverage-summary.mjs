// Prints the src/ coverage totals of `npm run test:coverage` (coverage/coverage-summary.json) as a Markdown
// table. CI appends it to the job summary. Report only: there is no threshold and the exit code is 0
// whenever the summary file exists.
// usage: node tools/coverage-summary.mjs [coverage/coverage-summary.json]
/* global process, console */
import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? 'coverage/coverage-summary.json';
const total = JSON.parse(readFileSync(file, 'utf8')).total;
const row = (label, m) => `| ${label} | ${m.pct}% | ${m.covered} of ${m.total} |`;
console.log(
  [
    '### Unit-test coverage of src/ (vitest, V8; no threshold)',
    '',
    '| measure | covered | count |',
    '|---|---|---|',
    row('lines', total.lines),
    row('branches', total.branches),
    row('functions', total.functions),
    row('statements', total.statements),
    '',
    'The full HTML report is in the coverage artifact of this run.',
  ].join('\n'),
);
