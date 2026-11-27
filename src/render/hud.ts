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
import type { DenseAttrBuffer } from '../sim/collision.ts';
import { cint } from '../sim/qb-math.ts';
import { glyphRows, FONT_8X14, GLYPH_W, GLYPH_H } from './font8x14.ts';
import { FONT_QBASIC_8X14 } from './font8x14-qbasic.ts';
import { DEFAULT_TARGET, type RenderTarget } from '../sim/target.ts';
import { rule } from './target.ts';

export const TEXT_COLS = 80;
export const TEXT_ROWS = 25;

/** DoShot 601-603: `LocateCol = 66` for Player 2 in SCREEN 9 (Player 1 uses column 1). */
export const P2_PROMPT_COL = 66;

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
  const promptCol = activeLeft ? 1 : P2_PROMPT_COL;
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

/** SCREEN 9 text colours: foreground 15 (white), background 0 (sky). */
export const TEXT_FG_ATTR = 15;
export const TEXT_BG_ATTR = 0;

/**
 * Column the original's `Center Row, Text$` prints at:
 * `LOCATE Row, Col - (LEN(Text$) / 2 + .5)` with Col = MaxCol \ 2 = 40,
 * the argument rounded half to even (CINT) like any LOCATE operand.
 */
export function centerCol(text: string): number {
  return cint(TEXT_COLS / 2 - (text.length / 2 + 0.5));
}

/**
 * PRINT one string at a 1-based text cell: every 8x14 cell is opaque (glyph bits
 * in fg, the rest in bg), exactly as SCREEN 9 text overwrites what is underneath.
 */
export function stampText(
  buf: DenseAttrBuffer,
  row: number,
  col: number,
  text: string,
  fg = TEXT_FG_ATTR,
  bg = TEXT_BG_ATTR,
  target: RenderTarget = DEFAULT_TARGET,
): void {
  const table = rule(target, 'glyphs') === 'qbasic-ega8x14' ? FONT_QBASIC_8X14 : FONT_8X14;
  for (let i = 0; i < text.length; i++) {
    const rows = glyphRows(text.charCodeAt(i), table);
    const x0 = (col - 1 + i) * GLYPH_W;
    const y0 = (row - 1) * GLYPH_H;
    for (let r = 0; r < GLYPH_H; r++) {
      for (let c = 0; c < GLYPH_W; c++) {
        buf.setAttr(x0 + c, y0 + r, (rows[r]! >> (GLYPH_W - 1 - c)) & 1 ? fg : bg);
      }
    }
  }
}

/** Draw the HUD elements from hudTexts() into the attribute buffer. */
export function stampHud(buf: DenseAttrBuffer, texts: readonly HudText[], target: RenderTarget = DEFAULT_TARGET): void {
  for (const t of texts) {
    stampText(buf, t.row, t.align === 'center' ? centerCol(t.text) : t.col, t.text, TEXT_FG_ATTR, TEXT_BG_ATTR, target);
  }
}
