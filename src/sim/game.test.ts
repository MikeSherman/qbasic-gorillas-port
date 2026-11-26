import { describe, it, expect } from 'vitest';
import {
  createGame,
  step,
  effectiveAngleDeg,
  nextRoundSeed,
  type GameState,
  type Move,
} from './game.ts';
import { DenseAttrBuffer, OBJECTCOLOR } from './collision.ts';
import { QBasicRng } from './rng.ts';
import { generateCityscape } from './cityscape.ts';
import { rasterizeScene } from '../render/scene.ts';

/** A buffer with both gorillas stamped as OBJECTCOLOR so hits can register. */
function bufferFor(state: GameState): DenseAttrBuffer {
  const b = new DenseAttrBuffer(state.config.width, state.config.height);
  const stamp = (x: number, y: number) => b.fillRect(x - 6, y - 6, 12, 12, OBJECTCOLOR);
  stamp(state.cityscape.leftGorilla.x, state.cityscape.leftGorilla.y);
  stamp(state.cityscape.rightGorilla.x, state.cityscape.rightGorilla.y);
  return b;
}

const emptyBuffer = (s: GameState) => new DenseAttrBuffer(s.config.width, s.config.height);

describe('createGame (deterministic setup)', () => {
  it('same seed -> identical initial state', () => {
    expect(createGame({ seed: 123 })).toEqual(createGame({ seed: 123 }));
  });

  it('Player 1 throws first [VS]', () => {
    expect(createGame({ seed: 1 }).current).toBe(1);
  });

  it('defaults to 3 rounds, zero scores', () => {
    const g = createGame({ seed: 1 });
    expect(g.config.rounds).toBe(3);
    expect(g.scores).toEqual({ 1: 0, 2: 0 });
    expect(g.round).toBe(1);
    expect(g.over).toBe(false);
  });
});

describe('effectiveAngleDeg (Player-2 mirror [VS])', () => {
  it('leaves Player 1 angle unchanged', () => {
    expect(effectiveAngleDeg(1, 45)).toBe(45);
  });
  it('mirrors Player 2 angle as 180 - angle', () => {
    expect(effectiveAngleDeg(2, 45)).toBe(135);
    expect(effectiveAngleDeg(2, 60)).toBe(120);
  });
});

describe('step validation', () => {
  it('rejects an angle > 360 as invalid', () => {
    const g = createGame({ seed: 5 });
    const r = step(g, { angleDeg: 400, velocity: 50 }, emptyBuffer(g));
    expect(r.outcome.type).toBe('invalid');
    expect(r.state).toBe(g); // unchanged
  });

  it('rejects a negative angle', () => {
    const g = createGame({ seed: 5 });
    expect(step(g, { angleDeg: -1, velocity: 50 }, emptyBuffer(g)).outcome.type).toBe('invalid');
  });
});

describe('step rules', () => {
  it('velocity < 2 is an immediate self-hit; point to opponent [VS]', () => {
    const g = createGame({ seed: 7 }); // current = P1
    const r = step(g, { angleDeg: 45, velocity: 1 }, emptyBuffer(g));
    expect(r.outcome).toEqual({ type: 'hit', victim: 1, scorer: 2 });
    // round 1 hit, rounds=3 -> advance round, P2 credited
    expect(r.state.scores).toEqual({ 1: 0, 2: 1 });
  });

  it('a miss passes the turn to the other player', () => {
    const g = createGame({ seed: 9 });
    const r = step(g, { angleDeg: 45, velocity: 50 }, emptyBuffer(g)); // empty buffer -> no hit
    expect(r.outcome.type).toBe('miss');
    expect(r.state.current).toBe(2);
  });

  it('is pure: same inputs -> same result', () => {
    const g = createGame({ seed: 11 });
    const move: Move = { angleDeg: 50, velocity: 60 };
    const buf = bufferFor(g);
    const a = step(g, move, buf);
    const b = step(g, move, buf);
    expect(a.state).toEqual(b.state);
    expect(a.outcome).toEqual(b.outcome);
    expect(a.path).toEqual(b.path);
  });

  it('produces a non-empty banana path for a real throw', () => {
    const g = createGame({ seed: 13 });
    const r = step(g, { angleDeg: 45, velocity: 50 }, emptyBuffer(g));
    expect(r.path.length).toBeGreaterThan(0);
  });

  it('REGRESSION: the thrower does not instantly self-hit its own gorilla at launch', () => {
    // The banana spawns inside the thrower's own silhouette; launch clearance
    // must suppress collision until it has left that bubble. With a sane shot
    // into open sky this must fly (miss), not register a 1-step self-hit.
    const g = createGame({ seed: 2024 });
    const buf = bufferFor(g); // both gorillas stamped OBJECTCOLOR
    const r = step(g, { angleDeg: 60, velocity: 55 }, buf);
    // Not an instant self-hit on step 1
    const instantSelfHit =
      r.outcome.type === 'hit' && r.outcome.victim === g.current && r.path.length <= 1;
    expect(instantSelfHit).toBe(false);
    expect(r.path.length).toBeGreaterThan(2);
  });

  it('REGRESSION: no instant self-hit with the DETAILED sprite across seeds/angles (growing-sprite clearance)', () => {
    // A bigger sprite must not re-open the launch self-hit hole: scan a grid of
    // shots against the real rasterized scene (detailed gorilla) and assert no
    // throw self-hits the thrower within the first few steps.
    for (const seed of [2024, 777, 13, 55, 909]) {
      const g = createGame({ seed });
      const buf = rasterizeScene(g.cityscape);
      for (let a = 15; a <= 89; a += 5) {
        for (const v of [20, 40, 60, 80]) {
          const r = step(g, { angleDeg: a, velocity: v }, buf);
          if (r.outcome.type === 'hit' && r.outcome.victim === g.current) {
            expect(r.path.length, `seed ${seed} a${a} v${v} early self-hit`).toBeGreaterThan(5);
          }
        }
      }
    }
  });

  it('game ends after the configured number of rounds', () => {
    let g = createGame({ seed: 21, rounds: 1 });
    const r = step(g, { angleDeg: 45, velocity: 1 }, emptyBuffer(g)); // self-hit ends round 1
    expect(r.state.over).toBe(true);
  });
});

describe('nextRoundSeed', () => {
  it('is deterministic and round-dependent', () => {
    expect(nextRoundSeed(100, 2)).toBe(nextRoundSeed(100, 2));
    expect(nextRoundSeed(100, 2)).not.toBe(nextRoundSeed(100, 3));
  });
  it('returns an unsigned 32-bit integer', () => {
    const s = nextRoundSeed(0xffffffff, 7);
    expect(s).toBeGreaterThanOrEqual(0);
    expect(s).toBeLessThanOrEqual(0xffffffff);
    expect(Number.isInteger(s)).toBe(true);
  });
});

describe('match replay (the agent-vs-agent seam)', () => {
  it('replays identically from (seed, moves) via repeated pure step calls', () => {
    const moves: Move[] = [
      { angleDeg: 45, velocity: 40 },
      { angleDeg: 50, velocity: 55 },
      { angleDeg: 30, velocity: 70 },
    ];
    const run = () => {
      let g = createGame({ seed: 2024, rounds: 3 });
      const outcomes: string[] = [];
      for (const m of moves) {
        if (g.over) break;
        const r = step(g, m, emptyBuffer(g));
        outcomes.push(r.outcome.type);
        g = r.state;
      }
      return { scores: g.scores, outcomes };
    };
    expect(run()).toEqual(run());
  });
});

describe('level generation (QB64 parity, see cityscape.test.ts)', () => {
  it('createGame wind and level come from MakeCityScape on RANDOMIZE seed', () => {
    const g = createGame({ seed: 2024 });
    expect(g.wind).toBe(4);
    expect(g.cityscape).toEqual(generateCityscape(new QBasicRng(2024)));
  });

  it('later rounds carry the generator state: RANDOMIZE keeps the low byte, like the original', () => {
    const g1 = createGame({ seed: 2024, rounds: 3 });
    const g2 = createGame({ seed: nextRoundSeed(2024, 2), rounds: 3 }, g1.rngState);
    const rng = QBasicRng.fromState(g1.rngState);
    rng.randomize(nextRoundSeed(2024, 2));
    expect(g2.cityscape).toEqual(generateCityscape(rng));
    expect(g2.rngState).toBe(rng.getSeed());
  });
});
