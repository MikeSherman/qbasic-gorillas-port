import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseMoveFile } from '../demo/match-frames.ts';
import { frameTimes, LiveMatch, type Playback } from './live-match.ts';
import { TICK_SECONDS } from '../sim/timing.ts';

function play(file: string): Playback[] {
  const mf = parseMoveFile(readFileSync(`${process.cwd()}/${file}`, 'utf8'));
  const live = new LiveMatch(mf.seeds[0]!, { rounds: mf.seeds.length, roundSeed: (r) => mf.seeds[r - 1]! });
  return mf.throws.map((m) => live.throwShot(m.angle, m.velocity));
}

const FILE = 'tools/oracle/matches/c_hit_round2.txt';
const wait = (pb: Playback, name: string): number => pb.frames.find((f) => f.name === name)!.waitBefore;

describe('original pacing schedule (GORILLA.BAS Rest/PLAY)', () => {
  const pbs = play(FILE);
  const hit = pbs.find((p) => p.hit)!;

  it('throw: armsdown follows Rest .1 (1875), first banana one tick after (1941)', () => {
    const pb = pbs[0]!;
    expect(wait(pb, 'pose')).toBe(0);
    expect(wait(pb, 'armsdown')).toBeCloseTo(2 * TICK_SECONDS, 9);
    expect(wait(pb, 'ban-000')).toBeCloseTo(TICK_SECONDS, 9);
  });

  it('every banana frame is one tick (54.9 ms) after the previous step', () => {
    for (const f of pbs[0]!.frames.filter((x) => x.name.startsWith('ban-')).slice(1)) expect(f.waitBefore % TICK_SECONDS < 1e-9 || TICK_SECONDS - (f.waitBefore % TICK_SECONDS) < 1e-9).toBe(true);
  });

  it('explosion contract steps wait one tick each (567)', () => {
    const pb = play('tools/oracle/matches/a_crater.txt').find((p) => p.frames.some((f) => f.name === 'exp-c14'))!;
    expect(wait(pb, 'exp-c13')).toBeCloseTo(TICK_SECONDS, 9);
    expect(wait(pb, 'exp-e01')).toBeCloseTo(0, 9); // expansion has no Rest
  });

  it('dance: each pose follows PLAY 0.4375 s + Rest .2 (2287-2295)', () => {
    const per = 0.4375 + 4 * TICK_SECONDS; // 0.6572
    expect(per).toBeCloseTo(0.4375 + 0.2197, 3);
    expect(wait(hit, 'dance-1R')).toBeCloseTo(per, 9);
    expect(wait(hit, 'dance-4L')).toBeCloseTo(per, 9);
    expect(wait(hit, 'final')).toBeCloseTo(per, 9);
    expect(hit.tailWait).toBe(1); // SLEEP 1, 1785
  });

  it('speed changes only timing: frames and journal untouched, times scale', () => {
    const a = frameTimes(hit, 1);
    const b = frameTimes(hit, 4);
    b.at.forEach((t, i) => expect(t * 4).toBeCloseTo(a.at[i]!, 9));
    expect(b.end * 4).toBeCloseTo(a.end, 9);
    const again = play(FILE).find((p) => p.hit)!;
    expect(again.journal).toEqual(hit.journal);
    expect(again.frames.map((f) => [f.name, f.upto])).toEqual(hit.frames.map((f) => [f.name, f.upto]));
  });
});
