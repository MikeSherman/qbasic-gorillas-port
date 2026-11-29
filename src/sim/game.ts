/**
 * Game configuration, round setup and the small pure helpers of GORILLA.BAS's GetInputs and PlayGame
 * that the page and the headless tools share: createGame and startRound (RANDOMIZE, MakeCityScape,
 * PlaceGorillas, in the original's RNG order), nextRoundSeed, normalizeName, parseRounds,
 * finalScores and timerSeed. Nothing here touches the DOM or global RNG state.
 *
 * The shipped throw path is doShot in play-shot.ts, driven by src/ui/flow.ts and checked against
 * the originals. Rules ported from GORILLA.BAS:
 *  - Player 1 throws first (J starts 1, flips to 0 => Tosser = Player 1).
 *  - Player 2's angle is mirrored: effective angle = 180 - angle.
 *  - Fixed number of ROUNDS (default 3); scores accumulate; NOT first-to-N.
 *  - Self-hit awards the point to the OPPONENT.
 *  - Angle and velocity input > 360 is cleared by GetNum# (src/sim/get-num.ts, used by the UI in
 *    src/ui/flow.ts).
 */

import { QBasicRng, INITIAL_STATE } from './rng.ts';
import { cint } from './qb-math.ts';
import { DEFAULT_TARGET, type RenderTarget } from './target.ts';
import { generateCityscape, type Cityscape } from './cityscape.ts';
import { OBJECTCOLOR, BACKATTR } from './collision.ts';

/** GetInputs gravity default, as the original prints it. */
const DEFAULT_GRAVITY = 9.8;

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
function otherPlayer(p: PlayerId): PlayerId {
  return p === 1 ? 2 : 1;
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
