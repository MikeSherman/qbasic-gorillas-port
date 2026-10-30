/**
 * Player abstraction + AI players — the agent-vs-agent seam (option d).
 *
 * A Player is a pure function from an observable GameView to a Move. Because
 * step() is pure and takes an explicit Move, a human input and an AI are
 * INTERCHANGEABLE: the same match loop drives either. This is the whole point
 * of designing the engine as state + reducer from day one.
 *
 * Two AIs ship here:
 *  - randomPlayer: a baseline (uniform angle/velocity) for smoke/variety.
 *  - aimingPlayer: searches candidate shots through the REAL reducer (step)
 *    against the actual scene and picks one that genuinely lands a hit —
 *    verifying against reality, not an idealized physics model.
 */

import { step, type GameState, type Move, type PlayerId } from './game.ts';
import { rasterizeScene } from '../render/scene.ts';

/** What a Player may observe. Deliberately the full state for now (both AIs are
 * trusted); a fog-of-war view could narrow this later. */
export type GameView = Readonly<GameState>;

export interface Player {
  readonly name: string;
  decide(view: GameView): Move;
}

/** Deterministic tiny PRNG so AI choices are reproducible per match. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic hash of a view -> a stable [0,1) jitter, so decide() stays a
 * pure function of the view (no mutating RNG, no call-order dependence). */
function viewJitter(view: GameState): number {
  const g = view.cityscape.leftGorilla;
  let h = (view.wind * 73856093) ^ (g.x * 19349663) ^ (view.round * 83492791) ^ (view.current * 2654435761);
  h = (h ^ (h >>> 13)) >>> 0;
  return h / 4294967296;
}

export function randomPlayer(seed = 1): Player {
  const rnd = mulberry32(seed);
  return {
    name: 'random',
    decide: () => ({ angleDeg: 20 + Math.floor(rnd() * 60), velocity: 40 + Math.floor(rnd() * 60) }),
  };
}

/**
 * Aiming AI (ENGINE-BASED): instead of trusting an idealized physics model, it
 * tries candidate shots through the REAL reducer (step) against the actual
 * rasterized scene and picks one that genuinely lands a hit on the opponent —
 * verifying against reality (pixel-buffer collision + buildings), not a proxy
 * model. If no candidate hits outright, it falls back to the shot whose real
 * impact point lands closest to the opponent gorilla.
 *
 * Pure: deterministic for a given view (candidate grid is fixed; a view-hashed
 * tie-break keeps it stable), so decide() satisfies the Player contract.
 */
export function aimingPlayer(_seed = 1, velocities = [60, 72, 85, 95]): Player {
  return {
    name: 'aimer',
    decide: (view: GameState): Move => {
      const me: PlayerId = view.current;
      const foe = me === 1 ? view.cityscape.rightGorilla : view.cityscape.leftGorilla;
      const buf = rasterizeScene(view.cityscape);

      let bestMove: Move = { angleDeg: 45, velocity: velocities[1]! };
      let bestMiss = Infinity;
      let hitMove: Move | null = null;
      let hitScore = Infinity;

      for (const velocity of velocities) {
        for (let aDeg = 20; aDeg <= 88; aDeg += 0.5) {
          const candidate: Move = { angleDeg: aDeg, velocity };
          const r = step(view, candidate, buf);
          const last = r.path[r.path.length - 1];
          if (!last) continue;
          const miss = Math.hypot(last.x - foe.x, last.y - foe.y);
          if (r.outcome.type === 'hit' && r.outcome.victim !== me) {
            // a real hit on the opponent — prefer the one closest to dead-centre
            if (miss < hitScore) {
              hitScore = miss;
              hitMove = candidate;
            }
          }
          if (miss < bestMiss) {
            bestMiss = miss;
            bestMove = candidate;
          }
        }
      }
      // view-hashed sub-degree jitter keeps rallies varied but deterministic
      const chosen = hitMove ?? bestMove;
      const jitter = (viewJitter(view) - 0.5) * 0.4;
      return { angleDeg: Math.max(0, Math.min(360, chosen.angleDeg + jitter)), velocity: chosen.velocity };
    },
  };
}

