import { describe, it, expect } from 'vitest';
import { createGame } from '../sim/game.ts';
import { DenseAttrBuffer } from '../sim/collision.ts';
import { hudTexts, cellToPixel, TEXT_COLS, centerCol, stampText, stampHud } from './hud.ts';

describe('hudTexts', () => {
  const state = createGame({ seed: 2024, target: 'qb64' });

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
    expect(ang.col).toBe(66); // source line 603; values land at 66 + 7 (Angle) and 66 + 10 (Velocity)
    expect(t.find((e) => e.text === 'Velocity: 70')!.col).toBe(66);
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

describe('bitmap HUD (stampText / stampHud / centerCol)', () => {
  it('centerCol follows LOCATE Row, 40 - (LEN/2 + .5) with CINT half-to-even', () => {
    expect(centerCol('0>Score<0')).toBe(35); // 40 - 5
    expect(centerCol('10>Score<0')).toBe(34); // 40 - 5.5 = 34.5 -> even
    expect(centerCol('1>Score<12')).toBe(34);
    expect(centerCol('0>Score<123')).toBe(34); // 40 - 6.0 = 34
  });

  it('stampText prints opaque 8x14 cells at ((row-1)*14, (col-1)*8)', () => {
    const buf = new DenseAttrBuffer(640, 350, 5); // building-coloured backdrop
    stampText(buf, 2, 3, 'P', undefined, undefined, 'qb64');
    // cell origin x=16, y=14; row 1 of 'P' (0xfc) = six foreground pixels then two background
    expect(buf.attrAt(16, 15)).toBe(15);
    expect(buf.attrAt(21, 15)).toBe(15);
    expect(buf.attrAt(22, 15)).toBe(0);
    expect(buf.attrAt(23, 15)).toBe(0);
    // blank top row of the cell is background, not the backdrop
    expect(buf.attrAt(16, 14)).toBe(0);
    // neighbouring cell untouched
    expect(buf.attrAt(24, 15)).toBe(5);
    expect(buf.attrAt(15, 15)).toBe(5);
  });

  it('stampHud draws names at the top corners and the centred score on row 23', () => {
    const state = createGame({ seed: 2024, target: 'qb64' });
    const texts = hudTexts(state, { player1Name: 'Player 1', player2Name: 'Player 2', current: 1 });
    const buf = new DenseAttrBuffer(640, 350, 5);
    stampHud(buf, texts, 'qb64');
    expect(buf.attrAt(0, 0)).toBe(0); // cell (1,1) is opaque
    expect(buf.attrAt((71 - 1) * 8, 0)).toBe(0); // Player 2 starts at column 80 - 1 - 8 = 71
    expect(buf.attrAt((35 - 1) * 8, 22 * 14)).toBe(0); // score starts at column 35 on row 23
    expect(buf.attrAt(300, 100)).toBe(5); // nothing else touched
  });
});
