import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseMoveFile } from '../demo/match-frames.ts';
import { frameTimes, LiveMatch, playTimes, type Playback } from './live-match.ts';
import { TICK_SECONDS } from '../sim/timing.ts';
import { scheduleCall } from '../audio/scheduler.ts';

function play(file: string): Playback[] {
  const mf = parseMoveFile(readFileSync(`${process.cwd()}/${file}`, 'utf8'));
  const live = new LiveMatch(mf.seeds[0]!, { rounds: mf.seeds.length, roundSeed: (r) => mf.seeds[r - 1]! });
  return mf.throws.map((m) => live.throwShot(m.angle, m.velocity));
}

describe('PLAY call sites of a throw (GORILLA.BAS 1873, 547, 963, 2287, 2293)', () => {
  const pbs = play('tools/oracle/matches/c_hit_round2.txt');
  const hit = pbs.find((p) => p.hit)!;

  it('the throw sound starts with the throw and does not block (MB, 1873)', () => {
    const first = playTimes(pbs[0]!)[0]!;
    expect(first.start).toBe(0);
    expect(first.call.background).toBe(true);
    expect(first.call.events).toHaveLength(4); // A-, C, B, A+
  });

  it('a hit plays explosion, gorilla explosion, then 8 dance tunes spaced 0.4375 s + Rest .2', () => {
    const calls = playTimes(hit);
    const fg = calls.filter((c) => !c.call.background);
    expect(fg).toHaveLength(8);
    const per = 0.4375 + 4 * TICK_SECONDS;
    fg.slice(1).forEach((c, i) => expect(c.start - fg[i]!.start).toBeCloseTo(per, 9));
    expect(calls.filter((c) => c.call.background).length).toBeGreaterThanOrEqual(2); // throw sound + gorilla explosion (963)
    // the first dance tune begins when its pose frame is shown minus nothing: it starts at the end of the previous wait
    const pose = frameTimes(hit).at[hit.frames.findIndex((f) => f.name === 'dance-1L')]!;
    expect(fg[0]!.start).toBeCloseTo(pose, 9);
  });

  it('sound scheduling follows the wait schedule: the queue never overruns the dance', () => {
    let qe = 0;
    for (const c of playTimes(hit)) qe = scheduleCall(c.call, c.start, qe).queueEnd;
    expect(qe).toBeLessThanOrEqual(frameTimes(hit).end + 1e-9 + 1); // last tune ends within the round-end SLEEP
  });
});
