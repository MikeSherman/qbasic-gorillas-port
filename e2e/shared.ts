/** Shared constants of the browser tests (no imports, so both Node and the Playwright runner load it). */

/** The fixed wall-clock instant (UTC) the page sees at "P = Play Game"; the round seed is timerSeed of it. */
export const SMOKE = {
  timeMs: Date.UTC(2026, 0, 1, 2, 57, 9, 66), // qb64 seed 10629.06640625 (the t_timer_seed match), qbasic 10629.05
  name1: 'Alice',
  name2: 'Bob',
  angle: 45,
  velocity: 50,
};

export interface Expected {
  target: string;
  seed: number;
  frames: { name: string; hash: string }[];
}
