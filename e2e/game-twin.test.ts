// timerSeed reads local hours; the browser tests run with TZ=UTC, so this test does too (Node reads TZ on every Date use)
process.env.TZ = 'UTC';

import { describe, expect, it } from 'vitest';
import { timerSeed } from '../src/sim/game.ts';
import { runUiMatch } from '../src/demo/ui-frames.ts';
import type { MoveFile } from '../src/demo/match-frames.ts';
import type { RenderTarget } from '../src/sim/target.ts';
import { rgbaHash } from './hash.ts';
import { GAME, type Step } from './games.ts';
import { playScript } from './game-twin.ts';

/** The move file of the script's first match: the round seeds the fixed clock gives, and its throws. */
function firstMatch(target: RenderTarget): MoveFile {
  const seeds: number[] = [];
  const throws: { angle: number; velocity: number }[] = [];
  let now = 0;
  let open = true; // the P key opens round 1 at the clock set before the setup keys
  for (const s of GAME as Step[]) {
    if (s.do === 'clock') now = s.ms;
    if (s.do === 'keys' && s.keys.includes('p') && open) {
      seeds.push(timerSeed(new Date(now), target));
      open = false;
    }
    if (s.do === 'throw') {
      throws.push({ angle: s.angle, velocity: s.velocity });
      if (s.ends === 'round') seeds.push(timerSeed(new Date(now), target)); // the next round reads the clock at this Enter
      if (s.ends === 'match') break;
    }
  }
  return { match: 'games_m1', seeds, throws, gravity: undefined, name1: 'Alice', name2: 'Bob', rounds: seeds.length, stress: [] };
}

describe('the full-game browser expectations (e2e/game-twin.ts) are the page Flow the gates check', () => {
  for (const target of ['qbasic', 'qb64'] as RenderTarget[]) {
    it(`${target}: every board picture of match 1's flights is the ui-frames frame of the same name`, () => {
      const segs = playScript(GAME, target);
      const mf = firstMatch(target);
      expect(mf.seeds).toHaveLength(2);
      expect(mf.seeds[0]).not.toBe(mf.seeds[1]); // the second round has its own seed, from the clock moved before it
      const ui = new Map(runUiMatch(mf, target, { top: true }).map((f) => [f.name, rgbaHash(f.attrs)]));
      const flights = segs.filter((s) => s.kind === 'throw' && s.label.startsWith('match 1 '));
      expect(flights).toHaveLength(mf.throws.length);
      let n = 0;
      for (const f of flights) {
        for (const p of f.pictures) {
          const frame = p.name.replace(/^(fly|sleep) /, '');
          expect(ui.get(frame), `${f.label}: ${p.name}`).toBe(p.hash);
          n++;
        }
      }
      expect(n).toBeGreaterThan(50);
      // round 2 opens on the board ui-frames draws for the second seed (the canvas adds the Angle prompt)
      expect(flights[1]!.next!.name).toBe('aim r2-open');
    });
  }

  it('a throw that does not end as the script says is refused', () => {
    const wrong = GAME.map((s): Step => (s.do === 'throw' && s.ends === 'round' ? { do: 'throw', label: s.label, angle: s.angle, velocity: s.velocity } : s));
    expect(() => playScript(wrong, 'qbasic')).toThrow(/ends round, the script says nothing/);
  });
});
