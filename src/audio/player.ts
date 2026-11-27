// Thin Web Audio player over the pure scheduler. Browser only: createAudioPlayer()
// returns null where AudioContext is missing (Node, tests, snapshot and compare tools),
// so headless runs are always silent. It never touches frames or the wait schedule.
import { scheduleCall } from './scheduler.ts';
import { DEFAULT_TARGET, type RenderTarget } from '../sim/target.ts';
import type { PlayCall } from './types.ts';

/** The slice of AudioContext used here, so tests can pass a fake. */
export interface AudioCtxLike {
  readonly currentTime: number;
  readonly destination: unknown;
  readonly state: string;
  resume(): Promise<void>;
  createOscillator(): {
    type: string;
    frequency: { value: number };
    connect(n: unknown): void;
    start(t: number): void;
    stop(t: number): void;
  };
  createGain(): { gain: { value: number }; connect(n: unknown): void };
}

export interface AudioPlayer {
  /** Resume the context; call from the first key press or click (autoplay policy). */
  unlock(): void;
  /** Queue one PLAY call that starts delay seconds from now (default 0). Returns when an MF call returns (context seconds), else null. */
  play(call: PlayCall, delay?: number): number | null;
  setMuted(m: boolean): void;
  toggleMuted(): boolean;
  isMuted(): boolean;
}

export const MUTE_KEY = 'm';

// The wave shape comes from the render target, chosen once when the player is made:
// 'qb64' = QB64 GenerateWaveform's triangle (audio.cpp:718-755), 'qbasic' = the PC speaker's square wave.
export function createPlayer(ctx: AudioCtxLike, target: RenderTarget = DEFAULT_TARGET): AudioPlayer {
  let muted = false;
  let queueEnd = 0;
  return {
    unlock() {
      if (ctx.state === 'suspended') void ctx.resume();
    },
    play(call, delay = 0) {
      // The queue advances while muted so un-muting mid-tune stays in step.
      const r = scheduleCall(call, ctx.currentTime + delay, queueEnd, target);
      queueEnd = r.queueEnd;
      if (!muted) {
        for (const t of r.tones) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = t.wave;
          osc.frequency.value = t.freq;
          g.gain.value = t.gain;
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(t.start);
          osc.stop(t.stop);
        }
      }
      return r.blockUntil;
    },
    setMuted(m) {
      muted = m;
    },
    toggleMuted() {
      muted = !muted;
      return muted;
    },
    isMuted: () => muted,
  };
}

export function createAudioPlayer(target: RenderTarget = DEFAULT_TARGET): AudioPlayer | null {
  const Ctor = (globalThis as { AudioContext?: new () => AudioCtxLike }).AudioContext;
  return Ctor ? createPlayer(new Ctor(), target) : null;
}
