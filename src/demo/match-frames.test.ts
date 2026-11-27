import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame } from '../sim/game.ts';
import { hudTexts } from '../render/hud.ts';
import { rasterizeScene } from '../render/scene.ts';
import { parseMoveFile, runMatch, type FrameEvent } from './match-frames.ts';

const sample = parseMoveFile(readFileSync(`${process.cwd()}/src/demo/__fixtures__/sample-match.txt`, 'utf8'));

function play(banEvery = 1) {
  const frames = new Map<string, Uint8Array>();
  const events: FrameEvent[] = [];
  const scores = runMatch(sample, (n, a, e) => { frames.set(n, a); events.push(e); }, { banEvery });
  return { frames, events, scores };
}

describe('parseMoveFile', () => {
  it('reads match, per-round seeds and the global throw queue, skipping comments', () => {
    expect(sample.match).toBe('sample');
    expect(sample.seeds).toEqual([2024, 7]);
    expect(sample.throws).toHaveLength(3);
  });
  it('reads a gravity line, velocity 0/1 and decimal angles; no gravity line means undefined (9.8)', () => {
    const mf = parseMoveFile('gravity 5\nround seed 1\nthrow 33.333 0\nthrow 12.5 1');
    expect(mf.gravity).toBe(5);
    expect(mf.throws).toEqual([{ angle: 33.333, velocity: 0 }, { angle: 12.5, velocity: 1 }]);
    expect(parseMoveFile('round seed 1').gravity).toBeUndefined();
  });
  it('rejects gravity 0', () => {
    expect(() => parseMoveFile('gravity 0')).toThrow(/gravity must be > 0/);
  });
  it('rounds a decimal velocity like QB64 (half to even) and rejects an INTEGER overflow', () => {
    const v = parseMoveFile('throw 45 55.5\nthrow 45 56.5\nthrow 45 0.5\nthrow 45 1.5\nthrow 45 199.51').throws.map((t) => t.velocity);
    expect(v).toEqual([56, 56, 0, 2, 200]);
    expect(() => parseMoveFile('throw 45 32767.5')).toThrow(/overflows/);
  });
  it('reads fractional and large round seeds', () => {
    expect(parseMoveFile('round seed 43200.57\nround seed -0.5\nround seed 4294967296.5').seeds).toEqual([43200.57, -0.5, 4294967296.5]);
  });
});

describe('parseMoveFile stress labelling', () => {
  it('flags velocity > 360 and round seeds outside the TIMER range, but still parses them', () => {
    const mf = parseMoveFile('round seed 43200.5\nround seed -7\nround seed 86400\nthrow 45 360\nthrow 45 500');
    expect(mf.stress).toHaveLength(3);
    expect(mf.stress.join('|')).toMatch(/round seed -7.*\|round seed 86400.*\|velocity 500/);
    expect(parseMoveFile('round seed 0\nthrow 45 360').stress).toEqual([]);
  });
});

describe('runMatch', () => {
  const { frames, events, scores } = play(5);
  it('r1-open equals today\'s opening frame for seed 2024 (0 differing pixels)', () => {
    const game = createGame({ seed: 2024 });
    const want = rasterizeScene(game.cityscape, hudTexts(game, { player1Name: 'Player 1', player2Name: 'Player 2', current: 1 }));
    const got = frames.get('r1-open')!;
    let diff = 0;
    for (let y = 0; y < 350; y++) for (let x = 0; x < 640; x++) if (want.attrAt(x, y) !== got[y * 640 + x]) diff++;
    expect(diff).toBe(0);
  });
  it('scores the hit, and J carries over so player 2 throws first in round 2', () => {
    expect(scores).toEqual({ 1: 1, 2: 0 });
    expect(events.find((e) => e.frame === 'r2-t1-pose')?.player).toBe(2);
    expect(frames.has('r1-final')).toBe(true);
  });
  it('captures only banana steps that are multiples of k, like the oracle BanEvery', () => {
    const steps = events.filter((e) => e.frame.startsWith('r1-t1-ban-')).map((e) => e.step!);
    expect(steps[0]).toBe(0);
    expect(steps.length).toBeGreaterThan(1);
    expect(steps.every((s) => s % 5 === 0)).toBe(true);
    expect(events.find((e) => e.frame === 'r1-t1-flightend')?.impact?.xHex).toMatch(/^[0-9A-F]{16}$/);
  });
});
