/**
 * The key and clock scripts of the full-game browser tests (e2e/games.pw.ts). No imports except shared.ts, so
 * both Node (e2e/make-expected.ts plays them through the page's own Flow, e2e/game-twin.ts) and the Playwright
 * runner load them.
 *
 * Both sides step time the same way: 16 ms at a time (one animation frame of the fake clock), and the canvas
 * picture after each step is recorded. A step changes nothing on the canvas until the next animation frame,
 * as on the page.
 */
import { SMOKE } from './shared.ts';

export type Step =
  /** KeyboardEvent.key values, pressed in order with no time between them */
  | { do: 'keys'; keys: string[] }
  /** Date is fixed at this instant (page.clock.setFixedTime); a round reads it when it starts (RANDOMIZE TIMER) */
  | { do: 'clock'; ms: number }
  /** an animated screen (sparkles, cursor blink): record `ms` of page time */
  | { do: 'screen'; label: string; ms: number }
  /** type the angle and velocity, then record the flight up to the first picture that is not part of it (the next screen) */
  | { do: 'throw'; label: string; angle: number; velocity: number; ends?: 'round' | 'match' }
  /** AI vs AI: record until the canvas shows the first round's last picture (the hit) */
  | { do: 'ai'; label: string };

/** One recorded segment: the distinct canvas pictures in order, and (throw) the picture that follows the flight. */
export interface Segment {
  label: string;
  kind: 'screen' | 'throw' | 'ai';
  pictures: { name: string; hash: string }[];
  /** throw: the first picture after the flight (the next player's prompt, the next round, or GAME OVER) */
  next?: { name: string; hash: string };
}

export interface GameExpected {
  target: string;
  test: string;
  segments: Segment[];
}

/** the headless side records this much longer than the page, so an animated screen a step out of phase still matches in order */
export const SCREEN_SLACK_MS = 200;
/** page time per recorded step: one animation frame of Playwright's fake clock */
export const STEP_MS = 16;

const chars = (s: string): string[] => [...s];
const line = (s: string): string[] => [...chars(s), 'Enter'];
const MIN = 60_000;
/** Date at the throw `n` (1-based) of the whole test; one minute apart, so every round has its own seed */
const at = (n: number): number => SMOKE.timeMs + n * MIN;

/**
 * Two points (rounds) to GAME OVER, "play again?" answered y, a one-point match, then answered n.
 * Angle 10, velocity 10 lands the banana on the thrower (a hit on itself: the other player scores) in every
 * round here, on both targets; 45/50 and 60/60 miss. Match 1 ends 2-0 for player 1, match 2 0-1. e2e/game-twin.ts
 * fails if a throw does not end as its `ends` says (no hit, the round, or the match).
 */
export const GAME: Step[] = [
  { do: 'clock', ms: SMOKE.timeMs },
  { do: 'keys', keys: ['x', ...line(SMOKE.name1), ...line(SMOKE.name2), ...line('2'), 'Enter', 'p'] },
  { do: 'clock', ms: at(1) },
  { do: 'throw', label: 'match 1 round 1 throw 1', angle: SMOKE.angle, velocity: SMOKE.velocity },
  { do: 'clock', ms: at(2) },
  { do: 'throw', label: 'match 1 round 1 throw 2', angle: 10, velocity: 10, ends: 'round' },
  { do: 'clock', ms: at(3) },
  { do: 'throw', label: 'match 1 round 2 throw 1', angle: 60, velocity: 60 },
  { do: 'clock', ms: at(4) },
  { do: 'throw', label: 'match 1 round 2 throw 2', angle: 10, velocity: 10, ends: 'match' },
  { do: 'screen', label: 'match 1 GAME OVER', ms: 1200 },
  { do: 'keys', keys: ['x'] },
  { do: 'screen', label: 'play again (first time)', ms: 600 },
  { do: 'keys', keys: ['y'] },
  { do: 'screen', label: 'setup after y', ms: 1200 },
  { do: 'clock', ms: at(5) },
  { do: 'keys', keys: [...line(SMOKE.name1), ...line(SMOKE.name2), ...line('1'), 'Enter', 'p'] },
  { do: 'clock', ms: at(6) },
  { do: 'throw', label: 'match 2 round 1 throw 1', angle: 10, velocity: 10, ends: 'match' },
  { do: 'screen', label: 'match 2 GAME OVER', ms: 1200 },
  { do: 'keys', keys: ['x'] },
  { do: 'screen', label: 'play again (second time)', ms: 600 },
  { do: 'keys', keys: ['n'] },
  { do: 'screen', label: 'intro after n', ms: 1200 },
];

/** Tab at the intro: AI vs AI with the default names, points and gravity; the first round, to its hit. */
export const AI: Step[] = [
  { do: 'clock', ms: SMOKE.timeMs },
  { do: 'keys', keys: ['Tab'] },
  { do: 'ai', label: 'AI vs AI round 1' },
];

export const GAME_TESTS = { game: GAME, ai: AI } as const;
export type GameTest = keyof typeof GAME_TESTS;
