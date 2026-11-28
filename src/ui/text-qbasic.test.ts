/**
 * The UI's text screens against REAL QBasic 1.1 (DOSBox-X): tools/dos/fixtures/qbasic-text/frames.json.gz holds the
 * B800:0000 text memory (80x25 x char+attribute) dumped by tools/dos/make-text-oracle.ps1 after each screen of the
 * original GORILLA.BAS ran with stuffed keys. The qbasic target must show the same characters in the same colours
 * (the glyph pixels were compared to 0 px with tools/dos/text-compare.ts, see evidence/compare/ui-text-qbasic-compare.md).
 */
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Flow, drawGameOver, drawPlayAgain, sparkleStep } from './flow.ts';
import { TextConsole } from './console.ts';

const real: Record<string, Buffer> = {};
const raw = JSON.parse(gunzipSync(readFileSync(new URL('../../tools/dos/fixtures/qbasic-text/frames.json.gz', import.meta.url))).toString()) as Record<string, string>;
for (const [k, v] of Object.entries(raw)) real[k] = Buffer.from(v, 'base64');

interface Cells { lineAt(r: number): string; colorAt(r: number, c: number): number }
const port = new Map<string, Cells>();
const f = new Flow({ seed: () => 2024 });
const grab = (name: string): void => {
  const src = f.text;
  const lines = Array.from({ length: 25 }, (_, i) => src.lineAt(i + 1));
  const colors = Array.from({ length: 25 }, (_, i) => Array.from({ length: 80 }, (_, c) => src.colorAt(i + 1, c + 1)));
  port.set(name, { lineAt: (r) => lines[r - 1]!, colorAt: (r, c) => colors[r - 1]![c - 1]! });
};const type = (s: string): void => { for (const ch of s) f.key(ch === '\n' ? 'Enter' : ch === '\b' ? 'Backspace' : ch); };
f.advance(60); grab('intro-sp1');
for (let a = 2; a <= 5; a++) f.advance(60);
grab('intro-sp5');
f.key('x');
type('Alexander\b\b'); grab('name1'); type('\n');
grab('name2'); type('\n');
type('abc'); grab('points-1'); type('\n');
type('999999999999'); grab('points-2'); type('\n');
type('3'); grab('points-3'); type('\n');
type('x'); grab('gravity-1'); type('\n');
type('-5'); grab('gravity-2'); type('\n');
grab('gravity-3'); type('\n');
grab('choice');
const go = new TextConsole('qbasic');
drawGameOver(go, ['Alexand', 'Player 2'], [2, 1]);
sparkleStep(go, 1); port.set('gameover-sp1', go);
const go5 = new TextConsole('qbasic');
drawGameOver(go5, ['Alexand', 'Player 2'], [2, 1]);
sparkleStep(go5, 5); port.set('gameover-sp5', go5);
const pa = new TextConsole('qbasic');
drawPlayAgain(pa);
port.set('again', pa);

describe('text screens vs real QBasic text memory', () => {
  for (const name of Object.keys(real)) {
    it(name, () => {
      const d = real[name]!;
      const p = port.get(name)!;
      const diffs: string[] = [];
      for (let r = 1; r <= 25; r++)
        for (let c = 1; c <= 80; c++) {
          const o = ((r - 1) * 80 + (c - 1)) * 2;
          const ch = d[o]! === 0 ? ' ' : String.fromCharCode(d[o]!);
          const at = d[o + 1]! & 15;
          const pc = p.lineAt(r)[c - 1]!;
          if (ch !== pc) diffs.push(`(${r},${c}) real '${ch}' port '${pc}'`);
          else if (ch !== ' ' && at !== p.colorAt(r, c)) diffs.push(`(${r},${c}) '${ch}' colour real ${at} port ${p.colorAt(r, c)}`);
        }
      expect(diffs).toEqual([]);
    });
  }
});


