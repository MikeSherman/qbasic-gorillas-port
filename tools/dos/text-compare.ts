/**
 * Real QBasic text screens vs the page's `Flow` (qbasic target), pixel by pixel.
 *   npx tsx tools/dos/text-compare.ts <run dir from run-dos.ps1 on GORILLA_TEXT.BAS> <font 8x14 .bin> [out dir] [1|2]
 * (scenario 2 = the run dir of GORILLA_TEXT2.BAS, see make-text-oracle.ps1)
 * Real side: T<nnnn>.BIN (B800:0000 text memory, char+attribute; glyphs from the DOSBox-X EGA ROM font dump) and
 * F<nnnn>.P0..P3 (SCREEN 9 bit planes), listed in EVENTS.TXT. Port side: the same keys through Flow (seed 2024), the
 * GAME OVER and play-again screens through the same draw functions Flow uses. Text cursor excluded on both sides.
 * Writes <frame>.real.png, .port.png, .diff.png (red: only real, green: only port, yellow: both, different colour) and
 * prints one line per frame: differing pixels.
 */
import { Buffer } from 'node:buffer';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Flow, drawGameOver, drawPlayAgain, sparkleStep } from '../../src/ui/flow.ts';
import { TextConsole } from '../../src/ui/console.ts';
import { buildDefaultPalette, buildGamePalette } from '../../src/ui/palettes.ts';
import { attrBufferToRGBA } from '../../src/render/scene.ts';
import { DenseAttrBuffer } from '../../src/sim/collision.ts';
import { encodePng } from '../../src/tools/png.ts';

const [runDirArg, fontPath, outArg, scen = '1'] = process.argv.slice(2);
if (!runDirArg || !fontPath) throw new Error('usage: text-compare.ts <run dir> <font 8x14 bin> [out dir]');
const runDir: string = runDirArg; // narrowed once, so the functions below see a string
const outDir = outArg ?? join(process.cwd(), 'evidence', 'compare', 'ui-text-qbasic');
mkdirSync(outDir, { recursive: true });
const font = readFileSync(fontPath);
if (font.length !== 3584) throw new Error('font must be 256 x 14 bytes');

interface Ev { frame: string; file: string; g: number; row: number; col: number }
const events: Ev[] = readFileSync(join(runDir, 'EVENTS.TXT'), 'latin1')
  .split(/\r?\n/).filter((l) => l.startsWith('{')).map((l) => JSON.parse(l) as Ev);

/** BSAVE file: 7-byte header, then the data. */
const bsave = (p: string): Buffer => readFileSync(p).subarray(7);

function realText(file: string): { buf: DenseAttrBuffer; bgCells: number } {
  const d = bsave(join(runDir, `T${file}.BIN`));
  const buf = new DenseAttrBuffer(640, 350);
  let bgCells = 0;
  for (let r = 0; r < 25; r++)
    for (let c = 0; c < 80; c++) {
      const ch = d[(r * 80 + c) * 2]!;
      const at = d[(r * 80 + c) * 2 + 1]!;
      const fg = at & 15, bg = (at >> 4) & 7;
      if (bg !== 0) bgCells++;
      for (let y = 0; y < 14; y++) {
        const bits = font[ch * 14 + y]!;
        for (let x = 0; x < 8; x++) buf.setAttr(c * 8 + x, r * 14 + y, (bits >> (7 - x)) & 1 ? fg : bg);
      }
    }
  return { buf, bgCells };
}

function realPlanes(file: string): DenseAttrBuffer {
  const p = [0, 1, 2, 3].map((i) => bsave(join(runDir, `F${file}.P${i}`)));
  const buf = new DenseAttrBuffer(640, 350);
  for (let y = 0; y < 350; y++)
    for (let x = 0; x < 640; x++) {
      const o = y * 80 + (x >> 3), m = 0x80 >> (x & 7);
      buf.setAttr(x, y, (p[0]![o]! & m ? 1 : 0) | (p[1]![o]! & m ? 2 : 0) | (p[2]![o]! & m ? 4 : 0) | (p[3]![o]! & m ? 8 : 0));
    }
  return buf;
}

// ---- port side: the same scenario ----------------------------------------------------------------
const port = new Map<string, { buf: DenseAttrBuffer; game: boolean }>();
const f = new Flow({ seed: () => 2024 });
const grab = (name: string): void => {
  const fr = f.frame();
  const game = fr.screen === 'game';
  port.set(name, { buf: game ? fr.buf : f.text.render(false), game });
};
const type = (s: string): void => { for (const ch of s) f.key(ch === '\n' ? 'Enter' : ch === '\b' ? 'Backspace' : ch); };
for (let a = 1; a <= 5; a++) { f.advance(60); grab(`intro-sp${a}`); }
f.key('x');
if (scen === '2') {
  type('Alexandria t'); grab('name1'); type('\n');
  type('Bo'); grab('name2'); type('\n');
  type('2'); grab('points-1'); type('\n');
  type('5'); grab('gravity-1'); type('\n');
  grab('choice'); type('p'); f.advance(20);
  grab('p1-angle-empty'); type('400'); grab('p1-angle-400'); type('\n');
  grab('p1-angle-400-rejected'); type('3.5.2a'); grab('p1-angle-3.52'); type('\b\b\b\b\b'); grab('p1-angle-bs-empty'); type('\n');
  grab('p1-vel-empty'); type('99.9'); grab('p1-vel-99.9'); type('\n');
  for (let i = 0; i < 4000 && f.phase !== 'aim'; i++) f.advance(20);
  grab('p2-angle-empty'); type('360'); grab('p2-angle-360'); type('\n');
  grab('p2-vel-empty'); type('0'); grab('p2-vel-0');
} else {
type('Alexander\b\b'); grab('name1'); type('\n');
grab('name2'); type('\n');
type('abc'); grab('points-1'); type('\n');
type('999999999999'); grab('points-2'); type('\n');
type('3'); grab('points-3'); type('\n');
type('x'); grab('gravity-1'); type('\n');
type('-5'); grab('gravity-2'); type('\n');
grab('gravity-3'); type('\n');
grab('choice'); type('p'); f.advance(20);
grab('p1-angle-empty'); type('45'); grab('p1-angle-45'); type('\n');
grab('p1-vel-empty'); type('67\b0'); grab('p1-vel-60'); type('\n');
for (let i = 0; i < 4000 && f.phase !== 'aim'; i++) f.advance(20);
grab('p2-angle-empty'); type('75'); grab('p2-angle-75'); type('\n');
grab('p2-vel-empty'); type('70'); grab('p2-vel-70');
}
const go = new TextConsole('qbasic');
drawGameOver(go, scen === '2' ? ['Alexandria', 'Bo'] : ['Alexand', 'Player 2'], [2, 1]);
for (let a = 1; a <= 5; a++) { sparkleStep(go, a); port.set(`gameover-sp${a}`, { buf: go.render(false), game: false }); }
const pa = new TextConsole('qbasic');
drawPlayAgain(pa);
port.set('again', { buf: pa.render(false), game: false });

// ---- map real events to port frames and compare -----------------------------------------------------
const seq: Record<string, number> = {};
const nameFor = (e: Ev): string => {
  if (e.frame === 'points' || e.frame === 'gravity') { seq[e.frame] = (seq[e.frame] ?? 0) + 1; return `${e.frame}-${seq[e.frame]}`; }
  return e.frame;
};
const pal = { text: buildDefaultPalette(), game: buildGamePalette() };
const png = (name: string, rgba: Uint8ClampedArray): void => writeFileSync(join(outDir, name), encodePng(rgba, 640, 350));
let total = 0;
const rows: string[] = [];
for (const e of events) {
  const name = nameFor(e);
  const p = port.get(name);
  if (!p) { rows.push(`${name}: no port frame`); continue; }
  const rt = e.g ? { buf: realPlanes(e.file), bgCells: 0 } : realText(e.file);
  const palette = e.g ? pal.game : pal.text;
  png(`${name}.real.png`, attrBufferToRGBA(rt.buf, palette));
  png(`${name}.port.png`, attrBufferToRGBA(p.buf, palette));
  const diff = new Uint8ClampedArray(640 * 350 * 4);
  let n = 0, onlyReal = 0, onlyPort = 0;
  let minX = 999, minY = 999, maxX = -1, maxY = -1;
  for (let y = 0; y < 350; y++)
    for (let x = 0; x < 640; x++) {
      const a = rt.buf.attrAt(x, y), b = p.buf.attrAt(x, y), o = (y * 640 + x) * 4;
      let c: [number, number, number];
      if (a === b) { const g = a ? 70 : 0; c = [g, g, g]; }
      else {
        n++;
        if (a && !b) { c = [255, 0, 0]; onlyReal++; } else if (!a && b) { c = [0, 255, 0]; onlyPort++; } else c = [255, 255, 0];
        minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
      }
      diff[o] = c[0]; diff[o + 1] = c[1]; diff[o + 2] = c[2]; diff[o + 3] = 255;
    }
  png(`${name}.diff.png`, diff);
  total += n;
  rows.push(`${name.padEnd(16)} ${e.g ? 'game' : 'text'}  diff ${String(n).padStart(6)} px (real only ${onlyReal}, port only ${onlyPort})${n ? `  box x ${minX}-${maxX} y ${minY}-${maxY}` : ''}${rt.bgCells ? `  [${rt.bgCells} cells with non-black background]` : ''}`);
}
console.log(rows.join('\n'));
console.log(`total differing pixels: ${total} in ${events.length} frames`);


