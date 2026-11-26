/**
 * Game state + reducer with a pure `step(move)` turn API.
 *
 * This is the deterministic turn engine. It ties together the sim modules
 * (rng -> cityscape, trajectory, collision) behind a single pure function:
 *
 *     step(state, move) -> { state, outcome }
 *
 * DESIGN INTENT (option d / agent-vs-agent): because `step` is pure and takes
 * an explicit Move, a human input and an agent-produced input are
 * interchangeable. A Player is just `(view) => Move`. Nothing here touches the
 * DOM, the clock, or global RNG state -- so a whole match replays identically
 * from (seed, moves[]). That is the turn API seam the renderer and any future
 * AI plug into.
 *
 * Rules ported from GORILLA.BAS [VS] (gorilla-research-findings):
 *  - Player 1 throws first (J starts 1, flips to 0 => Tosser = Player 1).
 *  - Player 2's angle is mirrored: effective angle = 180 - angle.
 *  - Fixed number of ROUNDS (default 3); scores accumulate; NOT first-to-N.
 *  - Self-hit awards the point to the OPPONENT.
 *  - Velocity < 2 is an immediate self-hit.
 *  - Angle input > 360 is rejected (validation lives at the input boundary;
 *    the reducer treats an out-of-range angle as an invalid move).
 */

import { QBasicRng, INITIAL_STATE } from './rng.ts';
import { generateCityscape, type Cityscape } from './cityscape.ts';
import { shotPositionAt, FIXED_DT, DEFAULT_GRAVITY } from './trajectory.ts';
import {
  classifyPoint,
  type AttrBuffer,
  OBJECTCOLOR,
  BACKATTR,
} from './collision.ts';

export type PlayerId = 1 | 2;

export interface Move {
  /** launch angle in DEGREES as the player enters it (QBasic input space) */
  angleDeg: number;
  velocity: number;
}

export interface GameConfig {
  seed: number;
  rounds: number;
  gravity: number;
  width: number;
  height: number;
  sunHeight: number;
}

export const DEFAULT_CONFIG: Omit<GameConfig, 'seed'> = {
  rounds: 3,
  gravity: DEFAULT_GRAVITY,
  width: 640,
  height: 350,
  sunHeight: 39,
};

export interface GameState {
  config: GameConfig;
  cityscape: Cityscape;
  wind: number;
  /** QBasicRng state after generating this round's level (carried into the next RANDOMIZE) */
  rngState: number;
  /** whose turn it is to throw */
  current: PlayerId;
  scores: { 1: number; 2: number };
  round: number; // 1-based
  /** true once all rounds are played */
  over: boolean;
}

export type ThrowOutcome =
  | { type: 'miss' }
  | { type: 'hit'; victim: PlayerId; scorer: PlayerId }
  | { type: 'invalid'; reason: string };

export interface StepResult {
  state: GameState;
  outcome: ThrowOutcome;
  /** sampled banana path (for the renderer to animate); last point is impact */
  path: { x: number; y: number; t: number }[];
}

/**
 * Create the initial state for a new game. Deterministic from config.seed:
 * `RANDOMIZE seed` then MakeCityScape (skyline, windows, wind) then
 * PlaceGorillas, in the original's RNG order, so the level equals QB64's.
 *
 * @param rngState generator state carried from the previous round. RANDOMIZE
 *   keeps the low byte of the current state, so rounds after the first must
 *   pass it for parity with the original. Omit for a fresh process.
 */
export function createGame(
  partial: { seed: number } & Partial<GameConfig>,
  rngState: number = INITIAL_STATE,
): GameState {
  const config: GameConfig = { ...DEFAULT_CONFIG, ...partial };
  const rng = QBasicRng.fromState(rngState);
  rng.randomize(config.seed);
  const cityscape = generateCityscape(rng);
  return {
    config,
    cityscape,
    wind: cityscape.wind,
    rngState: rng.getSeed(),
    current: 1, // Player 1 throws first [VS]
    scores: { 1: 0, 2: 0 },
    round: 1,
    over: false,
  };
}
/** The effective launch angle after the Player-2 mirror [VS]. */
export function effectiveAngleDeg(player: PlayerId, angleDeg: number): number {
  return player === 2 ? 180 - angleDeg : angleDeg;
}

function otherPlayer(p: PlayerId): PlayerId {
  return p === 1 ? 2 : 1;
}

/**
 * Advance the game by one throw. Pure: same (state, move, buffer) -> same result.
 *
 * @param buffer the rendered scene's attribute buffer, used for POINT-style
 *   collision. The gorilla silhouettes must be stamped with OBJECTCOLOR and the
 *   skyline with building attributes for hits to register (the renderer owns
 *   this). Tests can supply a DenseAttrBuffer directly.
 */
export function step(state: GameState, move: Move, buffer: AttrBuffer): StepResult {
  if (state.over) {
    return { state, outcome: { type: 'invalid', reason: 'game is over' }, path: [] };
  }
  if (!(move.angleDeg >= 0 && move.angleDeg <= 360)) {
    return { state, outcome: { type: 'invalid', reason: 'angle out of range' }, path: [] };
  }

  const thrower = state.current;
  const opponent = otherPlayer(thrower);

  // Velocity < 2 -> immediate self-hit [VS].
  if (move.velocity < 2) {
    return finishThrow(state, { type: 'hit', victim: thrower, scorer: opponent }, []);
  }

  const start = thrower === 1 ? state.cityscape.leftGorilla : state.cityscape.rightGorilla;
  const angleRad = (effectiveAngleDeg(thrower, move.angleDeg) / 180) * Math.PI;

  const params = {
    startX: start.x,
    startY: start.y,
    angle: angleRad,
    velocity: move.velocity,
    wind: state.wind,
    gravity: state.config.gravity,
    scrHeight: state.config.height,
  };

  const path: { x: number; y: number; t: number }[] = [];
  let t = FIXED_DT;
  const maxT = 100000;
  // Launch clearance: the banana spawns inside the thrower's own gorilla
  // sprite, so collision sampling must not begin until the shot has fully left
  // that sprite's BOUNDING BOX -- otherwise a throw self-hits the thrower's own
  // head/arms/body (reproduces the original's LookX/LookY launch offset). The
  // box must cover the whole detailed sprite (feet at start.y; body/head rise
  // ~32px above; arms span ~+-12px), with margin, else a growing sprite
  // re-introduces instant self-hits.
  const CLR_HALF_W = 16;
  const CLR_UP = 36;
  const CLR_DOWN = 4;
  const inOwnSprite = (x: number, y: number): boolean =>
    x >= start.x - CLR_HALF_W &&
    x <= start.x + CLR_HALF_W &&
    y >= start.y - CLR_UP &&
    y <= start.y + CLR_DOWN;
  let cleared = false;
  for (let i = 0; i < maxT; i++) {
    const p = shotPositionAt(params, t);
    path.push(p);

    // Off the sides or past the bottom -> miss (left the play area).
    if (p.x < 0 || p.x > state.config.width || p.y > state.config.height) {
      return finishThrow(state, { type: 'miss' }, path);
    }

    if (!cleared) {
      if (!inOwnSprite(p.x, p.y)) {
        cleared = true;
      } else {
        // still inside the thrower's own sprite box; do not sample collision
        t += FIXED_DT;
        continue;
      }
    }

    const c = classifyPoint(buffer, p.x, p.y, state.config.sunHeight);
    if (c.kind === 'gorilla') {
      // Which gorilla? Nearest by x. The thrower hitting its own => self-hit.
      const victim = nearestGorilla(state, p.x);
      const scorer = victim === thrower ? opponent : thrower;
      return finishThrow(state, { type: 'hit', victim, scorer }, path);
    }
    if (c.kind === 'impact') {
      return finishThrow(state, { type: 'miss' }, path);
    }
    // 'sun-passthrough' and 'miss' continue the flight.
    t += FIXED_DT;
  }
  return finishThrow(state, { type: 'miss' }, path);
}

function nearestGorilla(state: GameState, x: number): PlayerId {
  const dl = Math.abs(x - state.cityscape.leftGorilla.x);
  const dr = Math.abs(x - state.cityscape.rightGorilla.x);
  return dl <= dr ? 1 : 2;
}

/** Apply scoring + turn/round advancement for a completed throw. */
function finishThrow(
  state: GameState,
  outcome: ThrowOutcome,
  path: { x: number; y: number; t: number }[],
): StepResult {
  if (outcome.type === 'invalid') return { state, outcome, path };

  const scores = { ...state.scores };
  let round = state.round;
  let over = state.over;

  if (outcome.type === 'hit') {
    scores[outcome.scorer] += 1;
    // A hit ends the round; regenerate the scene for the next round, or end.
    if (round >= state.config.rounds) {
      over = true;
    } else {
      round += 1;
      const next = createGame({ ...state.config, seed: nextRoundSeed(state.config.seed, round) }, state.rngState);
      return {
        state: { ...next, scores, round, over: false },
        outcome,
        path,
      };
    }
  }

  // Miss (or terminal hit): pass the turn to the other player.
  return {
    state: { ...state, scores, round, over, current: otherPlayer(state.current) },
    outcome,
    path,
  };
}

/**
 * Deterministic per-round seed derivation. The original re-seeds from TIMER
 * each round; for our deterministic port we derive each round's seed from the
 * base seed + round number so a whole match is reproducible from one seed.
 */
export function nextRoundSeed(baseSeed: number, round: number): number {
  return (baseSeed * 31 + round * 2654435761) >>> 0;
}

export { OBJECTCOLOR, BACKATTR };
