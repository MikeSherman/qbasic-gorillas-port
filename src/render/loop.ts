/**
 * Fixed-timestep accumulator — the deterministic pacing layer.
 *
 * The original paces the banana with `Rest .02` per integration step, where the
 * wait is MachSpeed-calibrated (hardware-bound). We replace that entirely: the
 * SIM advances in fixed `Δt=0.1` units (see trajectory.ts) and the DISPLAY
 * decides how fast those steps play via a NAMED cadence constant, decoupled from
 * CPU speed. This is the "fixed timestep, variable rendering" game-loop pattern.
 *
 * STEP_HZ is the single knob that maps sim-steps to wall-clock, replacing the
 * original Rest/SPEEDCONST relationship. It is pure config, never a function of
 * the machine.
 */

/**
 * How many banana sim-steps to advance per real second of animation.
 * The original's `Rest .02` per step implies ~50 steps/sec on calibrated
 * hardware; we adopt that as the default display cadence. Changing this changes
 * only playback speed, never the trajectory (which is fixed-Δt deterministic).
 */
export const STEP_HZ = 50;

export interface Accumulator {
  /** leftover time (seconds) not yet consumed into steps */
  carry: number;
}

export function createAccumulator(): Accumulator {
  return { carry: 0 };
}

/**
 * Given elapsed real seconds, return how many whole sim-steps to advance and
 * the updated accumulator. Pure. A long frame yields multiple steps; a short
 * one may yield zero and accumulate carry. Clamped to avoid a "spiral of death"
 * after a long stall.
 */
export function stepsForElapsed(
  acc: Accumulator,
  elapsedSeconds: number,
  stepHz = STEP_HZ,
  maxSteps = 240,
): { steps: number; acc: Accumulator } {
  const perStep = 1 / stepHz;
  const EPS = perStep * 1e-9; // tolerance for float drift at exact boundaries
  let carry = acc.carry + Math.max(0, elapsedSeconds);
  let steps = 0;
  while (carry + EPS >= perStep && steps < maxSteps) {
    carry -= perStep;
    steps++;
  }
  if (carry < 0) carry = 0;
  // If we hit the clamp, drop the backlog rather than spiralling.
  if (steps >= maxSteps) carry = 0;
  return { steps, acc: { carry } };
}
