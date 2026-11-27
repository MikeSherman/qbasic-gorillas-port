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

describe('GetInputs rules (G3), round start (G6) and game over data (G5)', () => {
  it('normalizeName: empty -> default, otherwise the first 10 characters', async () => {
    const { normalizeName } = await import('./game.ts');
    expect(normalizeName('', 'Player 1')).toBe('Player 1');
    expect(normalizeName('Alexandria the Great', 'Player 1')).toBe('Alexandria');
    expect(normalizeName('Zed', 'Player 2')).toBe('Zed');
  });

  it('parseRounds follows 1055-1067: VAL(LEFT$(s,2)), re-ask unless > 0 and under 3 chars, empty = 3', async () => {
    const { parseRounds } = await import('./game.ts');
    expect(parseRounds('')).toBe(3);
    expect(parseRounds('7')).toBe(7);
    expect(parseRounds('12')).toBe(12);
    expect(parseRounds('0')).toBeUndefined();
    expect(parseRounds('abc')).toBeUndefined();
    expect(parseRounds('123')).toBeUndefined();
    expect(parseRounds('-4')).toBeUndefined();
  });

  it('startRound carries the generator state and opens with the opponent of the last thrower', async () => {
    const { startRound, DEFAULT_CONFIG } = await import('./game.ts');
    const cfg = { ...DEFAULT_CONFIG, seed: 2024, roundSeed: () => 7 };
    const r1 = startRound(cfg, createGame({ seed: 1 }).rngState, 1, { 1: 0, 2: 0 });
    expect(r1.current).toBe(1);
    const r2 = startRound(cfg, r1.rngState, 2, { 1: 1, 2: 0 }, 1);
    expect(r2.current).toBe(2);
    expect(r2.scores).toEqual({ 1: 1, 2: 0 });
    expect(r2.round).toBe(2);
    // the seed comes from the injected source, not from nextRoundSeed
    const same = startRound({ ...cfg, roundSeed: () => 7 }, r1.rngState, 5, { 1: 0, 2: 0 });
    expect(same.cityscape).toEqual(r2.cityscape);
  });

  it('a hit opens the next round for the opponent of the thrower (J carries)', () => {
    const g = createGame({ seed: 7 });
    const r = step(g, { angleDeg: 45, velocity: 1 }, emptyBuffer(g)); // P1 self-hit
    expect(r.state.round).toBe(2);
    expect(r.state.current).toBe(2);
  });

  it('finalScores and timerSeed', async () => {
    const { finalScores, timerSeed, isGameOver } = await import('./game.ts');
    expect(finalScores({ player1Name: 'A', player2Name: 'B' }, { 1: 2, 2: 1 })).toEqual({ names: ['A', 'B'], scores: [2, 1] });
    // 3723.5 s = 67767.7 ticks of 1/18.2 s -> 67768 ticks, stored as a SINGLE (a real QB64 TIMER is such a value)
    expect(timerSeed(new Date(2026, 0, 1, 1, 2, 3, 500), 'qb64')).toBe(Math.fround(67768 / 18.2));
    expect(timerSeed(new Date(2026, 0, 1, 0, 0, 0, 0), 'qb64')).toBe(0);
    expect(isGameOver(createGame({ seed: 1 }))).toBe(false);
  });
});
