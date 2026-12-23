// Web Audio on the page: the context starts on the first key, and View Intro makes the target's wave shape.
// No sound is measured. Its own file because the trace option below can only be set at the top of a file.
import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { NEG, open, typeSetup } from './helpers.ts';
import { SMOKE } from './shared.ts';

// Firefox in a Linux container with no sound device (/dev/snd missing: the CI image, the --docker route): resume()
// never settles and the context stays 'suspended', whatever the autoplay prefs say. The engine cannot start audio
// there; the page still calls resume() on the first key and still makes its oscillators, which are checked below.
const noSoundDevice = (browserName: string): boolean => browserName === 'firefox' && process.platform === 'linux' && !existsSync('/dev/snd');

// Playwright's trace recorder on WebKit lets WebKit start a later test's AudioContext with no key and no resume()
// call: it turns 'running' when the clock jumps in open(). Measured on this file: with --trace=on 4 of 6 WebKit runs
// failed, with --trace=off 6 of 6 passed. The test checks Safari's own rule (start only after a gesture), so this file
// records no trace, on every engine (the option is per file, not per engine); the 'audio' annotation logs the states.
test.use({ trace: 'off' });

for (const [target, wave, other] of [['qbasic', 'square', 'triangle'], ['qb64', 'triangle', 'square']]) {
  test(`audio ${target}: the Web Audio context starts on the first key, View Intro makes ${wave} tones (no sound measured)`, async ({ page, browserName }) => {
    // test-side probe only: wrap AudioContext before the page's script runs; the page itself is unchanged
    await page.addInitScript(() => {
      const Orig = window.AudioContext;
      const w = window as unknown as { __ctx: AudioContext[]; __osc: OscillatorNode[]; __resume: number };
      w.__ctx = [];
      w.__osc = [];
      w.__resume = 0;
      window.AudioContext = class extends Orig {
        constructor(o?: AudioContextOptions) {
          super(o);
          w.__ctx.push(this);
        }
        resume(): Promise<void> {
          w.__resume++;
          return super.resume();
        }
        createOscillator(): OscillatorNode {
          const o = super.createOscillator();
          w.__osc.push(o);
          return o;
        }
      };
    });
    await open(page, target!);
    const state = (): Promise<{ n: number; states: string[]; resume: number; osc: number; types: string[] }> =>
      page.evaluate(() => {
        const w = window as unknown as { __ctx: AudioContext[]; __osc: OscillatorNode[]; __resume: number };
        return { n: w.__ctx.length, states: w.__ctx.map((c) => c.state), resume: w.__resume, osc: w.__osc.length, types: [...new Set(w.__osc.map((o) => o.type))] };
      });
    const before = await state();
    expect(before.states).toEqual(['suspended']);
    expect(before.resume, 'no resume() before the first key').toBe(0);
    await page.keyboard.press('x'); // the first key (Intro: any key)
    await expect.poll(async () => (await state()).resume, { message: 'the first key calls resume()' }).toBe(1);
    const started = noSoundDevice(browserName) ? 'suspended' : 'running';
    await expect.poll(async () => (await state()).states, { message: `${started} after the first key` }).toEqual([started]);
    await typeSetup(page, SMOKE.name1, SMOKE.name2, 1, undefined, true);
    await page.keyboard.press('v'); // View Intro: the four pose tunes and the dance tune
    await page.clock.runFor(3000);
    const after = await state();
    test.info().annotations.push({ type: 'audio', description: `${browserName}: before ${JSON.stringify(before)} after ${JSON.stringify(after)}` });
    expect(after.n).toBe(1);
    expect(after.osc).toBeGreaterThan(0);
    expect(after.types).toEqual([NEG === 'wave' ? other : wave]);
  });
}
