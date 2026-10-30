import { describe, it, expect } from 'vitest';
import { createGame } from '../sim/game.ts';
import { hudTexts, cellToPixel, TEXT_COLS } from './hud.ts';

describe('hudTexts', () => {
  const state = createGame({ seed: 2024 });

  it('places player names in the top corners (row 1)', () => {
    const t = hudTexts(state, { player1Name: 'Guardian', player2Name: 'Misterioso', current: 1 });
    const p1 = t.find((e) => e.text === 'Guardian')!;
    const p2 = t.find((e) => e.text === 'Misterioso')!;
    expect(p1.row).toBe(1);
    expect(p1.col).toBe(1);
    expect(p2.row).toBe(1);
    expect(p2.col).toBe(TEXT_COLS - 1 - 'Misterioso'.length);
  });

  it('shows the score centred on row 23 in n>Score<m form', () => {
    const t = hudTexts(state, { player1Name: 'A', player2Name: 'B', current: 1 });
    const score = t.find((e) => e.text.includes('>Score<'))!;
    expect(score.row).toBe(23);
    expect(score.align).toBe('center');
    expect(score.text).toBe('0>Score<0');
  });

  it('puts Angle/Velocity under the LEFT player when P1 is active', () => {
    const t = hudTexts(state, { player1Name: 'A', player2Name: 'B', current: 1, angle: 45, velocity: 50 });
    const ang = t.find((e) => e.text.startsWith('Angle:'))!;
    expect(ang.col).toBe(1);
    expect(ang.text).toBe('Angle: 45');
    expect(t.find((e) => e.text === 'Velocity: 50')!.row).toBe(3);
  });

  it('puts Angle/Velocity on the RIGHT when P2 is active', () => {
    const t = hudTexts(state, { player1Name: 'A', player2Name: 'B', current: 2, angle: 60, velocity: 70 });
    const ang = t.find((e) => e.text.startsWith('Angle:'))!;
    expect(ang.col).toBeGreaterThan(TEXT_COLS / 2);
  });

  it('omits Angle/Velocity when not provided', () => {
    const t = hudTexts(state, { player1Name: 'A', player2Name: 'B', current: 1 });
    expect(t.some((e) => e.text.startsWith('Angle:'))).toBe(false);
  });

  it('reflects the running score', () => {
    const s2 = { ...state, scores: { 1: 2, 2: 1 } };
    const t = hudTexts(s2, { player1Name: 'A', player2Name: 'B', current: 1 });
    expect(t.find((e) => e.text.includes('>Score<'))!.text).toBe('2>Score<1');
  });
});

describe('cellToPixel', () => {
  it('maps row/col 1,1 to origin', () => {
    expect(cellToPixel(1, 1)).toEqual({ x: 0, y: 0 });
  });
  it('maps within the screen bounds', () => {
    const p = cellToPixel(23, 40, 640, 350);
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(640);
    expect(p.y).toBeGreaterThan(0);
    expect(p.y).toBeLessThan(350);
  });
});
