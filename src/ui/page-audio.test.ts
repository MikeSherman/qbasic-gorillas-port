import { afterEach, describe, expect, it } from 'vitest';
import { createPageAudio, pageTarget } from './page-audio.ts';
import type { PlayCall } from '../audio/types.ts';

const call: PlayCall = { events: [{ freq: 440, fullSeconds: 0.25, soundSeconds: 0.25 }], background: false };

/** A minimal AudioContext that records every oscillator's wave type. */
function installFakeAudio(): { types: string[]; setRunning: () => void } {
  const types: string[] = [];
  let state = 'suspended';
  class Ctx {
    currentTime = 0;
    destination = {};
    get state(): string {
      return state;
    }
    resume(): Promise<void> {
      state = 'running';
      return Promise.resolve();
    }
    createGain(): unknown {
      return { gain: { value: 0 }, connect() {} };
    }
    createOscillator(): unknown {
      const o = { type: '', frequency: { value: 0 }, connect() {}, start() { types.push(o.type); }, stop() {} };
      return o;
    }
  }
  (globalThis as { AudioContext?: unknown }).AudioContext = Ctx;
  return { types, setRunning: () => (state = 'running') };
}

afterEach(() => {
  delete (globalThis as { AudioContext?: unknown }).AudioContext;
});

describe('page audio follows the URL target', () => {
  it('?target=qb64 plays triangle oscillators, the default and ?target=qbasic play square', () => {
    for (const [search, wave] of [['?target=qb64', 'triangle'], ['', 'square'], ['?target=qbasic', 'square']] as const) {
      const fake = installFakeAudio();
      const { audio } = createPageAudio(search);
      audio!.unlock();
      audio!.play(call);
      expect(fake.types.length, search).toBeGreaterThan(0);
      expect(new Set(fake.types), search).toEqual(new Set([wave]));
    }
  });

  it('parses the target and rejects an unknown one', () => {
    expect(pageTarget('?target=qb64')).toBe('qb64');
    expect(pageTarget('')).toBe('qbasic');
    expect(() => pageTarget('?target=vga')).toThrow();
  });
});
