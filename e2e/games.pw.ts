/**
 * Full games in the browser: what a visitor reaches after the first throw. Per target:
 *   game  a two-point match to GAME OVER (four throws, two rounds), "play again?" answered y, a one-point match,
 *         GAME OVER again, then answered n (back to the intro)
 *   ai    Tab at the intro (AI vs AI), its first round up to the hit
 * The keys and clock moves are the scripts in e2e/games.ts. e2e/make-expected.ts plays the same scripts through
 * the page's own Flow headless (e2e/game-twin.ts) and stores every canvas picture; each segment here is matched
 * against that list in order, as the smoke test matches a throw against ui-frames.
 *
 * Date is fixed (page.clock.setFixedTime) at each script instant, so every round's seed is known: a round reads
 * the clock at the key that starts it (P, or the Enter of the throw that ended the previous round).
 */
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { dedupe, frameVerdict, matchInOrder, NEG, onlyCanvas, recordFrames } from './helpers.ts';
import { SMOKE } from './shared.ts';
import { GAME_TESTS, STEP_MS, type GameExpected, type GameTest, type Segment } from './games.ts';

const CHANGED = '0'.repeat(64); // a hash no picture has
/** page time a flight may take before the test gives up (a hit's dance and SLEEP 1 included) */
const FLIGHT_MAX_MS = 30_000;

const expected = (target: string, name: GameTest): GameExpected => {
  const all = JSON.parse(readFileSync(`e2e-out/expected-games-${target}.json`, 'utf8')) as GameExpected[];
  return all.find((g) => g.test === name)!;
};

/** the key the page gets; the again-y and again-n controls answer in upper case, which the original ignores */
function pageKey(k: string): string {
  if (NEG === 'again-y' && k === 'y') return 'Y';
  if (NEG === 'again-n' && k === 'n') return 'N';
  return k;
}

async function open(page: Page, target: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.clock.install({ time: SMOKE.timeMs - 60_000 });
  await page.goto(`?target=${target}`);
  await expect(page.locator('canvas')).toHaveCount(1);
  await page.clock.pauseAt(SMOKE.timeMs);
  return errors;
}

/** Checks one segment's canvas pictures against the headless ones; returns a line for the report. */
function check(seg: Segment, seen: string[], canvasNext: string | undefined): string {
  const want = dedupe(seg.pictures.map((p) => ({ ...p })));
  if (NEG === 'gameover-first' && seg.label === 'match 1 GAME OVER') want[0]!.hash = CHANGED;
  let idx = matchInOrder(seen, want);
  if (NEG === 'ai-mid' && seg.kind === 'ai') {
    want[idx[Math.floor(idx.length / 2)]!]!.hash = CHANGED;
    idx = matchInOrder(seen, want);
  }
  const v = frameVerdict(idx, want.length);
  expect.soft(v.allInOrder, `${seg.label}: every canvas picture is a headless Flow picture, in order`).toBe(true);
  expect.soft(v.first, `${seg.label}: starts on the headless first picture (${want[0]!.name})`).toBe(true);
  // an animated screen is recorded a little longer headless, so its last picture is not checked
  if (seg.kind !== 'screen') expect.soft(v.last, `${seg.label}: ends on the headless last picture (${want[want.length - 1]!.name})`).toBe(true);
  if (seg.next) expect.soft(canvasNext, `${seg.label}: the next picture is the headless next screen (${seg.next.name})`).toBe(seg.next.hash);
  return `${seg.label}: ${seen.length} canvas pictures, ${want.length} headless; ${JSON.stringify(v)}; last matched ${want[idx[idx.length - 1] ?? -1]?.name ?? '-'}`;
}

async function play(page: Page, exp: GameExpected): Promise<string[]> {
  const steps = GAME_TESTS[exp.test as GameTest];
  const log: string[] = [];
  let seg = 0;
  let clocks = 0;
  for (const s of steps) {
    if (s.do === 'keys') {
      for (const k of s.keys) await page.keyboard.press(pageKey(k));
      continue;
    }
    if (s.do === 'clock') {
      // game-seed control: the clock is not moved after the first time, so round 2 gets round 1's seed
      if (!(NEG === 'game-seed' && clocks > 0)) await page.clock.setFixedTime(s.ms);
      clocks++;
      continue;
    }
    const want = exp.segments[seg++]!;
    expect(want.label).toBe(s.label);
    if (s.do === 'screen') {
      log.push(check(want, await recordFrames(page, s.ms, () => false, STEP_MS), undefined));
    } else if (s.do === 'throw') {
      for (const k of [...String(s.angle), 'Enter', ...String(s.velocity), 'Enter']) await page.keyboard.press(k);
      const known = new Set(want.pictures.map((p) => p.hash));
      // record until the canvas shows a picture that is not part of this flight: the next screen
      const seen = await recordFrames(page, FLIGHT_MAX_MS, (h, sn) => sn.length > 0 && !known.has(h), STEP_MS);
      const next = known.has(seen[seen.length - 1]!) ? undefined : seen.pop();
      log.push(check(want, seen, next));
    } else {
      // the dance repeats pictures, so stop on the last picture only once every earlier one has matched in order
      const order = dedupe(want.pictures).map((p) => p.hash);
      let at = 0;
      const done = (h: string): boolean => {
        while (at < order.length && order[at] !== h) at++;
        if (at < order.length) at++;
        return at === order.length && h === order[order.length - 1];
      };
      log.push(check(want, await recordFrames(page, FLIGHT_MAX_MS * 2, done, STEP_MS), undefined));
    }
    // later segments start from the wrong screen once one has failed: stop at the first failing segment
    if (test.info().errors.length > 0) break;
  }
  return log;
}

for (const target of ['qbasic', 'qb64']) {
  test(`game ${target}: two rounds to GAME OVER, play again y, one more match, play again n`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await open(page, target);
    const log = await play(page, expected(target, 'game'));
    test.info().annotations.push({ type: 'segments', description: log.join('\n') });
    expect(await onlyCanvas(page)).toEqual({ canvases: 1, text: '', others: [] });
    expect(errors).toEqual([]);
  });

  test(`ai ${target}: Tab at the intro plays an AI vs AI round to its hit`, async ({ page }) => {
    const errors = await open(page, target);
    const log = await play(page, expected(target, 'ai'));
    test.info().annotations.push({ type: 'segments', description: log.join('\n') });
    expect(await onlyCanvas(page)).toEqual({ canvases: 1, text: '', others: [] });
    expect(errors).toEqual([]);
  });
}
