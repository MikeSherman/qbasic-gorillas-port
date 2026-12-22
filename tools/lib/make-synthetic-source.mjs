// A stand-in for GORILLA.BAS that the four make-*-oracle builders accept, so CI can test the patch engine without the original
// (which is not in the repo). Line n holds the pattern the builders expect there (the pattern text with * removed); every other
// line of 1..2300 is a comment. It holds only pattern strings the builders already commit, no text of the original.
// Usage: node tools/lib/make-synthetic-source.mjs <out.BAS>
/* global process, console, URL */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BUILDERS = ['../oracle/make-oracle.mjs', '../oracle/make-match-oracle.mjs', '../dos/make-dos-oracle.mjs', '../dos/make-text-oracle.mjs'];
const CALL = /p\.(?:expect|replace|after)\((\d+), ("(?:[^"\\]|\\.)*"|'[^']*')/g;

/** Map of 1-based line number to the text the builders expect there. Throws if two builders want different text. */
export function expectedLines() {
  const want = new Map();
  for (const rel of BUILDERS) {
    const text = readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
    for (const [, n, quoted] of text.matchAll(CALL)) {
      const pattern = quoted[0] === '"' ? JSON.parse(quoted) : quoted.slice(1, -1);
      const line = pattern.replace(/\*/g, '');
      if (want.has(Number(n)) && want.get(Number(n)) !== line) throw new Error(`line ${n}: '${want.get(Number(n))}' and '${line}' differ`);
      want.set(Number(n), line);
    }
  }
  return want;
}

/** The 2300 source lines. */
export function syntheticLines(count = 2300) {
  const want = expectedLines();
  return Array.from({ length: count }, (_, i) => want.get(i + 1) ?? `' filler ${i + 1}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.argv[2];
  if (!out) {
    console.error('usage: node tools/lib/make-synthetic-source.mjs <out.BAS>');
    process.exit(2);
  }
  writeFileSync(out, syntheticLines().join('\n') + '\n');
}
