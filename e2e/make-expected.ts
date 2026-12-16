/**
 * Writes what the browser tests expect, using the repo's own headless tools. Run by e2e/global-setup.ts.
 *
 *   npx tsx e2e/make-expected.ts [out dir]   (default e2e-out/, gitignored)
 *
 * For each target it writes a move file whose round seed is timerSeed(SMOKE_TIME, target), runs
 * `ui-frames` on it (the page's own Flow, typed keys), and stores the SHA-256 of every frame as the
 * RGBA the page puts on the canvas (attrBufferToRGBA with the game palette). The browser test hashes
 * canvas.getImageData() the same way, so equal hashes mean equal pixels.
 *
 * It also plays the full-game scripts of e2e/games.ts (two matches with play again y and n, and an AI vs AI round)
 * through the same Flow (e2e/game-twin.ts) and writes every canvas picture to e2e-out/expected-games-<target>.json.
 *
 * Needs TZ=UTC: timerSeed reads local hours, and the browser context runs with timezoneId 'UTC'.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { timerSeed } from '../src/sim/game.ts';
import type { RenderTarget } from '../src/sim/target.ts';
import { rgbaHash } from './hash.ts';
import { SMOKE, type Expected } from './shared.ts';
import { GAME_TESTS, type GameExpected } from './games.ts';
import { playScript } from './game-twin.ts';

function main(): void {
  if (process.env.TZ !== 'UTC') throw new Error('run with TZ=UTC (the browser context uses timezoneId UTC)');
  const out = process.argv[2] ?? 'e2e-out';
  mkdirSync(out, { recursive: true });
  for (const target of ['qbasic', 'qb64'] as RenderTarget[]) {
    const seed = timerSeed(new Date(SMOKE.timeMs), target);
    const match = `smoke_${target}`;
    const mf = join(out, `${match}.txt`);
    writeFileSync(
      mf,
      [`match ${match}`, `name1 ${SMOKE.name1}`, `name2 ${SMOKE.name2}`, 'rounds 1', `round seed ${seed}`, `throw ${SMOKE.angle} ${SMOKE.velocity}`, ''].join('\n'),
    );
    const dir = join(out, target);
    execFileSync('npx', ['tsx', 'src/demo/ui-frames.ts', mf, '--target', target, '--out', dir], { stdio: 'inherit' });
    const prefix = `scene${target === 'qbasic' ? '-qbasic' : ''}-${match}-`;
    const frames = readdirSync(dir)
      .filter((f) => f.startsWith(prefix) && f.endsWith('.attr'))
      .map((f) => f.slice(prefix.length, -'.attr'.length));
    // ui-frames writes names in play order in its events file; use that order
    const events = JSON.parse(readFileSync(join(dir, `${prefix}events.json`), 'utf8')) as { frame: string }[];
    const order = events.map((e) => e.frame).filter((n) => frames.includes(n));
    const exp: Expected = {
      target,
      seed,
      frames: order.map((name) => ({ name, hash: rgbaHash(new Uint8Array(readFileSync(join(dir, `${prefix}${name}.attr`)))) })),
    };
    writeFileSync(join(out, `expected-${target}.json`), JSON.stringify(exp, null, 1));
    console.log(`make-expected: ${target} seed ${seed}: ${exp.frames.length} frames`);
    const games: GameExpected[] = Object.entries(GAME_TESTS).map(([test, steps]) => ({ target, test, segments: playScript(steps, target) }));
    writeFileSync(join(out, `expected-games-${target}.json`), JSON.stringify(games, null, 1));
    console.log(`make-expected: ${target} games: ${games.map((g) => `${g.test} ${g.segments.reduce((n, s) => n + s.pictures.length, 0)} pictures`).join(', ')}`);
  }
}

main();
