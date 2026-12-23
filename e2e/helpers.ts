import { expect, type Page } from '@playwright/test';
import { SMOKE } from './shared.ts';

/** SHA-256 of the canvas's RGBA pixels, computed in the page (no screenshot, no scaling). */
export async function canvasHash(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const c = document.querySelector('canvas')!;
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    const h = await crypto.subtle.digest('SHA-256', d);
    return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
  });
}

/**
 * The page shows one canvas and nothing else: no text, and no element except the canvas and the
 * elements that contain it (the React root and OriginalUi's box). An empty coloured DIV would be listed.
 * shortcut: CSS pseudo-elements (::before/::after) on those containers are not inspected.
 */
export async function onlyCanvas(page: Page): Promise<{ canvases: number; text: string; others: string[] }> {
  return page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    const others = [...document.body.querySelectorAll('*')]
      .filter((e) => !['SCRIPT', 'NOSCRIPT'].includes(e.tagName) && !e.closest('noscript') && e !== canvas && !(canvas && e.contains(canvas)))
      .map((e) => e.tagName);
    return { canvases: document.querySelectorAll('canvas').length, text: document.body.innerText.trim(), others };
  });
}

/**
 * Types the same keys `ui-frames` types (src/demo/ui-frames.ts runUiMatch) up to the V/P choice.
 * The fake clock is paused, so no time passes while typing: the round seed is timerSeed of the paused instant.
 */
export async function typeSetup(page: Page, name1: string, name2: string, rounds: number, gravity?: number, introKeyDone = false): Promise<void> {
  if (!introKeyDone) await page.keyboard.press('x'); // Intro: any key
  await page.keyboard.type(name1);
  await page.keyboard.press('Enter');
  await page.keyboard.type(name2);
  await page.keyboard.press('Enter');
  await page.keyboard.type(String(rounds));
  await page.keyboard.press('Enter');
  if (gravity !== undefined) await page.keyboard.type(String(gravity));
  await page.keyboard.press('Enter');
}

export async function typeThrow(page: Page, angle: number, velocity: number): Promise<void> {
  await page.keyboard.type(String(angle));
  await page.keyboard.press('Enter');
  await page.keyboard.type(String(velocity));
  await page.keyboard.press('Enter');
}

/**
 * Steps the fake clock one animation frame at a time and records each new canvas picture until
 * `stop` says so or `maxMs` of page time has passed. Returns the distinct hashes in order.
 */
export async function recordFrames(page: Page, maxMs: number, stop: (hash: string, seen: string[]) => boolean, stepMs = 16): Promise<string[]> {
  const seen: string[] = [];
  // shortcut: one evaluate per 16 ms step; a hit or a long lob costs a few hundred round trips
  for (let t = 0; t < maxMs; t += stepMs) {
    await page.clock.runFor(stepMs);
    const h = await canvasHash(page);
    if (seen[seen.length - 1] !== h) {
      if (stop(h, seen)) {
        seen.push(h);
        break;
      }
      seen.push(h);
    }
  }
  return seen;
}

/** Drops a frame whose picture equals the one before it (a canvas cannot show the difference). Keeps the first name. */
export function dedupe<T extends { hash: string }>(frames: T[]): T[] {
  return frames.filter((f, i) => i === 0 || frames[i - 1]!.hash !== f.hash);
}

/**
 * Matches canvas pictures to expected frames in play order: each picture must be the next-or-later frame.
 * Returns the frame index per picture (-1 = no such frame after the previous match).
 */
export function matchInOrder(pictures: string[], frames: { hash: string }[]): number[] {
  const idx: number[] = [];
  let at = 0;
  for (const h of pictures) {
    while (at < frames.length && frames[at]!.hash !== h) at++;
    idx.push(at < frames.length ? at : -1);
    if (at < frames.length) at++;
  }
  return idx;
}

/** The three checks every frame comparison makes: all pictures matched in order, first frame first, last frame last. */
export function frameVerdict(idx: number[], frames: number): { allInOrder: boolean; first: boolean; last: boolean } {
  return { allInOrder: idx.length > 0 && !idx.includes(-1), first: idx[0] === 0, last: idx[idx.length - 1] === frames - 1 };
}

/**
 * Negative controls (NEG_CONTROL env), so each check is shown to fail when it should:
 *   target   compare with the other target's frames
 *   first    one expected hash changed: the first flight frame
 *   last     one expected hash changed: the last flight frame
 *   extra-first  a frame the page never shows is put before the first expected frame (only "first" may fail)
 *   mid      one expected hash changed: a mid-flight frame the canvas showed in this run (re-matched after the flight)
 *   overlay  an empty 40x40 coloured DIV is added over the page
 *   draw     one canvas pixel is changed after a key that must draw nothing
 *   wave     the audio test expects the other target's wave
 * Full-game controls (e2e/games.pw.ts):
 *   game-seed       the clock is not moved after the first time, so round 2 gets round 1's seed
 *   gameover-first  the first expected picture of match 1's GAME OVER screen is changed
 *   again-y         "play again?" is answered Y (upper case, which the original ignores) instead of y
 *   again-n         "play again?" is answered N instead of n
 *   ai-mid          one expected hash changed: a mid-round picture of the AI vs AI round the canvas showed
 */
export const NEG = process.env.NEG_CONTROL ?? '';

/** Opens the page with a fake clock paused at SMOKE.timeMs; returns console errors as they arrive. */
export async function open(page: Page, target: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.clock.install({ time: SMOKE.timeMs - 60_000 });
  await page.goto(`?target=${target}`);
  await expect(page.locator('canvas')).toHaveCount(1);
  await page.clock.pauseAt(SMOKE.timeMs);
  if (NEG === 'overlay') {
    await page.evaluate(() => {
      const d = document.createElement('div');
      d.style.cssText = 'position:fixed;left:0;top:0;width:40px;height:40px;background:#f00';
      document.body.appendChild(d);
    });
  }
  return errors;
}
