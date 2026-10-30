/**
 * HUD layout, ported from the GORILLA.BAS PlayGame text output.
 *
 * Source [VS]:
 *   LOCATE 1, 1: PRINT Player1$                         ' top-left
 *   LOCATE 1, (MaxCol - 1 - LEN(Player2$)): PRINT ...   ' top-right
 *   Center 23, n + ">Score<" + m                        ' centre, row 23
 *   plus "Angle:" / "Velocity:" prompts under the active player during input.
 *
 * This module is PURE: it turns game state + optional pending input into a list
 * of positioned text elements (in character-cell coordinates, 80x25 text grid
 * overlaid on the 640x350 screen). The renderer draws them; tests assert layout.
 */

import type { GameState, PlayerId } from '../sim/game.ts';

export const TEXT_COLS = 80;
export const TEXT_ROWS = 25;

export type HudAlign = 'left' | 'right' | 'center';

export interface HudText {
  /** 1-based text row (1..25) */
  row: number;
  /** 1-based text column for left-align; ignored for center/right anchoring */
  col: number;
  text: string;
  align: HudAlign;
}

export interface HudInput {
  player1Name: string;
  player2Name: string;
  /** who is currently aiming (for the Angle/Velocity prompt placement) */
  current: PlayerId;
  /** optional in-progress aim shown under the active player */
  angle?: number;
  velocity?: number;
}

/** Build the HUD text elements for the current frame. */
export function hudTexts(state: GameState, input: HudInput): HudText[] {
  const out: HudText[] = [];
  // Player names, top corners [VS]
  out.push({ row: 1, col: 1, text: input.player1Name, align: 'left' });
  out.push({ row: 1, col: TEXT_COLS - 1 - input.player2Name.length, text: input.player2Name, align: 'left' });

  // Angle / Velocity under the ACTIVE player [VS] (left prompts for P1, right for P2)
  const activeLeft = input.current === 1;
  const promptCol = activeLeft ? 1 : TEXT_COLS - 13;
  if (input.angle !== undefined) {
    out.push({ row: 2, col: promptCol, text: `Angle: ${input.angle}`, align: 'left' });
  }
  if (input.velocity !== undefined) {
    out.push({ row: 3, col: promptCol, text: `Velocity: ${input.velocity}`, align: 'left' });
  }

  // Score, centred, row 23 [VS]: "n>Score<m"
  const score = `${state.scores[1]}>Score<${state.scores[2]}`;
  out.push({ row: 23, col: 1, text: score, align: 'center' });

  return out;
}

/** Convert a 1-based text cell to a pixel position on a width x height screen. */
export function cellToPixel(
  row: number,
  col: number,
  width = 640,
  height = 350,
): { x: number; y: number } {
  const cw = width / TEXT_COLS;
  const ch = height / TEXT_ROWS;
  return { x: (col - 1) * cw, y: (row - 1) * ch };
}
