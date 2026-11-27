/**
 * QuickBASIC-compatible numeric helpers.
 *
 * These reproduce QBasic numeric behaviour that JavaScript does NOT match
 * out of the box. Getting these wrong produces off-by-one pixel errors that
 * break pixel-perfect fidelity, so they are the foundation of the sim core.
 *
 * Research source: gorilla-research-findings (artifact), verified against
 * GORILLA.BAS.
 */

/**
 * CINT / Scl() rounding: QBasic uses "round half to even" (banker's rounding).
 *   0.5 -> 0, 1.5 -> 2, 2.5 -> 2, 3.5 -> 4.
 * JavaScript's Math.round is "round half up" (0.5 -> 1, 2.5 -> 3), which
 * diverges exactly on half-values. This helper matches QBasic.
 */
export function cint(value: number): number {
  const floor = Math.floor(value);
  const diff = value - floor;
  if (diff < 0.5) return floor;
  if (diff > 0.5) return floor + 1;
  // Exactly .5 -> round to even
  return floor % 2 === 0 ? floor : floor + 1;
}

/**
 * `Velocity = GetNum#(...)` (source 627): a DOUBLE assigned to an INTEGER. QB64 does that with
 * the x87 `fistp` (qbr_double_to_long, libqb.cpp), round-to-nearest-even, so it is cint().
 * An INTEGER holds -32768..32767; the throw below is only a guard. Unverified: whether QB64 raises
 * an overflow error for this assignment (its fistp returns 0x80000000 on overflow), and GetNum# caps
 * input at 360, so the original cannot reach it.
 */
export function toIntegerVelocity(value: number): number {
  const n = cint(value);
  if (!(n >= -32768 && n <= 32767)) throw new RangeError(`velocity ${value} overflows an INTEGER`);
  return n;
}

/** GetNum# (source ~1135) rejects values above 360 and has no minus key: clamp typed angle/velocity to 0..360 (NaN -> 0). */
// Clamp for the canvas inputs only: the original GetNum# rejects (clears) a value above 360, it does not clamp. Not parity.
export const GETNUM_MAX = 360;
export function clampGetNum(value: number): number {
  return Number.isNaN(value) ? 0 : Math.min(GETNUM_MAX, Math.max(0, value));
}

/**
 * Integer division: QBasic `\` truncates toward zero (like Math.trunc),
 * NOT floor division. e.g. -7 \ 2 = -3 (truncated), not -4 (floored).
 */
export function idiv(a: number, b: number): number {
  return Math.trunc(a / b);
}
