import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { DenseAttrBuffer } from '../sim/collision.ts';
import { parseMoveFile, runMatch } from '../demo/match-frames.ts';
import { frameHash, parseHashes } from '../demo/oracle-hashes.ts';
import { applyJournal, copyBuffer, frameTimes, LiveMatch } from './live-match.ts';

/** Number of pixels that differ between two buffers. */
function diff(a: DenseAttrBuffer, b: DenseAttrBuffer): number {
  let n = 0;
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) if (a.attrAt(x, y) !== b.attrAt(x, y)) n++;
  return n;
}

describe('banana above the screen (y <= 0)', () => {
  it('live display erases the last banana on the first off-top step and holds an empty top', () => {
    // seed 2024, P1 angle 83 velocity 95 (a reported case): the banana leaves through the top and comes back down
    const m = new LiveMatch(2024);
    const pb = m.throwShot(83, 95);
    const names = pb.frames.map((f) => f.name);
    const firstTop = names.findIndex((n) => n.startsWith('top-'));
    expect(firstTop).toBeGreaterThan(0);
    expect(names[firstTop - 1]).toMatch(/^ban-/);

    const disp = copyBuffer(pb.start, new DenseAttrBuffer(640, 350));
    const shown: DenseAttrBuffer[] = [];
    let at = 0;
    for (const f of pb.frames) {
      applyJournal(disp, pb.journal, at, f.upto);
      at = f.upto;
      shown.push(copyBuffer(disp, new DenseAttrBuffer(640, 350)));
    }
    // (no sun hit in this throw, so rows 0..39 are as before the first banana)
    // the first top frame differs from the last drawn banana frame (the erase), and the top rows are clear
    const lastBan = shown[firstTop - 1]!;
    const top = shown[firstTop]!;
    expect(diff(lastBan, top)).toBeGreaterThan(0);
    for (let y = 0; y < 40; y++) for (let x = 0; x < 640; x++) expect(top.attrAt(x, y)).toBe(shown[names.indexOf('armsdown')]!.attrAt(x, y));
    // every off-top frame keeps the empty top, and the first one is shown after the Rest of its own step
    const tops = names.map((n, i) => (n.startsWith('top-') ? i : -1)).filter((i) => i >= 0);
    for (const i of tops) expect(diff(shown[i]!, top)).toBe(0);
    const { at: when } = frameTimes(pb);
    expect(when[firstTop]! - when[firstTop - 1]!).toBeGreaterThan(0);
  });

  it('matches the QB64 oracle captured with the top option (offtop_probe, 163 top frames)', () => {
    const text = readFileSync(`${process.cwd()}/src/demo/__fixtures__/oracle-offtop_probe.hashes`, 'utf8');
    const want = parseHashes(text, 'offtop_probe');
    const got: string[] = [];
    runMatch(parseMoveFile(readFileSync(`${process.cwd()}/tools/oracle/matches/offtop_probe.txt`, 'utf8')), (name, attrs) => got.push(`${name} ${frameHash(attrs)}`), { banEvery: 1, target: 'qb64', top: true });
    expect(want.filter((w) => w[0]!.includes('-top-')).length).toBeGreaterThan(100);
    expect(got).toEqual(want.map((w) => `${w[0]} ${w[1]}`));
  });

  it('default match-frames output has no top frames (committed oracle frame lists stay valid)', () => {
    const names: string[] = [];
    runMatch(parseMoveFile(readFileSync(`${process.cwd()}/tools/oracle/matches/offtop_probe.txt`, 'utf8')), (n) => names.push(n), { target: 'qb64' });
    expect(names.some((n) => n.includes('-top-'))).toBe(false);
  });
});

describe('flights that stay above the screen for hours', () => {
  const impactOf = (text: string, top: boolean, target: 'qb64' | 'qbasic') => {
    let at: { x: number; xHex: string; yHex: string } | undefined;
    runMatch(
      parseMoveFile(text),
      (name, _a, ev) => {
        if (name.endsWith('flightend')) at = (ev as unknown as { impact: { x: number; xHex: string; yHex: string } }).impact;
      },
      { banEvery: 1000, target, top },
    );
    return at;
  };
  const moves = (g: number) => `match offtop_long\ngravity ${g}\nround seed 17\nthrow 90 360\n`;

  it('fast-forward gives the same landing as the exact loop (gravity 0.05, 144k steps)', () => {
    for (const target of ['qb64', 'qbasic'] as const) {
      const exact = impactOf(moves(0.05), true, target);
      expect(exact).toBeDefined();
      expect(impactOf(moves(0.05), false, target)).toEqual(exact);
    }
  }, 120000);

  it('gravity 0.0001 (72 million steps) lands where the QB64 oracle landed, in bounded time', () => {
    const t0 = Date.now();
    const at = impactOf(moves(0.0001), false, 'qb64')!;
    // ofs3_endless QB64 capture: y is bit-identical (same step count); x differs by 5e-12 (COS(90 deg) * 360 * 7.2e6 s amplifies one ULP)
    expect(at.yHex).toBe('00C0DB34C6FE6940');
    expect(Math.abs(at.x - 140.000000158709)).toBeLessThan(1e-9);
    expect(Date.now() - t0).toBeLessThan(30000);
  }, 60000);

  it('an endless flight (gravity 1e-300) ends like a shot off the side: bounded frames and wait, no impact, next turn', () => {
    const m = new LiveMatch(17, { gravity: 1e-300 });
    const pb = m.throwShot(90, 360);
    expect(pb.frames.length).toBeLessThan(5000);
    expect(pb.hit).toBe(false);
    expect(frameTimes(pb).at.at(-1)!).toBeLessThan(3700); // about an hour of waiting, not months
    expect(pb.frames.some((f) => f.name === 'crater' || f.name.startsWith('exp-'))).toBe(false);
    expect(m.current).toBe(2);
    expect(m.throwShot(45, 60).player).toBe(2);
  }, 60000);
});