/**
 * `npm run compare -- <seed>`: oracle (QB64) vs port pixel diff for one seed.
 *
 * Inputs (all under evidence/, gitignored):
 *   oracle/oracle-<seed>.attr  640x350 attribute bytes from the QB64 oracle
 *   oracle/oracle-<seed>.pal   16 x RGB (48 bytes), the oracle's active palette
 *   oracle/oracle-<seed>.json  optional; "gorillas": [[x,y],[x,y]] for region boxes
 *   scene-<seed>.attr          from `npm run snapshot -- <seed>`
 * Outputs: compare/diff-<seed>.png and compare/diff-<seed>.json, plus a text report.
 * Exit code 0 always (a report, not a gate), 2 when an input is missing.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildGorillaPalette } from '../render/ega-palette.ts';
import { defaultRegions, diffBuffers, renderDiffRgba, topConfusions, type Rgb } from './pixel-diff.ts';
import { encodePng } from './png.ts';

const W = 640;
const H = 350;

function fail(msg: string): never {
  console.error(`compare: ${msg}`);
  process.exit(2);
}

const seed = Number(process.argv[2]) || 2024;
const ev = join(process.cwd(), 'evidence');
const oracleAttrPath = join(ev, 'oracle', `oracle-${seed}.attr`);
const portAttrPath = join(ev, `scene-${seed}.attr`);
if (!existsSync(oracleAttrPath)) fail(`missing ${oracleAttrPath} (run the oracle capture for seed ${seed})`);
if (!existsSync(portAttrPath)) fail(`missing ${portAttrPath} (run: npm run snapshot -- ${seed})`);

const oracle = new Uint8Array(readFileSync(oracleAttrPath));
const port = new Uint8Array(readFileSync(portAttrPath));
if (oracle.length !== W * H) fail(`${oracleAttrPath}: expected ${W * H} bytes, got ${oracle.length}`);
if (port.length !== W * H) fail(`${portAttrPath}: expected ${W * H} bytes, got ${port.length}`);

const palPort = buildGorillaPalette();
let palOracle: Rgb[] = palPort;
let palNote = 'oracle .pal missing: using the port palette for oracle colours';
const palPath = join(ev, 'oracle', `oracle-${seed}.pal`);
if (existsSync(palPath)) {
  const p = readFileSync(palPath);
  if (p.length >= 48) {
    palOracle = Array.from({ length: 16 }, (_, i) => ({ r: p[i * 3]!, g: p[i * 3 + 1]!, b: p[i * 3 + 2]! }));
    palNote = 'oracle palette from .pal';
  }
}

let gorillas: [number, number][] = [];
const jsonPath = join(ev, 'oracle', `oracle-${seed}.json`);
if (existsSync(jsonPath)) {
  const j = JSON.parse(readFileSync(jsonPath, 'utf8')) as { gorillas?: [number, number][] };
  gorillas = j.gorillas ?? [];
}

const res = diffBuffers(oracle, port, W, H, palOracle, palPort, defaultRegions(gorillas, H));

const outDir = join(ev, 'compare');
mkdirSync(outDir, { recursive: true });
const rgba = renderDiffRgba(oracle, port, W, H, palOracle, res.bbox);
writeFileSync(join(outDir, `diff-${seed}.png`), encodePng(rgba, W, H));
const confusionTop = topConfusions(res.confusion, 15);
writeFileSync(
  join(outDir, `diff-${seed}.json`),
  JSON.stringify({ seed, palette: palNote, gorillas, ...res, confusionTop }, null, 2),
);

const pct = (n: number) => ((100 * n) / res.totalPixels).toFixed(2);
console.log(`compare seed ${seed} (${W}x${H}, ${palNote})`);
console.log(`differing pixels, attr space: ${res.attrDiff} (${pct(res.attrDiff)}%)`);
console.log(`differing pixels, RGB space : ${res.rgbDiff} (${pct(res.rgbDiff)}%)`);
console.log(res.bbox ? `bbox of differences: x ${res.bbox.x0}-${res.bbox.x1}, y ${res.bbox.y0}-${res.bbox.y1}` : 'bbox: none (identical)');
console.log('per-region differing pixels (first match wins):');
for (const [name, n] of Object.entries(res.regions)) console.log(`  ${name.padEnd(9)} ${n}`);
console.log('top confusions (oracle attr drawn as port attr):');
for (const c of confusionTop) console.log(`  oracle ${String(c.oracle).padStart(2)} -> port ${String(c.port).padStart(2)}: ${c.count}`);
console.log(`wrote ${join(outDir, `diff-${seed}.png`)} and diff-${seed}.json`);
