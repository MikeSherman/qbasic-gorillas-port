// Usage: node tools/oracle/attr-to-rle.mjs <seed> [--nohud]
// Reads evidence/oracle/oracle-<seed>[-nohud].attr (640x350 attr bytes from capture.mjs) and writes
// src/render/__fixtures__/oracle-frame-<seed>[-hud].rle: run-length tokens "<hex attr>:<run>", 24 per line.
// --nohud: capture made with --no-hud -> oracle-frame-<seed>.rle; otherwise the HUD frame -> oracle-frame-<seed>-hud.rle.
/* global process, console */
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const noHud = args.includes('--nohud');
const seed = args.find((a) => !a.startsWith('--'));
if (seed === undefined || !Number.isInteger(Number(seed))) {
  console.error('usage: node tools/oracle/attr-to-rle.mjs <seed> [--nohud]');
  process.exit(2);
}
const a = readFileSync(`evidence/oracle/oracle-${seed}${noHud ? '-nohud' : ''}.attr`);
if (a.length !== 640 * 350) {
  console.error(`expected ${640 * 350} bytes, got ${a.length}`);
  process.exit(2);
}
const tokens = [];
for (let i = 0; i < a.length; ) {
  let j = i;
  while (j < a.length && a[j] === a[i]) j++;
  tokens.push(`${a[i].toString(16)}:${j - i}`);
  i = j;
}
const lines = [
  `# QB64 oracle opening frame, seed ${seed}, ${noHud ? 'no HUD' : 'with HUD (Player 1 / Player 2 / 0>Score<0)'}. 640x350 attr indices, row-major. Tokens: <hex attr>:<run length>.`,
];
for (let k = 0; k < tokens.length; k += 24) lines.push(tokens.slice(k, k + 24).join(' '));
const out = `src/render/__fixtures__/oracle-frame-${seed}${noHud ? '' : '-hud'}.rle`;
writeFileSync(out, lines.join('\n') + '\n');
console.log(`${out}: ${tokens.length} runs`);
