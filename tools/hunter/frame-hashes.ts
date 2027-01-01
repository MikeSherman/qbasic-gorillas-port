/**
 * `npx tsx tools/hunter/frame-hashes.ts --root <tree> --out <file.jsonl> <move file>...`
 *
 * Plays each move file with the port of the tree at <root> (its src/demo/match-frames.ts, --target qbasic,
 * every banana step) and appends one JSON line per game as it ends: {game, frames: [[frame, sha256 of the attr
 * bytes (16 hex)], ...]} in frame order, or {game, error} when the run throws. A line per game lets the caller
 * kill a hung run and keep the games that finished. The frames are the ones `npm run match-frames -- --target qbasic` writes.
 */
import { createHash } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const flag = (n: string): string | undefined => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const root = flag('--root');
  const out = flag('--out');
  const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1]!.startsWith('--')));
  if (!root || !out || files.length === 0) {
    console.error('usage: frame-hashes --root <tree> --out <file.jsonl> <move file>...');
    process.exit(2);
  }
  const mf = (await import(pathToFileURL(join(root, 'src/demo/match-frames.ts')).href)) as typeof import('../../src/demo/match-frames.ts');
  for (const file of files) {
    const game = basename(file, '.txt');
    const frames: [string, string][] = [];
    try {
      mf.runMatch(mf.parseMoveFile(readFileSync(file, 'utf8')), (name, attrs) => {
        frames.push([name, createHash('sha256').update(attrs).digest('hex').slice(0, 16)]);
      }, { banEvery: 1, target: 'qbasic' });
      appendFileSync(out, JSON.stringify({ game, frames }) + '\n');
    } catch (e) {
      appendFileSync(out, JSON.stringify({ game, error: e instanceof Error ? e.message.slice(0, 200) : String(e) }) + '\n');
    }
  }
}

await main();
