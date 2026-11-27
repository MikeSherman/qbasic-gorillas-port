/* global process, console */
// Write the pinned real-QBasic banana hex fixture from stored oracle events (never from port output).
//   node tools/campaign/banana-fixture.mjs <oracle dir> <out file> <match>...
// Lines: <match> <frame> <xHex> <yHex>, for every -ban-N and -flightend event.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, out, ...matches] = process.argv.slice(2);
const lines = ['# real QBasic 1.1 (DOSBox-X) xHex yHex of banana and flight-end impact events; made by tools/campaign/banana-fixture.mjs'];
for (const m of matches) {
  const j = JSON.parse(readFileSync(join(dir, `oracle-${m}-events.json`), 'utf8'));
  for (const e of Array.isArray(j) ? j : j.events) {
    if (!/-ban-\d+$|-flightend$/.test(e.frame)) continue;
    const p = e.banana ?? e.impact;
    lines.push(`${m} ${e.frame} ${p.xHex} ${p.yHex}`);
  }
}
writeFileSync(out, lines.join('\n') + '\n');
console.log(`${lines.length - 1} lines`);
