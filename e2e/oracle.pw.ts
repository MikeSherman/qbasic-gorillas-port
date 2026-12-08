/**
 * Verbose local mode: the browser canvas against the ORACLE frames (QB64 and real QBasic), not the port's own.
 * Runs only when ORACLE_DIR points at a local evidence/ copy (gitignored; read-only here). Never in CI.
 *
 *   qb64:   t_timer_seed (seed 10629.06640625 = QB64 TIMER at 02:57:09.066), evidence/oracle/oracle-t_timer_seed-*.attr
 *   qbasic: a_crater (seed 2024, three throws, the last one hits), evidence/dos/frames/oracle-a_crater-*.attr
 *
 * The page seeds every round from the clock, so the fake clock is paused at an instant whose timerSeed is the
 * match's seed. Writes e2e-out/oracle-<match>-<target>.md: one row per distinct canvas picture.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { timerSeed } from '../src/sim/game.ts';
import { parseMoveFile } from '../src/demo/match-frames.ts';
import type { RenderTarget } from '../src/sim/target.ts';
import { rgbaHash } from './hash.ts';
import { dedupe, frameVerdict, matchInOrder, NEG, onlyCanvas, recordFrames, typeSetup, typeThrow } from './helpers.ts';

const ORACLE_DIR = process.env.ORACLE_DIR;

/** first local instant (UTC, 2026-01-01) at or after `fromMs` whose timerSeed is exactly `seed`, scanning 1 ms steps */
function instantFor(seed: number, target: RenderTarget, fromMs: number): number {
  for (let ms = fromMs; ms < fromMs + 120_000; ms++) if (timerSeed(new Date(Date.UTC(2026, 0, 1) + ms), target) === seed) return Date.UTC(2026, 0, 1) + ms;
  throw new Error(`no instant near ${fromMs} ms gives seed ${seed} under ${target}`);
}

const CASES: { target: RenderTarget; match: string; dir: string; from: number }[] = [
  { target: 'qb64', match: 't_timer_seed', dir: 'oracle', from: (2 * 3600 + 57 * 60 + 8) * 1000 },
  { target: 'qbasic', match: 'a_crater', dir: 'dos/frames', from: 2023 * 1000 },
];

for (const c of CASES) {
  test(`oracle ${c.target} ${c.match}: every canvas picture of every throw is an oracle frame`, async ({ page }) => {
    test.skip(!ORACLE_DIR || !existsSync(join(ORACLE_DIR, c.dir)), 'ORACLE_DIR with local oracle frames not set');
    const mf = parseMoveFile(readFileSync(`tools/oracle/matches/${c.match}.txt`, 'utf8'));
    expect(mf.seeds.length, 'one-round matches only (the clock is set once, for round 1)').toBe(1);
    const t = instantFor(mf.seeds[0]!, c.target, c.from);
    const odir = join(ORACLE_DIR!, c.dir);
    const order = (JSON.parse(readFileSync(join(odir, `oracle-${c.match}-events.json`), 'utf8')) as { events: { frame: string }[] }).events.map((e) => e.frame);
    const oracle = order.map((name) => ({ name, hash: rgbaHash(new Uint8Array(readFileSync(join(odir, `oracle-${c.match}-${name}.attr`)))) }));

    await page.clock.install({ time: t - 60_000 });
    await page.goto(`?target=${c.target}`);
    await page.clock.pauseAt(t);
    await typeSetup(page, mf.name1, mf.name2, mf.rounds ?? mf.seeds.length, mf.gravity);
    await page.keyboard.press('p');
    await page.clock.runFor(32);
    expect(await onlyCanvas(page)).toEqual({ canvases: 1, text: '', others: [] });

    const rows: string[] = [];
    let failures = 0;
    for (const [n, th] of mf.throws.entries()) {
      // consecutive equal oracle frames are one picture on a canvas
      const frames = dedupe(oracle.filter((f) => f.name.startsWith(`r1-t${n + 1}-`)));
      // negative control: a frame the page never shows, put first (only the first-frame check may fail)
      if (NEG === 'extra-first') frames.unshift({ name: 'neg-extra-first', hash: '0'.repeat(64) });
      const known = new Set(frames.map((f) => f.hash));
      await typeThrow(page, th.angle, th.velocity);
      const seen = await recordFrames(page, 30_000, (h, s) => s.length > 0 && !known.has(h));
      const flight = seen.slice(0, -1);
      const idx = matchInOrder(flight, frames);
      flight.forEach((h, i) => {
        if (idx[i]! < 0) failures++;
        rows.push(`| ${n + 1} | ${h.slice(0, 12)} | ${idx[i]! >= 0 ? frames[idx[i]!]!.name : 'NO ORACLE FRAME (in order)'} |`);
      });
      const v = frameVerdict(idx, frames.length);
      rows.push(`| ${n + 1} | (after flight) | ${flight.length} pictures; oracle has ${frames.length} distinct pictures for this throw; verdict ${JSON.stringify(v)} |`);
      // soft: every failing check of every throw is listed
      expect.soft(v.allInOrder, `throw ${n + 1}: every picture is an oracle frame, in order`).toBe(true);
      expect.soft(v.first, `throw ${n + 1} starts on the oracle's first frame`).toBe(true);
      expect.soft(v.last, `throw ${n + 1} ends on the oracle's last frame`).toBe(true);
    }
    mkdirSync('e2e-out', { recursive: true });
    writeFileSync(
      `e2e-out/oracle-${c.match}-${c.target}.md`,
      [`# ${c.match} under ${c.target}: browser canvas vs ${c.dir}`, '', `instant ${new Date(t).toISOString()} (seed ${mf.seeds[0]}), ${failures} pictures without an oracle frame`, '', '| throw | canvas sha256 | oracle frame |', '|---|---|---|', ...rows, ''].join('\n'),
    );
    expect(failures).toBe(0);
  });
}
