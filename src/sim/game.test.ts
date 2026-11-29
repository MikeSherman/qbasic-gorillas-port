import { describe, it, expect } from 'vitest';
import {
  createGame,
  nextRoundSeed,
} from './game.ts';
import { QBasicRng } from './rng.ts';
import { generateCityscape } from './cityscape.ts';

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

  it('finalScores and timerSeed', async () => {
    const { finalScores, timerSeed } = await import('./game.ts');
    expect(finalScores({ player1Name: 'A', player2Name: 'B' }, { 1: 2, 2: 1 })).toEqual({ names: ['A', 'B'], scores: [2, 1] });
    // 3723.5 s = 67767.7 ticks of 1/18.2 s -> 67768 ticks, stored as a SINGLE (a real QB64 TIMER is such a value)
    expect(timerSeed(new Date(2026, 0, 1, 1, 2, 3, 500), 'qb64')).toBe(Math.fround(67768 / 18.2));
    expect(timerSeed(new Date(2026, 0, 1, 0, 0, 0, 0), 'qb64')).toBe(0);
  });
});
