/* global process, console */
// Summary helper for run-campaign.ps1 (node, no dependencies).
//   node summarize.mjs row <match-json> <status>   one JSON row on stdout, from evidence/compare/match-<name>.json
//   node summarize.mjs table <summary.jsonl>       markdown table on stdout
import { readFileSync } from 'node:fs';

const [mode, file, status] = process.argv.slice(2);

if (mode === 'row') {
  const r = JSON.parse(readFileSync(file, 'utf8'));
  const count = (s) => r.frames.filter((f) => f.status === s).length;
  const em = r.events.checked ? r.events.mismatches.length : null;
  const firstEvent = r.events.first ? `${r.events.first.frame} ${r.events.first.field}` : null;
  console.log(JSON.stringify({
    match: r.match,
    status: status ?? (r.failures === 0 ? 'ok' : 'diverged'),
    frames: r.frames.length,
    zeroPx: count('ok'),
    diffFrames: count('diff'),
    missingOracle: count('missing-oracle'),
    missingPort: count('missing-port'),
    firstDiverging: r.firstDivergingFrame,
    eventMismatches: em,
    firstEvent,
  }));
} else if (mode === 'table') {
  const rows = readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
  const out = ['| match | status | frames | frames at 0 px | diff / missing-oracle / missing-port | first diverging frame | event mismatches (first) | note |', '|---|---|---|---|---|---|---|---|'];
  for (const r of rows) {
    out.push(`| ${r.match} | ${r.status} | ${r.frames ?? ''} | ${r.zeroPx ?? ''} | ${r.diffFrames ?? ''} / ${r.missingOracle ?? ''} / ${r.missingPort ?? ''} | ${r.firstDiverging ?? ''} | ${r.eventMismatches ?? ''}${r.firstEvent ? ` (${r.firstEvent})` : ''} | ${r.note ?? ''} |`);
  }
  const ok = rows.filter((r) => r.status === 'ok').length;
  const sum = (k) => rows.reduce((a, r) => a + (r[k] ?? 0), 0);
  const stress = rows.filter((r) => r.stress).length;
  out.push('', `${rows.length} matches, ${ok} identical, ${rows.length - ok} not (stress games, outside the original's input range: ${stress}). Frames compared: ${sum('frames')}, at 0 px: ${sum('zeroPx')}.`);
  console.log(out.join('\n'));
} else {
  console.error('usage: summarize.mjs row <match-json> [status] | table <summary.jsonl>');
  process.exit(2);
}
