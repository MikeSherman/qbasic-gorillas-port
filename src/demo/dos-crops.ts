/**
 * Small readable RLE crops of the real-QBasic frames (evidence/dos/frames), committed as
 * src/render/__fixtures__/dos-crop-<name>.rle so the qbasic pixel gate runs without the
 * 200 KB frames. Generate: `npx tsx src/demo/dos-crops.ts` (needs evidence/dos/frames).
 *
 * File: `#` lines (the last one is `# crop <x> <y> <w> <h> frame <match>/<frame>`), then
 * `<attr hex>:<run>` tokens, row-major over the crop.
 */

import { readFileSync, writeFileSync } from 'node:fs';

export const SCREEN_W = 640;

export interface Crop {
  name: string;
  match: string;
  frame: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** open_2024 is the r1-open capture of seed 2024; the explosion ring is a_crater's exp-e10 (radius 5), box = what it added to flightend. */
export const CROPS: Crop[] = [
  { name: 'hud', match: 'open_2024', frame: 'r1-open', x: 0, y: 0, w: 80, h: 14 },
  { name: 'score', match: 'open_2024', frame: 'r1-open', x: 270, y: 308, w: 100, h: 14 },
  { name: 'sun', match: 'open_2024', frame: 'r1-open', x: 298, y: 7, w: 45, h: 37 },
  { name: 'gorilla', match: 'open_2024', frame: 'r1-open', x: 156, y: 135, w: 30, h: 30 },
  { name: 'score2', match: 'c_hit_round2', frame: 'r2-open', x: 270, y: 308, w: 100, h: 14 },
  { name: 'sunshock', match: 'b_sun', frame: 'r1-t1-sun-shock', x: 298, y: 7, w: 45, h: 37 },
  { name: 'sunreset', match: 'b_sun', frame: 'r1-t1-sun-reset', x: 298, y: 7, w: 45, h: 37 },
  { name: 'ring', match: 'a_crater', frame: 'r1-t1-exp-e10', x: 0, y: 0, w: 0, h: 0 },
];

export function encodeRle(px: Uint8Array): string {
  const toks: string[] = [];
  for (let i = 0; i < px.length; ) {
    let j = i;
    while (j < px.length && px[j] === px[i]) j++;
    toks.push(`${px[i]!.toString(16)}:${j - i}`);
    i = j;
  }
  const lines: string[] = [];
  for (let i = 0; i < toks.length; i += 16) lines.push(toks.slice(i, i + 16).join(' '));
  return lines.join('\n');
}

export function decodeRle(text: string, n: number, name = 'crop'): Uint8Array {
  const out = new Uint8Array(n);
  let i = 0;
  for (const line of text.split('\n')) {
    if (line.startsWith('#') || line.trim() === '') continue;
    for (const tok of line.trim().split(' ')) {
      const [a, run] = tok.split(':');
      out.fill(parseInt(a!, 16), i, i + Number(run));
      i += Number(run);
    }
  }
  if (i !== n) throw new Error(`${name}: decoded ${i} pixels, expected ${n}`);
  return out;
}

export interface LoadedCrop {
  match: string;
  frame: string;
  x: number;
  y: number;
  w: number;
  h: number;
  px: Uint8Array;
}

export function loadCrop(name: string): LoadedCrop {
  const text = readFileSync(`${process.cwd()}/src/render/__fixtures__/dos-crop-${name}.rle`, 'utf8');
  const m = /^# crop (\d+) (\d+) (\d+) (\d+) frame ([^/\s]+)\/(\S+)/m.exec(text);
  if (!m) throw new Error(`dos-crop-${name}.rle: no "# crop x y w h" header`);
  const [x, y, w, h] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])] as const;
  return { match: m[5]!, frame: m[6]!, x, y, w, h, px: decodeRle(text, w * h, name) };
}

function main(): void {
  const dir = `${process.cwd()}/evidence/dos/frames`;
  const read = (match: string, frame: string): Uint8Array => new Uint8Array(readFileSync(`${dir}/oracle-${match}-${frame}.attr`));
  for (const c of CROPS) {
    const frame = read(c.match, c.frame);
    let { x, y, w, h } = c;
    if (c.name === 'ring') {
      const before = read(c.match, 'r1-t1-flightend');
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let i = 0; i < frame.length; i++) {
        if (frame[i] === before[i]) continue;
        const px = i % SCREEN_W, py = Math.floor(i / SCREEN_W);
        x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py);
      }
      x = x0 - 1; y = y0 - 1; w = x1 - x0 + 3; h = y1 - y0 + 3;
    }
    const px = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px[j * w + i] = frame[(y + j) * SCREEN_W + x + i]!;
    const head = `# real QBasic 1.1 under DOSBox-X (pinned conf), ${c.name}, attr hex:run, row-major (src/demo/dos-crops.ts)\n# crop ${x} ${y} ${w} ${h} frame ${c.match}/${c.frame}\n`;
    writeFileSync(`${process.cwd()}/src/render/__fixtures__/dos-crop-${c.name}.rle`, head + encodeRle(px) + '\n');
    console.log(`${c.name}: ${x},${y} ${w}x${h}`);
  }
}

if (process.argv[1]?.endsWith('dos-crops.ts')) main();

