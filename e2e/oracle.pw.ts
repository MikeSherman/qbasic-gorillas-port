/**
 * Verbose local mode: the browser canvas against the ORACLE frames (QB64 and real QBasic), not the port's own.
 * The match tests run only when ORACLE_DIR points at a local evidence/ copy (gitignored; read-only here).
 * Never in CI: no workflow sets ORACLE_DIR.
 *
 *   qbasic: the 8 scripted matches whose seeds real QBasic's TIMER produces, frames in evidence/dos/frames
 *   qb64:   t_timer_seed (seed 10629.06640625 = QB64 TIMER at 02:57:09.066), frames in evidence/oracle
 *
 * The page seeds every round from the clock, so Date is fixed (page.clock.setFixedTime) at an instant whose
 * timerSeed is that round's seed before the round starts; timers and animation frames still step on the fake
 * clock. The canvas pictures are matched in order against the oracle's frames; only frames the oracle capture
 * did not dump (off-top holds, and banana steps a -BanEvery capture skipped) are taken from the page's own
 * Flow (ui-frames --top), and the report counts them. A throw must reach the last frame the page holds for
 * HOLD_MS or more (port timing): later frames can share one animation frame with the next screen.
 * Writes e2e-out/oracle-<match>-<target>.md (one row per distinct canvas picture) and
 * e2e-out/oracle-cannot-run.md (every other scripted match and target, with the reason).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { RenderTarget } from '../src/sim/target.ts';
import { rgbaHash } from './hash.ts';
import { canvasHash, dedupe, frameVerdict, matchInOrder, NEG, onlyCanvas, recordFrames, typeSetup, typeThrow } from './helpers.ts';
import { ORACLE_SUBDIR, readMove, scriptedMatches, verdict } from './oracle-cases.ts';
import { frameTimes, LiveMatch } from '../src/render/live-match.ts';
import { runUiMatch } from '../src/demo/ui-frames.ts';

const ORACLE_DIR = process.env.ORACLE_DIR;
/** a frame held this long is on the canvas at some 16 ms test step; a shorter one can be painted over first */
const HOLD_MS = 20;
/** the only frames that may come from the port when the oracle did not dump them: off-top holds and banana steps */
const PORT_OK = /-(top|ban)-\d+$/;

interface PlannedThrow {
  key: string; // rR-tT, as the oracle names it
  round: number;
  /** the frames the page plays for this throw, in order: name, the port's pixels, and whether it is held >= HOLD_MS */
  frames: { name: string; portHash: string; held: boolean }[];
}

/**
 * The page's frames per throw, from the repo's own headless tools: the names and pixels from `ui-frames --top`
 * (runUiMatch, the page's Flow with typed keys), and how long each is held from the throw's Playback timing
 * (LiveMatch.throwShot and frameTimes, the schedule Flow.startFly plays). A hit's last frame is rR-final.
 */
function throwPlan(match: string, target: RenderTarget): PlannedThrow[] {
  const mf = readMove(match);
  const ui = new Map(runUiMatch(mf, target, { top: true }).map((f) => [f.name, rgbaHash(f.attrs)]));
  const lm = new LiveMatch(0, {
    rounds: mf.rounds ?? mf.seeds.length,
    roundSeed: (r) => mf.seeds[r - 1]!,
    names: [mf.name1, mf.name2],
    target,
    ...(mf.gravity !== undefined ? { gravity: mf.gravity } : {}),
  });
  const out: PlannedThrow[] = [];
  for (const th of mf.throws) {
    if (lm.over) break; // the match ended before the throws ran out
    const pb = lm.throwShot(th.angle, th.velocity);
    const { at, end } = frameTimes(pb);
    const key = `r${pb.round}-t${pb.throwNo}`;
    const frames = pb.frames.map((f, i) => {
      const name = f.name === 'final' ? `r${pb.round}-final` : `${key}-${f.name}`;
      const portHash = ui.get(name);
      if (portHash === undefined) throw new Error(`${match}: ui-frames has no frame ${name}`);
      return { name, portHash, held: ((i + 1 < at.length ? at[i + 1]! : end) - at[i]!) * 1000 >= HOLD_MS };
    });
    out.push({ key, round: pb.round, frames });
  }
  return out;
}

/** the scripted matches the oracle mode runs; the coverage test below fails if this list and the rule disagree */
const CASES: { target: RenderTarget; match: string }[] = [
  ...['a_crater', 'b_sun', 'd_selfhit', 'e_offscreen', 'f_floor', 'h_p2_sun_lob', 'k_top_return', 'l_gravity5'].map((match) => ({ target: 'qbasic' as RenderTarget, match })),
  { target: 'qb64', match: 't_timer_seed' },
];

test('oracle coverage: the runnable scripted matches are exactly CASES; the rest are listed with reasons', () => {
  if (process.env.TZ !== 'UTC') throw new Error('run with TZ=UTC');
  const all = scriptedMatches().flatMap((m) => (['qbasic', 'qb64'] as RenderTarget[]).map((t) => verdict(m, t, ORACLE_DIR)));
  const runs = all.filter((v) => v.reasons.length === 0).map((v) => `${v.target} ${v.match}`);
  const cannot = all.filter((v) => v.reasons.length > 0);
  mkdirSync('e2e-out', { recursive: true });
  writeFileSync(
    'e2e-out/oracle-cannot-run.md',
    [
      `# Scripted matches the browser oracle mode cannot run${ORACLE_DIR ? '' : ' (frames not checked: ORACLE_DIR not set)'}`,
      '',
      '| match | target | rounds | reason |',
      '|---|---|---|---|',
      ...cannot.map((v) => `| ${v.match} | ${v.target} | ${v.rounds} | ${v.reasons.join('; ')} |`),
      '',
    ].join('\n'),
  );
  test.info().annotations.push({ type: 'oracle-coverage', description: `runs: ${runs.join(', ')}; cannot run: ${cannot.length} match/target pairs (e2e-out/oracle-cannot-run.md)` });
  expect(runs.sort()).toEqual(CASES.map((c) => `${c.target} ${c.match}`).sort());
});

for (const c of CASES) {
  test(`oracle ${c.target} ${c.match}: every canvas picture of every throw is an oracle frame`, async ({ page, browserName }) => {
    const odir = ORACLE_DIR ? join(ORACLE_DIR, ORACLE_SUBDIR[c.target]) : '';
    test.skip(browserName !== 'chromium', 'the local oracle mode runs on Chromium only');
    test.skip(!ORACLE_DIR || !existsSync(odir), 'ORACLE_DIR with local oracle frames not set');
    test.setTimeout(300_000); // f_floor has 21 throws, about 2000 canvas reads
    const mf = readMove(c.match);
    const v = verdict(c.match, c.target, ORACLE_DIR);
    expect(v.reasons).toEqual([]);
    const instants = v.instants!;
    const order = (JSON.parse(readFileSync(join(odir, `oracle-${c.match}-events.json`), 'utf8')) as { events: { frame: string }[] }).events.map((e) => e.frame);
    const oracleHash = new Map(order.map((name) => [name, rgbaHash(new Uint8Array(readFileSync(join(odir, `oracle-${c.match}-${name}.attr`))))]));
    const plan = throwPlan(c.match, c.target);
    // every oracle frame of a throw must be in the page's frame list, or the merged list below would be wrong
    for (const t of plan) for (const n of order.filter((o) => o.startsWith(`${t.key}-`))) expect(t.frames.map((f) => f.name), `${n} is a frame the page plays`).toContain(n);
    const openHash = (r: number): string | undefined => oracleHash.get(`r${r}-open`);

    await page.clock.install({ time: instants[0]! - 60_000 });
    await page.goto(`?target=${c.target}`);
    await page.clock.pauseAt(instants[0]!);
    await page.clock.setFixedTime(instants[0]!); // Date stays at round 1's instant; timers keep stepping
    await typeSetup(page, mf.name1, mf.name2, mf.rounds ?? mf.seeds.length, mf.gravity);
    await page.keyboard.press('p');
    await page.clock.runFor(32);
    expect(await onlyCanvas(page)).toEqual({ canvases: 1, text: '', others: [] });

    const rows: string[] = [];
    let failures = 0;
    let portOnly = 0;
    for (const [n, t] of plan.entries()) {
      const th = mf.throws[n]!;
      const key = t.key;
      const nextRound = n + 1 < plan.length ? plan[n + 1]!.round : t.round;
      // the oracle's pixels for every frame it dumps; the port's only for the off-top hold frames (top-<S>), which
      // the oracle harness does not dump (no -Top capture for real QBasic); consecutive equal pictures are one picture
      // The same goes for banana frames a capture made with -BanEvery k left out (f_floor's oracle has every 4th).
      // Any other frame comes from the oracle only: if the oracle lacks it, it is not expected at all.
      const merged = t.frames.flatMap((f) => {
        const o = oracleHash.get(f.name);
        if (o !== undefined) return [{ name: f.name, hash: o, oracle: true, held: f.held }];
        return PORT_OK.test(f.name) ? [{ name: f.name, hash: f.portHash, oracle: false, held: f.held }] : [];
      });
      const frames = dedupe(merged);
      // the last frame the page holds for HOLD_MS or more (port timing); frames after it can share an animation frame with the next screen
      let reach = frames.length - 1;
      while (reach > 0 && !frames[reach]!.held) reach--;
      // negative control: a frame the page never shows, put first (only the first-frame check may fail)
      if (NEG === 'extra-first') {
        frames.unshift({ name: 'neg-extra-first', hash: '0'.repeat(64), oracle: true, held: true });
        reach++;
      }
      const known = new Set(frames.map((f) => f.hash));
      await typeThrow(page, th.angle, th.velocity);
      // this throw ends the round: the next round reads the clock when it starts, so set it now
      if (nextRound !== t.round) await page.clock.setFixedTime(instants[nextRound - 1]!);
      const seen = await recordFrames(page, 30_000, (h, s) => s.length > 0 && !known.has(h));
      const flight = seen.slice(0, -1);
      const idx = matchInOrder(flight, frames);
      flight.forEach((h, i) => {
        if (idx[i]! < 0) failures++;
        else if (!frames[idx[i]!]!.oracle) portOnly++;
        rows.push(`| ${key} | ${h.slice(0, 12)} | ${idx[i]! >= 0 ? frames[idx[i]!]!.name + (frames[idx[i]!]!.oracle ? '' : ' (port pixels: not dumped by the oracle)') : 'NO FRAME (in order)'} |`);
      });
      const fv = frameVerdict(idx, frames.length);
      const reached = idx.length > 0 && idx[idx.length - 1]! >= reach;
      rows.push(`| ${key} | (after flight) | ${flight.length} pictures; ${frames.length} distinct frames for this throw, must reach ${frames[reach]!.name}; verdict ${JSON.stringify({ ...fv, reached })} |`);
      // soft: every failing check of every throw is listed
      expect.soft(fv.allInOrder, `throw ${key}: every picture is an oracle frame, in order (frames the oracle did not dump: the port)`).toBe(true);
      expect.soft(fv.first, `throw ${key} starts on the oracle's first frame`).toBe(true);
      expect.soft(reached, `throw ${key} ends on the oracle's last frame the page holds for ${HOLD_MS} ms or more (${frames[reach]!.name})`).toBe(true);
      if (nextRound !== t.round) {
        // wait (page time) until the next round's opening scene is on the canvas before typing its first throw
        const open = openHash(nextRound);
        expect(open, `oracle has r${nextRound}-open`).toBeDefined();
        const opened = await recordFrames(page, 60_000, (h) => h === open);
        expect(opened[opened.length - 1], `round ${nextRound} opens on the oracle's r${nextRound}-open frame`).toBe(open);
        rows.push(`| r${nextRound}-open | ${(await canvasHash(page)).slice(0, 12)} | round ${nextRound} seed ${mf.seeds[nextRound - 1]} at ${new Date(instants[nextRound - 1]!).toISOString()} |`);
      }
    }
    mkdirSync('e2e-out', { recursive: true });
    writeFileSync(
      `e2e-out/oracle-${c.match}-${c.target}.md`,
      [
        `# ${c.match} under ${c.target}: browser canvas vs ${ORACLE_SUBDIR[c.target]}`,
        '',
        `${mf.seeds.length} round(s), seeds ${mf.seeds.join(', ')} at ${instants.map((t) => new Date(t).toISOString()).join(', ')}; ${failures} pictures without a frame; ${portOnly} pictures are frames the oracle did not dump (off-top holds, or banana steps skipped by -BanEvery), compared with the port's pixels`,
        '',
        '| throw | canvas sha256 | oracle frame |',
        '|---|---|---|',
        ...rows,
        '',
      ].join('\n'),
    );
    expect(failures).toBe(0);
  });
}
