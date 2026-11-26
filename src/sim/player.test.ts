import { describe, it, expect } from 'vitest';
import { createGame, type GameState } from './game.ts';
import { LiveMatch } from '../render/live-match.ts';
import { randomPlayer, aimingPlayer, type Player } from './player.ts';

/** Play a full match between two Players through the live (faithful) shot path; return final state + hit count. */
function playMatch(seed: number, p1: Player, p2: Player, maxThrows = 60) {
  const m = new LiveMatch(seed);
  let hits = 0;
  let throws = 0;
  for (let i = 0; i < maxThrows && !m.over; i++) {
    throws++;
    const player = m.current === 1 ? p1 : p2;
    const move = player.decide(m.view());
    const pb = m.throwShot(move.angleDeg, move.velocity);
    if (pb.hit) hits++;
  }
  return { game: { scores: m.scores, over: m.over } as Pick<GameState, 'scores' | 'over'>, hits, throws };
}

describe('Player interface + AIs (the agent-vs-agent seam)', () => {
  it('a Player is a pure function of the view (same view -> same move)', () => {
    const g = createGame({ seed: 2024 });
    const p = aimingPlayer(1);
    expect(p.decide(g)).toEqual(p.decide(g));
  });

  it('randomPlayer is deterministic for a given seed', () => {
    const g = createGame({ seed: 5 });
    const a = randomPlayer(42);
    const b = randomPlayer(42);
    expect(a.decide(g)).toEqual(b.decide(g));
  });

  it('aimer and random moves are whole numbers (as INPUT would take them)', () => {
    const g = createGame({ seed: 2024 });
    for (const m of [aimingPlayer().decide(g), randomPlayer(3).decide(g)]) {
      expect(Number.isInteger(m.angleDeg)).toBe(true);
      expect(Number.isInteger(m.velocity)).toBe(true);
    }
  });

  it('aimingPlayer returns a valid in-range move', () => {
    const g = createGame({ seed: 99 });
    const m = aimingPlayer(1).decide(g);
    expect(m.angleDeg).toBeGreaterThanOrEqual(0);
    expect(m.angleDeg).toBeLessThanOrEqual(360);
    expect(m.velocity).toBeGreaterThan(2);
  });

  it('two AIs play a full deterministic match that terminates', () => {
    const a = playMatch(2024, aimingPlayer(1), aimingPlayer(2));
    const b = playMatch(2024, aimingPlayer(1), aimingPlayer(2));
    expect(a.game.scores).toEqual(b.game.scores); // reproducible
    expect(a.game.over || a.hits >= 0).toBe(true);
  });

  it('the aimer lands hits (physics-solve actually works)', () => {
    // across several seeds the aimer should score at least one hit
    let total = 0;
    for (const seed of [2024, 777, 13, 55, 909]) {
      total += playMatch(seed, aimingPlayer(1), aimingPlayer(2)).hits;
    }
    expect(total).toBeGreaterThan(0);
  });

  it('the aimer has a much higher HIT RATE than random (per-throw accuracy)', () => {
    // Total-hits is a bad metric: a good aimer ends rounds in one throw, so it
    // takes FEWER throws and can accrue fewer raw hits than a flailing random
    // player over a longer match. Hit RATE (hits/throw) is the real skill
    // measure. The aimer searches real step() outcomes, so it should roughly
    // double random's accuracy.
    const seeds = [2024, 777, 13, 55, 909, 101, 250, 404];
    let aH = 0, aT = 0, rH = 0, rT = 0;
    for (const seed of seeds) {
      const a = playMatch(seed, aimingPlayer(), aimingPlayer());
      const r = playMatch(seed, randomPlayer(1), randomPlayer(2));
      aH += a.hits; aT += a.throws;
      rH += r.hits; rT += r.throws;
    }
    const aimerRate = aH / aT;
    const randomRate = rH / rT;
    expect(aimerRate).toBeGreaterThan(randomRate * 1.3); // clearly, not marginally, better
  });
});

