/* global process, console */
// Edge-coverage tally of generated move files (campaign 2).
//   node tools/campaign/coverage.mjs <moves dir>...      e.g. evidence/campaign/11/moves evidence/campaign/12/moves
// Counts games and throws per feature from the move files only (no oracle needed).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const c = {};
const bump = (k, n = 1) => { c[k] = (c[k] ?? 0) + n; };
let games = 0;
for (const dir of process.argv.slice(2)) {
  for (const f of readdirSync(dir).filter((n) => n.startsWith('cg') && n.endsWith('.txt'))) {
    games++;
    let rounds = 0;
    for (const raw of readFileSync(join(dir, f), 'utf8').split(/\r?\n/)) {
      const l = raw.replace(/#.*/, '').trim();
      let m;
      if ((m = l.match(/^gravity\s+(\S+)$/))) {
        const g = Number(m[1]);
        bump(g < 1 ? 'games gravity <1' : g < 9.8 ? 'games gravity 1..9.8' : g <= 20 ? 'games gravity >9.8..20' : 'games gravity >20');
        if (!Number.isInteger(g)) bump('games gravity decimal');
      } else if ((m = l.match(/^name([12])\s+(.*)$/))) {
        bump('names custom');
        if (m[2].length > 10) bump('names longer than 10 (cut)');
      } else if ((m = l.match(/^rounds\s+(\d+)$/))) rounds = Number(m[1]);
      else if ((m = l.match(/^round seed\s+(-?\d+(?:\.\d+)?)$/))) {
        const s = Number(m[1]);
        bump(s === 0 ? 'seeds 0' : s < 0 ? 'seeds negative' : s > 32767 ? 'seeds > 32767' : 'seeds 1..32767');
        if (!Number.isInteger(s)) bump('seeds fractional (campaign 3)');
        if (s > 2 ** 32) bump('seeds above 2^32 (campaign 3)');
        if (s < 0 || s >= 86400) bump('STRESS seeds outside TIMER range 0..86400 (outside the original)');
      } else if ((m = l.match(/^throw\s+(\S+)\s+(\S+)$/))) {
        const a = Number(m[1]);
        const v = Number(m[2]);
        bump('throws');
        if (!Number.isInteger(a)) bump(Math.abs(a * 4 - Math.round(a * 4)) < 1e-9 ? 'throws angle .25/.5/.75' : 'throws angle other decimal (.333 ...)');
        for (const k of [0, 90, 180, 270, 360]) if (a === k) bump(`throws angle ${k}`);
        if (a > 90 && a < 180) bump('throws angle 90..180 (excl)');
        if (a > 180) bump('throws angle >180');
        if (!Number.isInteger(v)) bump('throws velocity decimal (campaign 3)');
        if (v === 0) bump('throws velocity 0');
        if (v === 1) bump('throws velocity 1');
        if (v > 200) bump('throws velocity >200');
        if (v > 360) bump('STRESS throws velocity >360 (outside the original: GetNum# rejects > 360)');
      }
    }
    bump(`games rounds=${rounds || 'default'}`);
  }
}
console.log(`games: ${games}`);
for (const k of Object.keys(c).sort()) console.log(`${k}: ${c[k]}`);
