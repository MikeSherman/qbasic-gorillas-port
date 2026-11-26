/**
 * The original's pauses, in milliseconds. Rest(t) is MachSpeed-calibrated seconds, so these are the
 * nominal values from GORILLA.BAS; SLEEP 1 is one second.
 */

/** GorillaIntro "view intro": Rest 1 after the first two arms-down gorillas (1281). */
export const VIEW_HOLD_MS = 1000;
/** GorillaIntro: Rest .3 after each of the four pose changes (1291-1321). */
export const VIEW_POSE_MS = 300;
/** GorillaIntro: Rest .1 per pose in the 4x dance loop (1333, 1341). */
export const VIEW_DANCE_MS = 100;
/** PlayGame: SLEEP 1 after every round (1785). */
export const ROUND_SLEEP_MS = 1000;
/** PlotShot: Rest .1 after the throwing pose (1875). */
export const THROW_POSE_MS = 100;
/** PlotShot: Rest .02 per banana step (1941). */
export const BANANA_STEP_MS = 20;
/** DoExplosion: Rest .005 per circle (567). */
export const EXPLOSION_STEP_MS = 5;
/** VictoryDance: Rest .2 per pose (2289, 2295). */
export const DANCE_POSE_MS = 200;
/**
 * Frames with no Rest in the original (gorilla explosion, crater, final): shown for one banana
 * step so each is visible.
 * shortcut: the original is bound by drawing speed here; revisit if it looks wrong.
 */
export const UNTIMED_FRAME_MS = BANANA_STEP_MS;

/** SparklePause advances one of its 5 phases per step; the original runs at drawing speed. */
export const SPARKLE_STEP_MS = 60;
/** Text cursor blink half-period. */
export const CURSOR_BLINK_MS = 500;
/** AI vs AI: how long the chosen angle and velocity stay on screen before the throw. */
export const AI_ECHO_MS = 600;

/** How long a replay frame of a throw stays on screen, by FRAMES.md frame name. */
export function frameHoldMs(name: string): number {
  if (name === 'pose') return THROW_POSE_MS;
  if (name.startsWith('ban-')) return BANANA_STEP_MS;
  if (name.startsWith('exp-')) return EXPLOSION_STEP_MS;
  if (name.startsWith('dance-')) return DANCE_POSE_MS;
  return UNTIMED_FRAME_MS;
}
