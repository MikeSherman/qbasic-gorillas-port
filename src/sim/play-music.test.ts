import { describe, it, expect } from 'vitest';
import { createPlayState, parsePlayEvents } from './play-music.ts';

const hz = (s: string): number[] => parsePlayEvents(s).map((e) => e.frequency);

describe('PLAY note events (QB64 sub_play)', () => {
  it('frequency = 440 * 2^(n/12), n = semitone + (O-2)*12 - 9', () => {
    expect(hz('O2A')[0]).toBeCloseTo(440, 9);
    expect(hz('O3A')[0]).toBeCloseTo(880, 9);
    expect(hz('C')[0]).toBeCloseTo(1046.5023, 3); // default O4
    expect(hz('O2C')[0]).toBeCloseTo(261.6256, 3);
    expect(hz('O2A#')[0]).toBeCloseTo(466.1638, 3);
    expect(hz('O2A+')[0]).toBeCloseTo(466.1638, 3);
    expect(hz('O2A-')[0]).toBeCloseTo(415.3047, 3);
    expect(hz('O2B>C')[1]).toBeCloseTo(hz('O3C')[0]!, 9); // > raises the octave
    expect(hz('O0<<C')[0]).toBeCloseTo(hz('O0C')[0]!, 9); // clamped at 0
    expect(hz('O6>>C')[0]).toBeCloseTo(hz('O6C')[0]!, 9); // clamped at 6
  });

  it('N uses n = number - 33 and N0 is a rest', () => {
    expect(hz('N33')[0]).toBeCloseTo(440, 9);
    expect(hz('N45')[0]).toBeCloseTo(880, 9);
    const r = parsePlayEvents('L8N0')[0]!;
    expect(r).toMatchObject({ kind: 'rest', frequency: 0, seconds: 0.25, soundSeconds: 0 });
  });

  it('lengths: L, per-note digits (0 = default), tempo, dots, P', () => {
    expect(parsePlayEvents('C')[0]!.seconds).toBe(0.5); // L4 at T120
    expect(parsePlayEvents('L8C')[0]!.seconds).toBe(0.25);
    expect(parsePlayEvents('L8C4')[0]!.seconds).toBe(0.5);
    expect(parsePlayEvents('L8C0')[0]!.seconds).toBe(0.25);
    expect(parsePlayEvents('C.')[0]!.seconds).toBe(0.75);
    expect(parsePlayEvents('C..')[0]!.seconds).toBe(0.875);
    expect(parsePlayEvents('T240C')[0]!.seconds).toBe(0.25);
    expect(parsePlayEvents('T31C')[0]!.seconds).toBe(0.5); // outside 32-255 becomes 120
    expect(parsePlayEvents('T256C')[0]!.seconds).toBe(0.5);
    expect(parsePlayEvents('P2.')[0]).toMatchObject({ kind: 'rest', seconds: 1.5 });
  });

  it('articulation: MN 7/8, ML full, MS 3/4 of the length', () => {
    expect(parsePlayEvents('C')[0]!.soundSeconds).toBeCloseTo(0.4375, 12);
    expect(parsePlayEvents('MLC')[0]!.soundSeconds).toBe(0.5);
    expect(parsePlayEvents('MSC')[0]!.soundSeconds).toBeCloseTo(0.375, 12);
    expect(parsePlayEvents('MSC')[0]!.seconds).toBe(0.5);
  });

  it('volume V0-100 as 0-1', () => {
    expect(parsePlayEvents('C')[0]!.volume).toBe(0.5);
    expect(parsePlayEvents('V100C')[0]!.volume).toBe(1);
  });

  it('foreground: MF/default blocks, MB does not, a mid-string MB sends what came before foreground', () => {
    const fg = (s: string): boolean[] => parsePlayEvents(s).map((e) => e.foreground);
    expect(fg('MFCD')).toEqual([true, true]);
    expect(fg('CD')).toEqual([true, true]);
    expect(fg('MBCD')).toEqual([false, false]);
    expect(fg('CMBD')).toEqual([true, false]);
    expect(fg('MBCMFD')).toEqual([true, true]); // MF folds the MB part into the foreground block
  });

  it('state carries between statements when the same PlayState is passed (QB64 statics)', () => {
    const st = createPlayState();
    parsePlayEvents('MBL16T240O2', st);
    const e = parsePlayEvents('C', st)[0]!;
    expect(e.foreground).toBe(false);
    expect(e.seconds).toBe(0.0625);
    expect(parsePlayEvents('C')[0]!.seconds).toBe(0.5); // a fresh state is the default
  });

  it('the GORILLA.BAS strings', () => {
    const throwSound = parsePlayEvents('MBo0L32A-L64CL16BL64A+');
    expect(throwSound.map((e) => e.seconds)).toEqual([0.0625, 0.03125, 0.125, 0.03125]);
    expect(throwSound.every((e) => !e.foreground)).toBe(true);
    const dance = parsePlayEvents('MFO0L32EFGEFDC');
    expect(dance).toHaveLength(7);
    expect(dance.reduce((s, e) => s + e.seconds, 0)).toBe(0.4375);
    expect(dance.every((e) => e.foreground)).toBe(true);
    expect(parsePlayEvents('T160O0L32EFGEFDC').reduce((s, e) => s + e.seconds, 0)).toBeCloseTo(0.328125, 9);
  });

  it('rejects what QB64 rejects (error 5) and leaves the state untouched', () => {
    for (const bad of ['C65', 'O7', 'N85', 'L0', 'L65', 'P0', 'V101', 'C##', 'L4.', 'MX', 'Z', 'T', 'C,E', '3']) {
      expect(() => parsePlayEvents(bad), bad).toThrow(RangeError);
    }
    const st = createPlayState();
    expect(() => parsePlayEvents('T240X', st)).toThrow(RangeError);
    expect(st.tempo).toBe(120);
  });
});
