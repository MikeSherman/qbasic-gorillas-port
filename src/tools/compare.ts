/**
 * `npm run compare -- <seed> [--target qbasic|qb64]`: reference vs port pixel diff for one seed.
 * Default target qbasic: reference = the real-QBasic opening frame evidence/dos/frames/oracle-open_<seed>-r1-open.attr
 * (seeds 2024 and 7), port = scene-qbasic-<seed>.attr. `--target qb64` reads the QB64 captures below and scene-<seed>.attr.
 *
 * Inputs (all under evidence/, gitignored):
 *   oracle/oracle-<seed>.attr  640x350 attribute bytes from the QB64 oracle
 *   oracle/oracle-<seed>.pal   16 x RGB (48 bytes), the oracle's active palette
 *   oracle/oracle-<seed>.json  optional; "gorillas": [[x,y],[x,y]] = PUT left x / top y of each 30x30 sprite box
 *   scene-<seed>.attr          from `npm run snapshot -- <seed>`
 * Outputs: compare/diff-<seed>.png and compare/diff-<seed>.json, plus a text report.
 * Exit code 0 always (a report, not a gate), 2 when an input is missing or the seed is invalid.
 * The report and diff-<seed>.json carry provenance: git HEAD, dirty flag, input mtimes, warnings.
 * Regions: first match wins; hud covers only the cells holding the default HUD text.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildGorillaPalette } from '../render/ega-palette.ts';
import { defaultRegions, diffBuffers, renderDiffRgba, topConfusions, type Rgb } from './pixel-diff.ts';
import { encodePng } from './png.ts';
import { formatTable, runMatch } from './compare-match.ts';
import { gatherProvenance, parseSeed } from './compare-lib.ts';
import { createGame } from '../sim/game.ts';
import { rasterizeScene } from '../render/scene.ts';
import { DEFAULT_TARGET, parseTarget, targetSuffix, type RenderTarget } from '../sim/target.ts';

const W = 640;
const H = 350;

function fail(msg: string): never {
  console.error(`compare: ${msg}`);
  process.exit(2);
}

const args = process.argv.slice(2);
let target: RenderTarget = DEFAULT_TARGET;
const targetIdx = args.indexOf('--target');
if (targetIdx >= 0) {
  try {
    target = parseTarget(args[targetIdx + 1] ?? '');
  } catch (e) {
    fail((e as Error).message);
  }
}
const tsuf = targetSuffix(target);
if (args[0] === '--match') {
  // npm run compare-match -- <match> [--target qb64|qbasic] [--oracle-dir <dir>]: batch mode, see compare-match.ts
  const match = args[1];
  if (!match || match.startsWith('--')) fail('usage: npm run compare-match -- <match> [--target qb64|qbasic] [--oracle-dir <dir>]');
  const dirIdx = args.indexOf('--oracle-dir');
  const oracleDir = dirIdx >= 0 ? args[dirIdx + 1] : undefined;
  if (dirIdx >= 0 && !oracleDir) fail('--oracle-dir needs a directory');
  // the default reference follows the target: QB64 captures (evidence/oracle) for qb64, real QBasic (evidence/dos/frames) for qbasic
  const evDir = join(process.cwd(), 'evidence');
  const ref = oracleDir ?? (target === 'qbasic' ? join(evDir, 'dos', 'frames') : undefined);
  const report = runMatch(evDir, match, { target, ...(ref ? { oracleDir: ref } : {}) });
  console.log(formatTable(report));
  console.log(`wrote evidence/compare/match${targetSuffix(target)}-${match}.json`);
  process.exit(report.failures > 0 ? 1 : 0);
}
const noHud = args.includes('--nohud');
const seedArg = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--target');
const seed = parseSeed(seedArg);
if (seed === null) fail(`invalid seed '${seedArg}' (expected an integer, e.g. 0, 7, 2024)`);
// --nohud: oracle-<seed>-nohud.* (capture.mjs --no-hud) against a port frame rasterised in-process without HUD.
const tag = noHud ? '-nohud' : '';
const ev = join(process.cwd(), 'evidence');
// the reference follows the target: QB64 captures for qb64, the real-QBasic opening frame (evidence/dos/frames, open_<seed>) for qbasic
if (target === 'qbasic' && noHud) fail('--nohud has no real-QBasic capture; use --target qb64');
const oracleAttrPath =
  target === 'qbasic' ? join(ev, 'dos', 'frames', `oracle-open_${seed}-r1-open.attr`) : join(ev, 'oracle', `oracle-${seed}${tag}.attr`);
if (target === 'qbasic' && !existsSync(oracleAttrPath)) fail(`missing ${oracleAttrPath} (real-QBasic opening frames exist for seeds 2024 and 7; use --target qb64 for QB64 captures)`);
const portAttrPath = noHud ? null : join(ev, `scene${tsuf}-${seed}.attr`);
if (!existsSync(oracleAttrPath)) fail(`missing ${oracleAttrPath} (run: node tools/oracle/capture.mjs --seed ${seed}${noHud ? ' --no-hud' : ''})`);
if (portAttrPath !== null && !existsSync(portAttrPath)) fail(`missing ${portAttrPath} (run: npm run snapshot -- ${seed}${tsuf ? ` --target ${target}` : ''})`);

const oracle = new Uint8Array(readFileSync(oracleAttrPath));
let port: Uint8Array;
if (portAttrPath === null) {
  const b = rasterizeScene(createGame({ seed, target }).cityscape, [], target);
  port = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) port[y * W + x] = b.attrAt(x, y);
} else {
  port = new Uint8Array(readFileSync(portAttrPath));
}
if (oracle.length !== W * H) fail(`${oracleAttrPath}: expected ${W * H} bytes, got ${oracle.length}`);
if (port.length !== W * H) fail(`port frame: expected ${W * H} bytes, got ${port.length}`);

const palPort = buildGorillaPalette();
let palOracle: Rgb[] = palPort;
let palNote = 'oracle .pal missing: using the port palette for oracle colours';
const palPath = join(ev, 'oracle', `oracle-${seed}${tag}.pal`);
if (existsSync(palPath)) {
  const p = readFileSync(palPath);
  if (p.length >= 48) {
    palOracle = Array.from({ length: 16 }, (_, i) => ({ r: p[i * 3]!, g: p[i * 3 + 1]!, b: p[i * 3 + 2]! }));
    palNote = 'oracle palette from .pal';
  }
}

let gorillas: [number, number][] = [];
const jsonPath = join(ev, 'oracle', `oracle-${seed}${tag}.json`);
if (existsSync(jsonPath)) {
  const j = JSON.parse(readFileSync(jsonPath, 'utf8')) as { gorillas?: [number, number][] };
  gorillas = j.gorillas ?? [];
}

const provInputs = [oracleAttrPath, ...(portAttrPath ? [portAttrPath] : []), ...(existsSync(palPath) ? [palPath] : []), ...(existsSync(jsonPath) ? [jsonPath] : [])];
const prov = gatherProvenance(process.cwd(), provInputs, portAttrPath);
const res = diffBuffers(oracle, port, W, H, palOracle, palPort, defaultRegions(gorillas, H, noHud ? [] : undefined));

const outDir = join(ev, 'compare');
mkdirSync(outDir, { recursive: true });
const rgba = renderDiffRgba(oracle, port, W, H, palOracle, res.bbox);
writeFileSync(join(outDir, `diff${tsuf}-${seed}${tag}.png`), encodePng(rgba, W, H));
const confusionTop = topConfusions(res.confusion, 15);
writeFileSync(
  join(outDir, `diff${tsuf}-${seed}${tag}.json`),
  JSON.stringify({ seed, target, palette: palNote, provenance: prov, gorillas, ...res, confusionTop }, null, 2),
);

const pct = (n: number) => ((100 * n) / res.totalPixels).toFixed(2);
console.log(`compare seed ${seed}${noHud ? ' (no HUD)' : ''} (${W}x${H}, ${palNote})`);
console.log(`git HEAD ${prov.gitHead}, tree ${prov.dirty ? 'DIRTY' : 'clean'}`);
for (const i of prov.inputs) console.log(`  input ${i.path} (mtime ${i.mtime})`);
for (const w of prov.warnings) console.log(`WARNING: ${w}`);
console.log(`differing pixels, attr space: ${res.attrDiff} (${pct(res.attrDiff)}%)`);
console.log(`differing pixels, RGB space : ${res.rgbDiff} (${pct(res.rgbDiff)}%)`);
console.log(res.bbox ? `bbox of differences: x ${res.bbox.x0}-${res.bbox.x1}, y ${res.bbox.y0}-${res.bbox.y1}` : 'bbox: none (identical)');
console.log('per-region differing pixels (first match wins):');
for (const [name, n] of Object.entries(res.regions)) console.log(`  ${name.padEnd(9)} ${n}`);
console.log('top confusions (oracle attr drawn as port attr):');
for (const c of confusionTop) console.log(`  oracle ${String(c.oracle).padStart(2)} -> port ${String(c.port).padStart(2)}: ${c.count}`);
console.log(`wrote ${join(outDir, `diff${tsuf}-${seed}${tag}.png`)} and diff${tsuf}-${seed}${tag}.json`);
