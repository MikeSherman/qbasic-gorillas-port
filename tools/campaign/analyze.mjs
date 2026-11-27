/* global process, console */
// Classify the event mismatches of diverged campaign matches (run after run-campaign.ps1, from the repo root).
//   node tools/campaign/analyze.mjs <campaign dir>...      e.g. evidence/campaign/1 evidence/campaign/2
// Reads <dir>/<match>.compare.json (kept for diverged matches) and evidence/scene-<match>-events.json for wind/player.
// For every banana/impact mismatch: ULP distance of x and y (DOUBLE bits), wind sign, thrower, round, step.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const bits = (hex) => BigInt('0x' + hex.match(/../g).reverse().join(''));
const ulp = (a, b) => { const d = bits(a) - bits(b); return Number(d < 0n ? -d : d); };

const stats = { matches: 0, ulpOnly: 0, bigger: 0, pixel: 0, firstUlp: {}, byWind: { neg: 0, pos: 0, zero: 0 }, byPlayer: { 1: 0, 2: 0 }, byRound: {} };
const rows = [];
for (const dir of process.argv.slice(2)) {
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.compare.json'))) {
    const r = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    stats.matches++;
    const ev = existsSync(join('evidence', `scene-${r.match}-events.json`)) ? JSON.parse(readFileSync(join('evidence', `scene-${r.match}-events.json`), 'utf8')) : [];
    const first = r.events.mismatches[0];
    let maxUlp = 0;
    for (const m of r.events.mismatches) {
      const o = m.oracle, p = m.port;
      if (o && p && o.xHex && p.xHex) maxUlp = Math.max(maxUlp, ulp(o.xHex, p.xHex), ulp(o.yHex, p.yHex));
      else if (o?.impact && p?.impact) maxUlp = Math.max(maxUlp, ulp(o.impact.xHex, p.impact.xHex), ulp(o.impact.yHex, p.impact.yHex));
      else maxUlp = Math.max(maxUlp, 1e9);
    }
    const pix = r.frames.filter((x) => x.status !== 'ok').length;
    if (pix) stats.pixel++;
    else if (maxUlp <= 4) stats.ulpOnly++;
    else stats.bigger++;
    const e = first && ev.find((x) => x.frame === first.frame);
    if (e) {
      stats.byWind[e.wind < 0 ? 'neg' : e.wind > 0 ? 'pos' : 'zero']++;
      stats.byPlayer[e.player] = (stats.byPlayer[e.player] ?? 0) + 1;
      stats.byRound[e.round] = (stats.byRound[e.round] ?? 0) + 1;
    }
    rows.push({ match: r.match, pixelFrames: pix, firstDiffFrame: r.firstDivergingFrame, mismatches: r.events.mismatches.length, maxUlp, first: first?.frame, wind: e?.wind, player: e?.player, round: e?.round });
  }
}
console.log(JSON.stringify(stats));
for (const r of rows) console.log(JSON.stringify(r));
