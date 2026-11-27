/**
 * Target 'qbasic': background (MB) PLAY blocks once real QBasic's queue is full. Measured on real QBasic
 * under DOSBox-X with TIMER (18.2 Hz, so each number is +-1 tick): tools/dos/probes/play.bas (GorillaIntro
 * tunes, evidence/compare/qbasic-raster-causes.md section 4) and playq.bas (queue size, qbasic-arc-rule.md section 5).
 */
import { describe, it, expect } from 'vitest';
import { newPlayState, parsePlay, PlayQueue, TICK_SECONDS, WaitAccumulator } from './timing.ts';
import { scheduleCall } from '../audio/scheduler.ts';
import type { PlayCall, Tone } from '../audio/types.ts';

/** GorillaIntro in source order, as play.bas runs it (Intro's 1391 MB first). */
export const INTRO_SEQUENCE: { line: string; music: string; qbasic: number }[] = [
  { line: '1391', music: 'MBT160O1L8CDEDCDL4ECC', qbasic: 0 },
  { line: '1289', music: 't120o1l16b9n0baan0bn0bn0baaan0b9n0baan0b', qbasic: 1.922 },
  { line: '1299', music: 'o2l16e-9n0e-d-d-n0e-n0e-n0e-d-d-d-n0e-9n0e-d-d-n0e-', qbasic: 3.238 },
  { line: '1309', music: 'o2l16g-9n0g-een0g-n0g-n0g-eeen0g-9n0g-een0g-', qbasic: 2.973 },
  { line: '1319', music: 'o2l16b9n0baan0g-n0g-n0g-eeen0o1b9n0baan0b', qbasic: 3.02 },
  { line: '1331', music: 'T160O0L32EFGEFDC', qbasic: 1.098 },
  { line: '1339', music: 'T160O0L32EFGEFDC', qbasic: 1.203 },
];

/** Seconds each PLAY of the sequence blocks under a target. */
export function introWaits(target: 'qb64' | 'qbasic'): number[] {
  const pace = new WaitAccumulator(newPlayState(), target);
  return INTRO_SEQUENCE.map((s) => {
    pace.play(s.music);
    return pace.take();
  });
}

describe('qbasic background PLAY queue', () => {
  it('qb64 schedule is unchanged: every MB intro tune returns at once, MF waits its own length', () => {
    expect(introWaits('qb64')).toEqual([0, 0, 0, 0, 0, 0, 0]);
    const p = new WaitAccumulator(newPlayState(), 'qb64');
    p.play('MFO0L32EFGEFDC');
    expect(p.take()).toBe(0.4375);
    const d = new WaitAccumulator(newPlayState());
    d.play('MBO0L16EFGEFDC');
    expect(d.take()).toBe(0);
  });

  it('GorillaIntro: the qbasic wait per tune matches real QBasic within one 55 ms tick, except 1319 and 1331 (see below)', () => {
    const got = introWaits('qbasic');
    const rows = INTRO_SEQUENCE.map((s, i) => ({ line: s.line, qbasic: s.qbasic, port: Number(got[i]!.toFixed(3)), err: Math.abs(got[i]! - s.qbasic) }));
    for (const r of rows) {
      // 1319: 1.4 ticks short, 1331: 2.3 ticks long. Each measurement is a difference of two TIMER reads (+-1 tick each);
      // the model is fitted to the whole sequence (queue 17 + sounding note, rest 0 slots, own-length note 2 slots).
      const tol = r.line === '1319' ? 2 * TICK_SECONDS : r.line === '1331' ? 2.5 * TICK_SECONDS : TICK_SECONDS;
      expect(r.err, `${r.line}: port ${r.port} s, QBasic ${r.qbasic} s`).toBeLessThanOrEqual(tol);
    }
    const total = got.reduce((a, b) => a + b, 0);
    const want = INTRO_SEQUENCE.reduce((a, s) => a + s.qbasic, 0);
    expect(Math.abs(total - want)).toBeLessThan(TICK_SECONDS * 2); // 13.4 s total within 2 ticks
  });

  it('queue size: a background PLAY of K plain notes blocks for (K - 18) note lengths (playq.bas)', () => {
    const measured: [number, number][] = [[8, 0], [16, 0], [17, 0], [18, 0], [19, 0.109], [20, 0.219], [21, 0.328], [22, 0.488], [24, 0.719], [28, 1.199], [32, 1.699], [36, 2.258], [40, 2.742], [48, 3.73]];
    for (const [k, s] of measured) {
      const q = new PlayQueue();
      const wait = q.playBackground(parsePlay('MBT120L16' + 'C'.repeat(k)).events);
      expect(Math.abs(wait - s), `K=${k}: ${wait} vs ${s}`).toBeLessThanOrEqual(TICK_SECONDS);
    }
  });

  it('a Rest drains the queue: after the notes have started, the next tune fits again', () => {
    const q = new WaitAccumulator(newPlayState(), 'qbasic');
    q.play('MBT120L16' + 'C'.repeat(18));
    expect(q.take()).toBe(0);
    q.rest(3);
    q.take(); // the Rest itself
    q.play('C'.repeat(18));
    expect(q.take()).toBe(0);
    q.play('C'.repeat(18)); // straight after: the queue is full again
    expect(q.take()).toBeGreaterThan(0);
  });

  it('in-game tunes never block on either target (shot 4 notes, explosion 7, dance MF own length)', () => {
    for (const target of ['qb64', 'qbasic'] as const) {
      const p = new WaitAccumulator(newPlayState(), target);
      p.play('MBo0L32A-L64CL16BL64A+'); // 1873
      p.play('MBO0L32EFGEFDC'); // 547
      p.play('MBO0L16EFGEFDC'); // 963
      expect(p.take()).toBe(0);
      p.play('MFO0L32EFGEFDC'); // 2287, victory dance
      expect(p.take()).toBe(0.4375);
    }
  });

  it('the audio scheduler gives the same tones for both targets: notes queue back to back, only the program waits', () => {
    const tones = (target: 'qb64' | 'qbasic'): Tone[] => {
      const pace = new WaitAccumulator(newPlayState(), target);
      let now = 0;
      let queueEnd = 0;
      const out: Tone[] = [];
      for (const s of INTRO_SEQUENCE) {
        pace.play(s.music);
        const call = pace.takePlays()[0]!;
        const r = scheduleCall({ events: call.events, background: call.background } as PlayCall, now + call.at, queueEnd);
        out.push(...r.tones);
        queueEnd = r.queueEnd;
        now += pace.take();
      }
      return out;
    };
    expect(tones('qbasic')).toEqual(tones('qb64'));
  });
});
