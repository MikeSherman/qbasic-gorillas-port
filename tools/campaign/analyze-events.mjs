/* global process, console */
// Classify the event mismatches of a qbasic-target campaign (the real-QBasic banana uses the SINGLE constant .1, the port the double 0.1).
//   node tools/campaign/analyze-events.mjs <campaign dir>...   e.g. evidence/campaign/qbasic-111
// Reads <dir>/<match>.compare.json (kept for every game that is not fully identical). Prints one JSON line per game and a total:
//   pixelFrames  frames that differ at pixel level
//   bananaMax    largest |x| or |y| difference over banana mismatches (decimal pixels)
//   impactMax    same for flight-end impact coordinates
//   other        mismatches that are neither a banana nor an impact x/y difference (listed in otherList, first 5)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const num = (v) => typeof v === 'number';
const tot = { games: 0, identical: 0, pixelGames: 0, pixelFrames: 0, bananaMismatches: 0, impactMismatches: 0, other: 0, bananaMax: 0, impactMax: 0 };
for (const dir of process.argv.slice(2)) {
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.compare.json')).sort()) {
    const r = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    const g = { match: r.match, frames: r.frames.length, pixelFrames: r.frames.filter((x) => x.status !== 'ok').length, mismatches: r.events.mismatches.length, bananaMax: 0, impactMax: 0, other: 0, otherList: [] };
    for (const m of r.events.mismatches) {
      const o = m.oracle, p = m.port;
      if (m.field === 'banana' && o && p && num(o.x) && num(p.x)) {
        g.bananaMax = Math.max(g.bananaMax, Math.abs(o.x - p.x), Math.abs(o.y - p.y));
        tot.bananaMismatches++;
      } else if (m.field === 'impact' && o && p && num(o.x) && num(p.x)) {
        g.impactMax = Math.max(g.impactMax, Math.abs(o.x - p.x), Math.abs(o.y - p.y));
        tot.impactMismatches++;
      } else {
        g.other++;
        tot.other++;
        if (g.otherList.length < 5) g.otherList.push({ frame: m.frame, field: m.field, oracle: o, port: p });
      }
    }
    tot.games++;
    if (g.pixelFrames) { tot.pixelGames++; tot.pixelFrames += g.pixelFrames; }
    if (!g.pixelFrames && !g.mismatches) tot.identical++;
    tot.bananaMax = Math.max(tot.bananaMax, g.bananaMax);
    tot.impactMax = Math.max(tot.impactMax, g.impactMax);
    console.log(JSON.stringify(g));
  }
}
console.log(JSON.stringify({ total: tot }));

