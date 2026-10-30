/**
 * Deterministic projectile trajectory, ported verbatim from GORILLA.BAS
 * FUNCTION PlotShot.
 *
 * Original QBasic (authoritative reference):
 *   InitXVel# = COS(Angle#) * Velocity
 *   InitYVel# = SIN(Angle#) * Velocity
 *   x# = StartXPos + (InitXVel# * t#) + (.5 * (Wind / 5) * t# ^ 2)
 *   y# = StartYPos + ((-1*(InitYVel# * t#)) + (.5 * gravity# * t# ^ 2))
 *        * (ScrHeight / 350)
 *   t# = t# + .1
 *
 * KEY FIDELITY FACTS (research source: gorilla-research-findings):
 *  - Wind is a horizontal ACCELERATION = Wind / 5, not a velocity.
 *  - Gravity default 9.8 (user-settable in original).
 *  - Vertical displacement is scaled by ScrHeight / 350. For the target
 *    EGA mode (SCREEN 9, 640x350) this factor is exactly 1.0. (CGA 200-line
 *    mode would be ~0.571; CGA is out of scope.)
 *  - The timestep is FIXED at t += 0.1 and is independent of wall-clock.
 *    Wall-clock only paces the display in the original; the physics is fully
 *    deterministic in t. A faithful port therefore uses a fixed-step
 *    integrator and never ties physics to real elapsed time.
 *  - Angle is in RADIANS (QBasic trig uses radians). Callers convert from the
 *    game's degree input before calling.
 *  - Y grows DOWNWARD (screen coordinates), matching QBasic's pixel space.
 */

export const FIXED_DT = 0.1;
export const DEFAULT_GRAVITY = 9.8;
export const EGA_SCR_HEIGHT = 350; // target fidelity mode -> scale factor 1.0

export interface ShotParams {
  startX: number;
  startY: number;
  /** launch angle in RADIANS */
  angle: number;
  velocity: number;
  /** wind value as in the original; horizontal accel = wind / 5 */
  wind: number;
  gravity?: number;
  scrHeight?: number;
}

export interface Point {
  x: number;
  y: number;
  t: number;
}

/** Position of the shot at parametric time t (pure, no state). */
export function shotPositionAt(params: ShotParams, t: number): Point {
  const gravity = params.gravity ?? DEFAULT_GRAVITY;
  const scrHeight = params.scrHeight ?? EGA_SCR_HEIGHT;
  const initXVel = Math.cos(params.angle) * params.velocity;
  const initYVel = Math.sin(params.angle) * params.velocity;

  const x = params.startX + initXVel * t + 0.5 * (params.wind / 5) * t * t;
  const y =
    params.startY +
    (-1 * (initYVel * t) + 0.5 * gravity * t * t) * (scrHeight / 350);

  return { x, y, t };
}

/**
 * Generate the trajectory as discrete fixed-step samples, exactly as the
 * original advances it (t starts at FIXED_DT and increments by FIXED_DT).
 * The caller supplies a stop predicate (pixel collision in the full sim);
 * maxSteps guards against runaway.
 */
export function* trajectory(
  params: ShotParams,
  stop: (p: Point) => boolean,
  maxSteps = 100000,
): Generator<Point> {
  let t = FIXED_DT;
  for (let i = 0; i < maxSteps; i++) {
    const p = shotPositionAt(params, t);
    yield p;
    if (stop(p)) return;
    t += FIXED_DT;
  }
}
