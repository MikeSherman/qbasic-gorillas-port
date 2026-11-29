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
 *  - Angle and velocity input > 360 is cleared by GetNum# (src/sim/get-num.ts, used by the UI in
 *    src/ui/flow.ts); the reducer treats an out-of-range angle as an invalid move.
 */

import { QBasicRng, INITIAL_STATE } from './rng.ts';
import { cint } from './qb-math.ts';
import { DEFAULT_TARGET, type RenderTarget } from './target.ts';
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
  /** NumGames: rounds to play (GetInputs 'Play to how many total points', default 3) */
  rounds: number;
  /** Player1$ / Player2$, at most 10 characters (see normalizeName) */
  player1Name: string;
  player2Name: string;
  /**
   * Seed for round r > 1, standing in for the original's per-round RANDOMIZE (TIMER) (1741).
   * Injectable: a real game passes `() => timerSeed()`; the default is the reproducible nextRoundSeed.
   */
  roundSeed?: (round: number) => number;
  gravity: number;
  /** raster target: changes gameplay (collision reads drawn pixels), so it is part of every replay/campaign key */
  target: RenderTarget;
  width: number;
  height: number;
  sunHeight: number;
}

export const DEFAULT_CONFIG: Omit<GameConfig, 'seed'> = {
  rounds: 3,
  player1Name: 'Player 1',
  player2Name: 'Player 2',
  gravity: DEFAULT_GRAVITY,
  target: DEFAULT_TARGET,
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
  return startRound({ ...DEFAULT_CONFIG, ...partial }, rngState, 1, { 1: 0, 2: 0 });
}

/**
 * The head of PlayGame's round loop (1735-1745): RANDOMIZE, MakeCityScape, PlaceGorillas, with the
 * generator state carried in and J carried over: the round opens with the opponent of the last
 * thrower (Player 1 in a new game). Used by createGame, finishThrow and match-frames.
 *
 * @param lastThrower who threw last in the previous round (omit for round 1)
 */
export function startRound(
  config: GameConfig,
  rngState: number,
  round: number,
  scores: { 1: number; 2: number },
  lastThrower?: PlayerId,
): GameState {
  const seed = round === 1 ? config.seed : (config.roundSeed ?? ((r) => nextRoundSeed(config.seed, r)))(round);
  const rng = QBasicRng.fromState(rngState);
  rng.randomize(seed);
  const cityscape = generateCityscape(rng);
  return {
    config,
    cityscape,
    wind: cityscape.wind,
    rngState: rng.getSeed(),
    current: lastThrower === undefined ? 1 : otherPlayer(lastThrower), // Player 1 throws first [VS]
    scores: { ...scores },
    round,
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
      return {
        state: startRound(state.config, state.rngState, round, scores, state.current),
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
 * Deterministic per-round seed derivation, the default for GameConfig.roundSeed (reproducible
 * matches, tests, demos). The original re-seeds from TIMER each round; a real game injects `timerSeed`.
 */
export function nextRoundSeed(baseSeed: number, round: number): number {
  return (baseSeed * 31 + round * 2654435761) >>> 0;
}

export { OBJECTCOLOR, BACKATTR };

/** GetInputs 1027-1049: an empty name becomes the default, otherwise the first 10 characters. */
export function normalizeName(raw: string, fallback: string): string {
  return raw === '' ? fallback : raw.slice(0, 10);
}

/**
 * GetInputs 1055-1067: NumGames = VAL(LEFT$(game$, 2)), asked again until
 * `NumGames > 0 AND LEN(game$) < 3 OR LEN(game$) = 0`; 0 (empty input) becomes 3.
 * Returns undefined where the original would ask again.
 */
export function parseRounds(raw: string): number | undefined {
  const n = Number.parseFloat(raw.slice(0, 2));
  const val = Number.isNaN(n) ? 0 : n;
  if (!((val > 0 && raw.length < 3) || raw.length === 0)) return undefined;
  return val === 0 ? 3 : Math.round(val);
}

/** True once NumGames rounds have been played (the loop at 1735 has ended). */
export const isGameOver = (state: GameState): boolean => state.over;

/** The data of the GAME OVER screen (1791-1817): both names with their scores. */
export function finalScores(
  config: Pick<GameConfig, 'player1Name' | 'player2Name'>,
  scores: { 1: number; 2: number },
): { names: [string, string]; scores: [number, number] } {
  return { names: [config.player1Name, config.player2Name], scores: [scores[1], scores[2]] };
}

/**
 * What `RANDOMIZE (TIMER)` seeds with, as QB64 computes TIMER (libqb.cpp func_timer, no accuracy argument):
 * seconds since local midnight rounded to a tick of 1/18.2 s (round half even, as fistp does), stored as a
 * SINGLE. Checked against 80 readings of a real QB64 TIMER (plus the edge values of qb64-timer-edges.txt). RANDOMIZE mixes the double's high word, so a
 * plain milliseconds value would give another level. Pass it as GameConfig.roundSeed for a real game.
 * QB64 wraps before rounding, so from 23:59:59.973 it reads 86400 (libqb.cpp; kept). Run on real QB64 across both edges
 * (src/sim/__fixtures__/qb64-timer-edges.txt): 86400 at 23:59:59.973, 0 next, exactly 43200 at 11:59:59.973. QB64 waits for a second tick
 * before it reads localtime() (libqb.cpp 27549), so its launch-second base equals the wall clock to a tick, not a truncation.
 *
 * Target 'qbasic': real QBasic's TIMER is the DOS time (INT 21h AH=2Ch) in hundredths, so it steps by 0.05/0.06 s
 * and never reads n/18.2. DOS keeps the BIOS tick count, set from the clock as DOSBox-X's AH=2Dh does
 * (ticks = floor(csec * 1193182/6553600)), and AH=2Ch turns ticks back into hundredths by truncation. Checked against
 * real QBasic at both edges (src/sim/__fixtures__/qbasic-timer-edges.txt): the last value before midnight is
 * 86399.79 (up to 23:59:59.85; from .86 the BIOS day has wrapped to 0) and exact noon reads 43199.98.
 * shortcut: the tick phase is DOSBox-X's TIME setting; a real PC sets ticks at boot from the RTC with its own phase.
 */
export function timerSeed(now: Date = new Date(), target: RenderTarget = DEFAULT_TARGET): number {
  const ms = ((now.getHours() * 60 + now.getMinutes()) * 60 + now.getSeconds()) * 1000 + now.getMilliseconds();
  if (target === 'qbasic') return Math.fround(dosHundredths(Math.floor((ms % 86400000) / 10)) / 100);
  return Math.fround(cint(((ms % 86400000) / 1000) * 18.2) / 18.2);
}

/** DOS time of day in hundredths for a clock set to `csec` hundredths (DOSBox-X dos.cpp AH=2Dh then AH=2Ch). */
function dosHundredths(csec: number): number {
  const PIT_TICK_RATE = 1193182;
  const t = Math.floor(csec * (PIT_TICK_RATE / 6553600));
  // the BIOS day is 0x1800B0 ticks: a running clock reads tick 0 from there (23:59:59.86 on), as the probe saw it wrap
  const ticks = t >= 0x1800b0 ? 0 : t;
  return Math.floor((100 / (PIT_TICK_RATE / 65536)) * ticks);
}
