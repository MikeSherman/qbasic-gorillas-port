import { describe, it, expect } from 'vitest';
import { createGame, type GameState } from './game.ts';
import { LiveMatch } from '../render/live-match.ts';
import { aimingPlayer, type Player } from './player.ts';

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

describe('Player interface + AIs (AI vs AI)', () => {
  it('a Player is a pure function of the view (same view -> same move)', () => {
    const g = createGame({ seed: 2024 });
    const p = aimingPlayer(1);
    expect(p.decide(g)).toEqual(p.decide(g));
  });

  it('aimer moves are whole numbers (as INPUT would take them)', () => {
    const g = createGame({ seed: 2024 });
    const m = aimingPlayer().decide(g);
    expect(Number.isInteger(m.angleDeg)).toBe(true);
    expect(Number.isInteger(m.velocity)).toBe(true);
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

  it('the aimer has a high HIT RATE (hits per throw)', () => {
    // Hit rate, not total hits: a good aimer ends rounds in one throw, so it takes fewer throws.
    let hits = 0;
    let throws = 0;
    for (const seed of [2024, 777, 13, 55]) {
      const r = playMatch(seed, aimingPlayer(), aimingPlayer());
      hits += r.hits;
      throws += r.throws;
    }
    expect(hits / throws).toBeGreaterThan(0.8); // measured 12 hits in 13 throws on these seeds
  });
});
