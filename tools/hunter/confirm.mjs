// Confirm games on real QBasic: capture each move file under DOSBox-X, play it with the clean port, compare.
// Usage: node tools/hunter/confirm.mjs --out <result.json> <move file>...
// Per game: tools/dos/run-dos-oracle.mjs --move-file (one emulator at a time, pinned config), then
// `match-frames --target qbasic` and `compare-match --target qbasic --oracle-dir evidence/dos/frames`.
// A game is confirmed when every frame is at 0 px and no frame is missing on either side. Banana and impact
// bits are not compared: on the qbasic target they differ from real QBasic by design (docs/campaigns/README.md).
// Needs QBASIC.EXE, DOSBox-X and the original GORILLA.BAS (tools/dos/README.md). Writes under evidence/ only.
// The out file is rewritten after every game, and a rerun skips games already in it.
/* global process, console */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { runProcess } from '../lib/proc.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const ev = path.join(root, 'evidence');
const tsx = path.join(root, 'node_modules', '.bin', 'tsx');

/** Frame verdict of a compare-match report: frames only, events ignored. */
export function frameVerdict(report) {
  const bad = report.frames.filter((f) => f.status !== 'ok');
  return { frames: report.frames.length, bad: bad.length, first: bad[0] ? `${bad[0].frame} ${bad[0].status} ${bad[0].attrDiff}` : null, confirmed: report.frames.length > 0 && bad.length === 0 };
}

function matchName(file) {
  const m = /^\s*match\s+(\S+)/m.exec(readFileSync(file, 'utf8'));
  if (!m) throw new Error(`${file}: no match line`);
  return m[1];
}

async function main() {
  const { values: v, positionals } = parseArgs({ options: { out: { type: 'string' }, timeout: { type: 'string' } }, allowPositionals: true });
  if (!v.out || positionals.length === 0) {
    console.error('usage: confirm.mjs --out <result.json> <move file>...');
    process.exit(2);
  }
  const out = existsSync(v.out) ? JSON.parse(readFileSync(v.out, 'utf8')) : {};
  for (const file of positionals) {
    const name = matchName(file);
    if (out[name]) continue;
    const t0 = Date.now();
    const cap = await runProcess(process.execPath, [path.join(root, 'tools', 'dos', 'run-dos-oracle.mjs'), '--move-file', file, '--timeout', v.timeout ?? '1500'], { cwd: root, stdio: 'ignore' });
    const capSeconds = (Date.now() - t0) / 1000;
    if (cap.code !== 0) {
      out[name] = { file, error: `capture exit ${cap.code}`, capSeconds };
    } else {
      await runProcess(tsx, [path.join(root, 'src', 'demo', 'match-frames.ts'), file, '--target', 'qbasic', '--out', ev], { cwd: root, stdio: 'ignore' });
      await runProcess(tsx, [path.join(root, 'src', 'tools', 'compare.ts'), '--match', name, '--target', 'qbasic', '--oracle-dir', path.join(ev, 'dos', 'frames')], { cwd: root, stdio: 'ignore' });
      const rep = path.join(ev, 'compare', `match-qbasic-${name}.json`);
      out[name] = existsSync(rep) ? { file, capSeconds, ...frameVerdict(JSON.parse(readFileSync(rep, 'utf8'))) } : { file, error: 'no compare report', capSeconds };
    }
    writeFileSync(v.out, JSON.stringify(out, null, 1));
    console.log(`${name}: ${JSON.stringify(out[name])}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
