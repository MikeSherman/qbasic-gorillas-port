/**
 * SCREEN 0 text mode: an 80x25 character console drawn with the 8x16 font into a 640x400
 * attribute buffer (what the original's Intro, GetInputs, GAME OVER and play-again screens
 * show). Models only what GORILLA.BAS uses: LOCATE, PRINT (with the 80-column wrap and the
 * scroll at row 25), CLS, COLOR foreground (background is always 0).
 *
 * Target qb64 (default) is QB64's text screen: 8x16 font, 640x400. Target qbasic is QBasic on EGA:
 * the generated EGA 8x14 font (font8x14-qbasic.ts), 80x25 cells in 640x350.
 */

import { DenseAttrBuffer } from '../sim/collision.ts';
import { buildDefaultPalette } from './palettes.ts';
import { glyphRows16, GLYPH16_H, GLYPH16_W } from '../render/font8x16.ts';
import { glyphRows, GLYPH_H } from '../render/font8x14.ts';
import { FONT_QBASIC_8X14 } from '../render/font8x14-qbasic.ts';
import { DEFAULT_TARGET, type RenderTarget } from '../sim/target.ts';

export const TEXT_COLS = 80;
export const TEXT_ROWS = 25;
export const TEXT_SCREEN_W = TEXT_COLS * GLYPH16_W; // 640
export const TEXT_SCREEN_H = TEXT_ROWS * GLYPH16_H; // 400
export { buildDefaultPalette };

export class TextConsole {
  private chars: string[][] = [];
  private colors: number[][] = [];
  row = 1;
  col = 1;
  /** COLOR foreground */
  color = 7;

  /** cell height: 16 (qb64) or 14 (qbasic) */
  readonly cellH: number;

  constructor(private readonly target: RenderTarget = DEFAULT_TARGET) {
    this.cellH = target === 'qbasic' ? GLYPH_H : GLYPH16_H;
    this.cls();
  }

  /** CLS: blank screen, cursor home. */
  cls(): void {
    this.chars = Array.from({ length: TEXT_ROWS }, () => Array<string>(TEXT_COLS).fill(' '));
    this.colors = Array.from({ length: TEXT_ROWS }, () => Array<number>(TEXT_COLS).fill(this.color));
    this.row = 1;
    this.col = 1;
  }

  locate(row: number, col: number): void {
    this.row = row;
    this.col = col;
  }

  /** Cursor as an offset from the top-left cell (wrapping lines are one long run). */
  get linear(): number {
    return (this.row - 1) * TEXT_COLS + (this.col - 1);
  }

  setLinear(i: number): void {
    this.row = Math.floor(i / TEXT_COLS) + 1;
    this.col = (i % TEXT_COLS) + 1;
  }

  /** PRINT text; (no trailing semicolon semantics: cursor stays after the text, use newline() for CR/LF). */
  print(text: string): void {
    for (const ch of text) {
      this.chars[this.row - 1]![this.col - 1] = ch;
      this.colors[this.row - 1]![this.col - 1] = this.color;
      this.col++;
      if (this.col > TEXT_COLS) this.newline();
    }
  }

  /** Move to the start of the next row; scrolls at the bottom. */
  newline(): void {
    this.col = 1;
    this.row++;
    if (this.row > TEXT_ROWS) {
      this.chars.shift();
      this.colors.shift();
      this.chars.push(Array<string>(TEXT_COLS).fill(' '));
      this.colors.push(Array<number>(TEXT_COLS).fill(this.color));
      this.row = TEXT_ROWS;
    }
  }

  /** The characters of one 1-based row (for tests). */
  lineAt(row: number): string {
    return this.chars[row - 1]!.join('');
  }

  colorAt(row: number, col: number): number {
    return this.colors[row - 1]![col - 1]!;
  }

  private glyph(code: number): readonly number[] {
    return this.target === 'qbasic' ? glyphRows(code, FONT_QBASIC_8X14) : glyphRows16(code);
  }

  /** Draw to a fresh attribute buffer (640x400 for qb64, 640x350 for qbasic). The cursor is the EGA underline (cell lines 14-15). */
  render(showCursor = false): DenseAttrBuffer {
    const H = this.cellH;
    const buf = new DenseAttrBuffer(TEXT_SCREEN_W, TEXT_ROWS * H);
    for (let r = 0; r < TEXT_ROWS; r++) {
      for (let c = 0; c < TEXT_COLS; c++) {
        const ch = this.chars[r]![c]!;
        if (ch === ' ') continue;
        const rows = this.glyph(ch.charCodeAt(0));
        const fg = this.colors[r]![c]!;
        for (let y = 0; y < H; y++)
          for (let x = 0; x < GLYPH16_W; x++)
            if ((rows[y]! >> (GLYPH16_W - 1 - x)) & 1) buf.setAttr(c * GLYPH16_W + x, r * H + y, fg);
      }
    }
    if (showCursor && this.row <= TEXT_ROWS)
      for (let y = H - 2; y < H; y++)
        for (let x = 0; x < GLYPH16_W; x++) buf.setAttr((this.col - 1) * GLYPH16_W + x, (this.row - 1) * H + y, this.color);
    return buf;
  }
}
