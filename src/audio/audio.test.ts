import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { scheduleCall } from './scheduler.ts';
import { createPlayer, createAudioPlayer, type AudioCtxLike } from './player.ts';
import { renderPcm, encodeWav } from './wav.ts';
import type { NoteEvent, PlayCall } from './types.ts';
import { newPlayState, parsePlay } from '../sim/timing.ts';

// Hand-built events for GORILLA.BAS line 2287 PLAY "MFO0L32EFGEFDC" with QB64 defaults
// T120, MN: length = 60/120 * 4/32 = 0.0625 s; sounds 7/8 of it (audio.cpp:1285,1344).
// Semitone n = letter + (o-2)*12 - 9, f = 440*2^(n/12) (audio.cpp:1343,1341). O0: E=-29 F=-28 G=-26 D=-31 C=-33.
const f = (n: number) => 440 * 2 ** (n / 12);
const SLOT = 0.0625;
const danceNotes: NoteEvent[] = [-29, -28, -26, -29, -28, -31, -33].map((n) => ({
  freq: f(n), fullSeconds: SLOT, soundSeconds: SLOT * (1 - 1 / 8),
}));
const dance: PlayCall = { events: danceNotes, background: false };
// The tests below pin the QB64 (triangle) behaviour; the qbasic square wave has its own describe at the end.
const sched = (c: PlayCall, n: number, q: number) => scheduleCall(c, n, q, 'qb64');

describe('scheduleCall', () => {
  it('lays notes back to back with a silent tail (MN)', () => {
    const r = sched(dance, 10, 0);
    expect(r.tones).toHaveLength(7);
    expect(r.tones[0]).toMatchObject({ freq: f(-29), start: 10, gain: 0.5 });
    expect(r.tones[0]!.freq).toBeCloseTo(82.407, 2);
    // 54.7 ms of sound at 82.4 Hz holds 4.5 cycles; the tone stops after 4 whole cycles (QB64 waveend)
    expect(r.tones[0]!.stop).toBeCloseTo(10 + 4 / f(-29), 10);
    expect(r.tones[1]!.start).toBeCloseTo(10 + SLOT, 10);
    expect(r.queueEnd).toBeCloseTo(10 + 7 * SLOT, 10);
  });

  it('MF blocks until the queue drains, MB returns at once', () => {
    const fg = sched(dance, 0, 0);
    expect(fg.blockUntil).toBeCloseTo(0.4375, 10);
    expect(sched({ ...dance, background: true }, 0, 0).blockUntil).toBeNull();
  });

  it('a later call queues after unfinished background audio', () => {
    const mb = sched({ ...dance, background: true }, 0, 0);
    const next = sched(dance, 0.1, mb.queueEnd);
    expect(next.tones[0]!.start).toBeCloseTo(0.4375, 10);
    expect(next.blockUntil).toBeCloseTo(0.875, 10);
  });

  it('rests and >= 20000 Hz make no tone but still take time', () => {
    const r = sched({ background: false, events: [
      { freq: 0, fullSeconds: 0.5, soundSeconds: 0.5 },
      { freq: 20000, fullSeconds: 0.25, soundSeconds: 0.25 },
      { freq: 440, fullSeconds: 0.25, soundSeconds: 0.25 },
    ] }, 0, 0);
    expect(r.tones).toHaveLength(1);
    // 0.25 s at 440 Hz is exactly 110 cycles; the 110th rising crossing lies past the end, so 109 (as QB64)
    expect(r.tones[0]).toMatchObject({ freq: 440, start: 0.75, gain: 0.5 });
    expect(r.tones[0]!.stop).toBeCloseTo(0.75 + 109 / 440, 10);
    expect(r.queueEnd).toBe(1);
  });
});

function fakeCtx(time = 0) {
  const log: { type: string; freq: number; start: number; stop: number }[] = [];
  let state = 'suspended';
  let resumed = 0;
  const ctx: AudioCtxLike = {
    get currentTime() { return time; },
    destination: {},
    get state() { return state; },
    resume() { resumed++; state = 'running'; return Promise.resolve(); },
    createGain: () => ({ gain: { value: 0 }, connect() {} }),
    createOscillator() {
      const o = { type: '', frequency: { value: 0 }, connect() {}, start(t: number) { rec.start = t; }, stop(t: number) { rec.stop = t; } };
      const rec = { type: '', freq: 0, start: 0, stop: 0 };
      log.push(rec);
      return new Proxy(o, { set(tg, k, v) { (tg as never as Record<string, unknown>)[k as string] = v; rec.type = tg.type; return true; }, get(tg, k) { if (k === 'frequency') return { set value(v: number) { rec.freq = v; } }; return (tg as never as Record<string, unknown>)[k as string]; } });
    },
  };
  return { ctx, log, resumed: () => resumed };
}

describe('player', () => {
  it('starts triangle oscillators at the scheduled times and unlocks once suspended', () => {
    const { ctx, log, resumed } = fakeCtx(2);
    const p = createPlayer(ctx, 'qb64');
    p.unlock();
    expect(resumed()).toBe(1);
    expect(p.play(dance)).toBeCloseTo(2.4375, 10);
    expect(log).toHaveLength(7);
    expect(log[0]).toMatchObject({ type: 'triangle', start: 2 });
    expect(log[0]!.freq).toBeCloseTo(82.407, 2);
  });

  it('mute makes no oscillators but keeps the same block time', () => {
    const on = fakeCtx(0);
    const off = fakeCtx(0);
    const a = createPlayer(on.ctx, 'qb64');
    const b = createPlayer(off.ctx, 'qb64');
    a.unlock();
    b.unlock();
    b.setMuted(true);
    expect(b.toggleMuted()).toBe(false);
    b.toggleMuted();
    expect(b.play(dance)).toBe(a.play(dance));
    expect(off.log).toHaveLength(0);
    expect(on.log).toHaveLength(7);
  });

  it('queues nothing while the context is still suspended before the first key, then plays normally', () => {
    const { ctx, log } = fakeCtx(0);
    const p = createPlayer(ctx, 'qb64');
    const early = p.play(dance); // the Intro tune, before any key
    expect(log).toHaveLength(0); // no burst of stale notes on resume
    expect(early).not.toBeNull(); // the block time is still computed, so the game's timing is unchanged
    p.unlock();
    p.play(dance, 10);
    expect(log).toHaveLength(7);
    expect(log[0]!.start).toBeGreaterThanOrEqual(10);
  });

  it('drops a note that is already over instead of playing it late', () => {
    const { ctx, log } = fakeCtx(5);
    const p = createPlayer(ctx, 'qb64');
    p.unlock();
    p.play(dance, -10);
    expect(log).toHaveLength(0);
  });

  it('is absent without AudioContext (Node tools stay silent)', () => {
    expect(createAudioPlayer()).toBeNull();
  });
});

describe('wav', () => {
  it('renders the dance to a valid RIFF of the right length', () => {
    const r = sched(dance, 0, 0);
    const pcm = renderPcm(r.tones, 8000);
    const wav = encodeWav(pcm, 8000);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF');
    expect(new DataView(wav.buffer).getUint32(40, true)).toBe(pcm.length * 2);
    // last tone: C 65.4 Hz, 3 whole cycles of its 54.7 ms
    expect(pcm.length / 8000).toBeCloseTo(6 * SLOT + 3 / f(-33), 3);
    expect(Math.max(...pcm)).toBeLessThanOrEqual(16384);
    expect(Math.max(...pcm)).toBeGreaterThan(15000);
  });
});

describe('note ends (no click)', () => {
  // GORILLA.BAS 547, 963, 1873, 2287, 1289, 1331, 1391
  const tunes = ['MBO0L32EFGEFDC', 'MBO0L16EFGEFDC', 'MBo0L32A-L64CL16BL64A+', 'MFO0L32EFGEFDC',
    't120o1l16b9n0baan0bn0bn0baaan0b9n0baan0b', 'T160O0L32EFGEFDC', 'MBT160O1L8CDEDCDL4ECC'];

  it('every game note ends on a whole cycle and its last sample is near 0', () => {
    for (const m of tunes) {
      const p = parsePlay(m, newPlayState());
      const r = sched({ events: p.events, background: p.background }, 0, 0);
      const rate = 22050;
      const pcm = renderPcm(r.tones, rate);
      for (const t of r.tones) {
        const cycles = (t.stop - t.start) * t.freq;
        expect(Math.abs(cycles - Math.round(cycles))).toBeLessThan(1e-6);
        const last = pcm[Math.floor(t.start * rate) + Math.floor((t.stop - t.start) * rate) - 1]!;
        // one sample step of the triangle is 4*f/rate of the peak; the cut was up to the whole peak before
        // (two steps: the tone start is not on a sample boundary)
        expect(Math.abs(last)).toBeLessThanOrEqual(Math.ceil(((8 * t.freq) / rate) * 16384));
      }
    }
  });

  it('timing is unchanged: slots, queue end and MF block time come from the full note lengths', () => {
    for (const m of tunes) {
      const p = parsePlay(m, newPlayState());
      const r = sched({ events: p.events, background: p.background }, 0, 0);
      const full = p.events.reduce((s, e) => s + e.fullSeconds, 0);
      expect(r.queueEnd).toBeCloseTo(full, 12);
      if (!p.background) expect(r.blockUntil).toBeCloseTo(full, 12);
      const sounding = p.events.filter((e) => e.freq > 0);
      expect(r.tones).toHaveLength(sounding.length);
      r.tones.forEach((t, i) => {
        expect(t.stop).toBeLessThanOrEqual(t.start + sounding[i]!.soundSeconds + 1e-12);
        expect(t.stop).toBeGreaterThan(t.start + sounding[i]!.soundSeconds - 1 / t.freq - 1e-12);
      });
    }
  });
});

describe('wave shape follows the render target', () => {
  const tunes = ['MBO0L32EFGEFDC', 'MBO0L16EFGEFDC', 'MBo0L32A-L64CL16BL64A+', 'MFO0L32EFGEFDC',
    't120o1l16b9n0baan0bn0bn0baaan0b9n0baan0b', 'T160O0L32EFGEFDC', 'MBT160O1L8CDEDCDL4ECC'];
  const run = (m: string, target: 'qb64' | 'qbasic') => {
    const p = parsePlay(m, newPlayState());
    return scheduleCall({ events: p.events, background: p.background }, 0, 0, target);
  };

  it('qb64 output is byte-identical to before the target existed', () => {
    // sha256 of the 22050 Hz PCM of all seven tunes, rendered from the QB64 triangle wave before the target setting existed
    const h = createHash('sha256');
    for (const m of tunes) h.update(new Uint8Array(renderPcm(run(m, 'qb64').tones, 22050).buffer));
    expect(h.digest('hex')).toBe('daea68030c93be02b40ae05b5da975833462a3aa2e1279320e20f4541dc6e8e2');
  });

  it('the default target is qbasic: square', () => {
    expect(scheduleCall(dance, 0, 0).tones[0]!.wave).toBe('square');
  });

  it('timing is the same under both targets', () => {
    for (const m of tunes) {
      const a = run(m, 'qb64');
      const b = run(m, 'qbasic');
      expect(b.queueEnd).toBe(a.queueEnd);
      expect(b.blockUntil).toBe(a.blockUntil);
      expect(b.tones.map((t) => [t.freq, t.start, t.stop])).toEqual(a.tones.map((t) => [t.freq, t.start, t.stop]));
    }
  });

  it('qbasic renders a two-level square wave of about the triangle loudness', () => {
    const tri = renderPcm(run('MFO0L32EFGEFDC', 'qb64').tones, 22050);
    const sq = renderPcm(run('MFO0L32EFGEFDC', 'qbasic').tones, 22050);
    expect(new Set([...sq].filter((v) => v !== 0)).size).toBe(2); // +g and -g only
    const rms = (p: Int16Array) => Math.sqrt([...p].reduce((s, v) => s + v * v, 0) / p.length);
    expect(rms(sq) / rms(tri)).toBeGreaterThan(0.9);
    expect(rms(sq) / rms(tri)).toBeLessThan(1.1);
    expect(Math.max(...sq)).toBeLessThan(Math.max(...tri)); // not louder at the peak either
  });

  it('every qbasic note ends on a whole cycle, switching off from one edge-sized level (no click)', () => {
    const rate = 22050;
    for (const m of tunes) {
      const r = run(m, 'qbasic');
      const pcm = renderPcm(r.tones, rate);
      for (const t of r.tones) {
        const cycles = (t.stop - t.start) * t.freq;
        expect(Math.abs(cycles - Math.round(cycles))).toBeLessThan(1e-6);
        const last = pcm[Math.floor(t.start * rate) + Math.floor((t.stop - t.start) * rate) - 1]!;
        // the last sample is the falling half (-g) or, for a note under one cycle, a plain +/-g: never more than one level
        expect(Math.abs(last)).toBeLessThanOrEqual(Math.trunc(t.gain * 32767));
      }
    }
  });

  it('the player gives Web Audio oscillators the target wave', () => {
    const q = fakeCtx(0);
    const qp = createPlayer(q.ctx, 'qbasic');
    qp.unlock();
    qp.play(dance);
    expect(q.log[0]).toMatchObject({ type: 'square' });
    const t = fakeCtx(0);
    const tp = createPlayer(t.ctx, 'qb64');
    tp.unlock();
    tp.play(dance);
    expect(t.log[0]).toMatchObject({ type: 'triangle' });
  });
});
