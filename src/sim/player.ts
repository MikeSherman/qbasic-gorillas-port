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

import type { GameState, Move, PlayerId } from './game.ts';
import { doShot, type GorillaBox } from './play-shot.ts';
import { copyBuffer, JournalBuffer } from '../render/live-match.ts';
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

export function randomPlayer(seed = 1): Player {
  const rnd = mulberry32(seed);
  return {
    name: 'random',
    decide: () => ({ angleDeg: 20 + Math.floor(rnd() * 60), velocity: 40 + Math.floor(rnd() * 60) }),
  };
}

/**
 * Aiming AI (ENGINE-BASED): tries whole-number (angle, velocity) candidates
 * through the SAME faithful shot layer the live game plays (doShot on the
 * rasterized scene) and picks one that really hits the opponent. With no hit it
 * falls back to the candidate whose impact point is closest to the opponent.
 * Angles and velocities are integers, as the original's INPUT path would take.
 *
 * Pure: the candidate grid is fixed and the scene buffer is rewound after every
 * trial, so decide() depends on the view only.
 * shortcut: searches the freshly rasterized scene, so craters left by earlier
 * misses in the round are not seen; fine for a demo AI, upgrade by passing the live buffer.
 */
export function aimingPlayer(_seed = 1, velocities = [60, 72, 85, 95]): Player {
  return {
    name: 'aimer',
    decide: (view: GameState): Move => {
      const me: PlayerId = view.current;
      const foe = me === 1 ? view.cityscape.rightGorilla : view.cityscape.leftGorilla;
      const c = view.cityscape;
      const gorillas: [GorillaBox, GorillaBox] = [
        { x: c.leftGorilla.x - 14, y: c.leftGorilla.y - 30 },
        { x: c.rightGorilla.x - 14, y: c.rightGorilla.y - 30 },
      ];
      const buf = copyBuffer(rasterizeScene(view.cityscape, [], view.config.target), new JournalBuffer(640, 350));
      buf.journal = [];

      let bestMove: Move = { angleDeg: 45, velocity: velocities[1]! };
      let bestMiss = Infinity;
      let hitMove: Move | null = null;
      let hitScore = Infinity;

      for (const velocity of velocities) {
        for (let aDeg = 20; aDeg <= 88; aDeg++) {
          let ix = Infinity;
          let iy = Infinity;
          const out = doShot(buf, { player: me, angle: aDeg, velocity, wind: view.wind, gorillas, target: view.config.target }, (kind, data) => {
            if (kind === 'flightend') {
              const p = (data as { impact: { x: number; y: number } }).impact;
              ix = p.x;
              iy = p.y;
            }
          });
          buf.rewind();
          const miss = Math.hypot(ix - foe.x, iy - foe.y);
          if (out.hit && out.victim !== me && miss < hitScore) {
            hitScore = miss;
            hitMove = { angleDeg: aDeg, velocity };
          }
          if (miss < bestMiss) {
            bestMiss = miss;
            bestMove = { angleDeg: aDeg, velocity };
          }
        }
      }
      return hitMove ?? bestMove;
    },
  };
}
