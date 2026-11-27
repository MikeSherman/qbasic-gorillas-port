import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// tools/campaign/coverage.mjs is a script: run it on a temp moves dir and parse "key: count" lines.
function tally(files: Record<string, string[]>): Record<string, number> {
  const dir = mkdtempSync(join(tmpdir(), 'cov-'));
  for (const [name, lines] of Object.entries(files)) writeFileSync(join(dir, name), lines.join('\n'));
  const out = execFileSync(process.execPath, ['tools/campaign/coverage.mjs', dir], { encoding: 'utf8' });
  const r: Record<string, number> = {};
  for (const l of out.split(/\r?\n/)) {
    const m = l.match(/^(.+): (\d+)$/);
    if (m && m[1] !== undefined) r[m[1]] = Number(m[2]);
  }
  return r;
}

describe('coverage.mjs tallies', () => {
  it('counts fractional seeds, seeds above 2^32, decimal velocities and angle classes', () => {
    const r = tally({
      'cg1.txt': [
        'match cg1', 'gravity 9.5', 'rounds 3',
        'round seed 48889.998493', // fractional
        'throw 45.25 80.5',        // angle .25, decimal velocity
        'throw 90 0',              // angle 90, velocity 0
        'round seed 5000000000',   // above 2^32, integer
        'throw 45.333 1',          // other decimal angle, velocity 1
        'round seed -7',           // negative
        'throw 300 250',           // angle >180, velocity >200
      ],
      'cg2.txt': ['match cg2', 'round seed 0', 'round seed 12', 'throw 120 50'],
      'other.txt': ['match other', 'round seed 1.5'], // not cg*: ignored
    });
    expect(r['games']).toBe(2);
    expect(r['STRESS seeds outside TIMER range 0..86400 (outside the original)']).toBe(2); // 5e9 and -7
    expect(r['seeds fractional (campaign 3)']).toBe(1);
    expect(r['seeds above 2^32 (campaign 3)']).toBe(1);
    expect(r['seeds > 32767']).toBe(2); // 48889.998 and 5e9
    expect(r['seeds negative']).toBe(1);
    expect(r['seeds 0']).toBe(1);
    expect(r['seeds 1..32767']).toBe(1);
    expect(r['throws']).toBe(5);
    expect(r['throws velocity decimal (campaign 3)']).toBe(1);
    expect(r['throws velocity 0']).toBe(1);
    expect(r['throws velocity 1']).toBe(1);
    expect(r['throws velocity >200']).toBe(1);
    expect(r['throws angle .25/.5/.75']).toBe(1);
    expect(r['throws angle other decimal (.333 ...)']).toBe(1);
    expect(r['throws angle 90']).toBe(1);
    expect(r['throws angle 90..180 (excl)']).toBe(1);
    expect(r['throws angle >180']).toBe(1);
    expect(r['games gravity decimal']).toBe(1);
    expect(r['games rounds=3']).toBe(1);
    expect(r['games rounds=default']).toBe(1);
  });
});
