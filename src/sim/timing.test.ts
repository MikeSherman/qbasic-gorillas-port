import { describe, it, expect } from 'vitest';
import { FAST_PLAYBACK_SPEED, newPlayState, parsePlay, playWaitSeconds, restSeconds, TICK_SECONDS } from './timing.ts';

describe('Rest (GORILLA.BAS 2079-2089)', () => {
  it('rounds up to whole 18.2 Hz ticks', () => {
    expect(TICK_SECONDS).toBeCloseTo(0.054925, 6);
    expect(restSeconds(0.02)).toBeCloseTo(0.054925, 5); // banana step, 1941
    expect(restSeconds(0.005)).toBeCloseTo(0.054925, 5); // explosion contract, 567
    expect(restSeconds(0.1)).toBeCloseTo(0.10985, 5); // throw, 1875: 1.82 ticks -> 2
    expect(restSeconds(0.2)).toBeCloseTo(0.2197, 4); // dance, 2289: 3.64 ticks -> 4
  });
  it('an exact tick multiple waits one more tick (strict >)', () => {
    expect(restSeconds(TICK_SECONDS * 2)).toBeCloseTo(TICK_SECONDS * 3, 9);
  });
});

describe('PLAY duration', () => {
  it('dance string MF O0 L32 EFGEFDC is 7 x 62.5 ms and blocks (2287)', () => {
    const p = parsePlay('MFO0L32EFGEFDC');
    expect(p).toMatchObject({ seconds: 0.4375, background: false });
    expect(p.events).toHaveLength(7);
    expect(p.events[0]!.freq).toBeCloseTo(82.407, 2); // E, O0 (audio.cpp:1343)
    expect(p.events[0]!.soundSeconds).toBeCloseTo(0.0546875, 9); // MN: 7/8 of 62.5 ms
    // state carries over like QB64's statics: T160 from an earlier call shortens the next tune
    const st = newPlayState();
    parsePlay('T160', st);
    expect(parsePlay('MFO0L32EFGEFDC', st).seconds).toBeCloseTo(0.328125, 9);
    expect(playWaitSeconds('MFO0L32EFGEFDC')).toBe(0.4375);
  });
  it('MB strings do not block (547, 963, 1873)', () => {
    expect(playWaitSeconds('MBO0L32EFGEFDC')).toBe(0);
    expect(playWaitSeconds('MBo0L32A-L64CL16BL64A+')).toBe(0);
    expect(parsePlay('MBo0L32A-L64CL16BL64A+').seconds).toBeCloseTo(0.0625 + 0.03125 + 0.125 + 0.03125, 9);
  });
  it('tempo, dots, rests and modes', () => {
    expect(parsePlay('T240L4C').seconds).toBe(0.25);
    expect(parsePlay('C.').seconds).toBe(0.75); // L4 at T120 = 0.5 s, dotted 1.5x
    expect(parsePlay('C..').seconds).toBe(0.875);
    expect(parsePlay('P2').seconds).toBe(1);
    expect(parsePlay('L16N0').seconds).toBe(0.125); // N0 rest of current L
    expect(parsePlay('MLC').seconds).toBe(parsePlay('MSC').seconds);
    expect(parsePlay('T160O0L32EFGEFDC').seconds).toBeCloseTo(0.328125, 9); // intro dance, 1331
  });
  it('intro tunes run in the background: Intro PLAYs MB (1391) before GorillaIntro, and MB persists until MF', () => {
    const st = newPlayState();
    expect(parsePlay('MBT160O1L8CDEDCDL4ECC', st).background).toBe(true); // 1391, first PLAY of the program
    for (const s of ['t120o1l16b9n0baan0bn0bn0baaan0b9n0baan0b', 'T160O0L32EFGEFDC']) {
      const p = parsePlay(s, st); // 1289, 1331
      expect(p.background).toBe(true);
      expect(p.events.length).toBeGreaterThan(0);
    }
    expect(FAST_PLAYBACK_SPEED * 0.02).toBeCloseTo(TICK_SECONDS, 12); // 20 ms step
  });
  it('rejects bad input', () => {
    expect(() => parsePlay('C65')).toThrow(RangeError);
    expect(() => parsePlay('Z')).toThrow(RangeError);
  });
});
