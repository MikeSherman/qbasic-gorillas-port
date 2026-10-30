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
 * Integer division: QBasic `\` truncates toward zero (like Math.trunc),
 * NOT floor division. e.g. -7 \ 2 = -3 (truncated), not -4 (floored).
 */
export function idiv(a: number, b: number): number {
  return Math.trunc(a / b);
}
