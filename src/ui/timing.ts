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
// Throw, explosion, dance and round-end waits come from src/sim/timing.ts via frameTimes() (live-match.ts).

/** SparklePause advances one of its 5 phases per step; the original runs at drawing speed. */
export const SPARKLE_STEP_MS = 60;
/** Text cursor blink half-period. */
export const CURSOR_BLINK_MS = 500;
/** AI vs AI: how long the chosen angle and velocity stay on screen before the throw. */
export const AI_ECHO_MS = 600;
