import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { canvasHash, dedupe, frameVerdict, matchInOrder, NEG, onlyCanvas, open, recordFrames, typeSetup, typeThrow } from './helpers.ts';
import { SMOKE, type Expected } from './shared.ts';

const expected = (target: string): Expected => JSON.parse(readFileSync(`e2e-out/expected-${target}.json`, 'utf8')) as Expected;
const CHANGED = '0'.repeat(64); // a hash no picture has

for (const target of ['qbasic', 'qb64']) {
  test(`smoke ${target}: typed names and one throw paint the ui-frames frames`, async ({ page }) => {
    const exp = expected(NEG === 'target' ? (target === 'qbasic' ? 'qb64' : 'qbasic') : target);
    const errors = await open(page, target);
    const intro = await canvasHash(page);
    expect(await onlyCanvas(page)).toEqual({ canvases: 1, text: '', others: [] });

    await typeSetup(page, SMOKE.name1, SMOKE.name2, 1);
    expect(await page.evaluate(() => Date.now())).toBe(SMOKE.timeMs); // the clock did not move: the seed is timerSeed(SMOKE.timeMs)
    await page.keyboard.press('p'); // GorillaIntro: Play Game; the round is seeded now
    await page.clock.runFor(32);
    const aim = await canvasHash(page);
    expect(aim).not.toBe(intro);

    // consecutive equal frames (e.g. exp-c01, exp-c00, crater) are one picture on a canvas
    const throwFrames = dedupe(exp.frames.filter((f) => f.name.startsWith('r1-t1-'))).map((f) => ({ ...f }));
    if (NEG === 'first') throwFrames[0]!.hash = CHANGED;
    if (NEG === 'last') throwFrames[throwFrames.length - 1]!.hash = CHANGED;
    // a frame the page never shows, put first: every picture still matches in order, but the first one matches index 1
    if (NEG === 'extra-first') throwFrames.unshift({ name: 'neg-extra-first', hash: CHANGED });
    const known = new Set(throwFrames.map((f) => f.hash));
    await typeThrow(page, SMOKE.angle, SMOKE.velocity);
    // record until the canvas shows something that is not a frame of this throw (the next prompt or GAME OVER)
    const seen = await recordFrames(page, 30_000, (h, s) => s.length > 0 && !known.has(h));
    const flight = seen.slice(0, -1);
    let idx = matchInOrder(flight, throwFrames);
    if (NEG === 'mid') {
      // change the hash of the frame matched by the middle picture of this run, then match the same pictures again
      throwFrames[idx[Math.floor(idx.length / 2)]!]!.hash = CHANGED;
      idx = matchInOrder(flight, throwFrames);
    }
    const v = frameVerdict(idx, throwFrames.length);

    test.info().annotations.push({
      type: 'frames',
      description: `${page.url()} ${target}: ${flight.length} distinct canvas pictures; ui-frames has ${throwFrames.length} distinct pictures; verdict ${JSON.stringify(v)}; last matched ${throwFrames[idx[idx.length - 1] ?? -1]?.name ?? '-'}; stopped on ${known.has(seen[seen.length - 1]!) ? 'timeout' : 'a non-flight picture'}`,
    });
    // soft: a failing run lists every one of the three checks that failed, not only the first
    expect.soft(v.allInOrder, 'every flight picture is a ui-frames frame, in play order').toBe(true);
    expect.soft(v.first, 'the first flight picture is the first frame').toBe(true);
    expect.soft(v.last, 'the flight ends on the last frame').toBe(true);
    expect(errors).toEqual([]);
  });
}

test('F, Alt+Enter, double-click and M draw nothing (qbasic, V/P choice screen)', async ({ page }) => {
  const errors = await open(page, 'qbasic');
  await typeSetup(page, SMOKE.name1, SMOKE.name2, 1);
  await page.clock.runFor(32);
  const choice = await canvasHash(page);
  const fs = (): Promise<boolean> => page.evaluate(() => document.fullscreenElement !== null);
  const log: string[] = [];
  const step = async (label: string, act: () => Promise<void>, fullscreen?: boolean): Promise<void> => {
    await act();
    await page.clock.runFor(32);
    if (NEG === 'draw') {
      await page.evaluate(() => {
        const c = document.querySelector('canvas')!.getContext('2d')!;
        c.fillStyle = '#fff';
        c.fillRect(0, 0, 1, 1);
      });
    }
    // requestFullscreen resolves in real time, not on the fake clock: poll for it
    if (fullscreen !== undefined) await expect.poll(fs, { timeout: 5000, message: `${label} toggles full screen` }).toBe(fullscreen);
    log.push(`${label}: fullscreen=${await fs()}`);
    expect(await canvasHash(page), `${label} drew nothing`).toBe(choice);
    expect(await onlyCanvas(page)).toEqual({ canvases: 1, text: '', others: [] });
  };
  await step('m', () => page.keyboard.press('m'));
  await step('m again', () => page.keyboard.press('m'));
  await step('f', () => page.keyboard.press('f'), true);
  await step('f again', () => page.keyboard.press('f'), false);
  await step('Alt+Enter', () => page.keyboard.press('Alt+Enter'), true);
  await step('Alt+Enter again', () => page.keyboard.press('Alt+Enter'), false);
  await step('dblclick', () => page.locator('canvas').dblclick(), true);
  await step('dblclick again', () => page.locator('canvas').dblclick(), false);
  test.info().annotations.push({ type: 'fullscreen', description: log.join('; ') });
  // the keys must not have been taken as "Your Choice?": P still starts the game
  await page.keyboard.press('p');
  await page.clock.runFor(32);
  expect(await canvasHash(page)).not.toBe(choice);
  expect(errors).toEqual([]);
});
