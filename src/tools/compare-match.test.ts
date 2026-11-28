/** Synthetic fixtures only: frame names come from midgame-plan-review.md section 3, pixels are made up. */
import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compareFrameNames, diffEvents, duplicateFrames, formatTable, pairFrames, runMatch, W, H } from './compare-match.ts';

describe('frame order', () => {
  it('sorts by round, throw, hook order, then index', () => {
    const shuffled = [
      'r2-open', 'r1-final', 'r1-t2-pose', 'r1-t1-crater', 'r1-t1-exp-c00', 'r1-t1-exp-c14', 'r1-t1-exp-e14', 'r1-t1-exp-e00',
      'r1-t1-ban-10', 'r1-t1-ban-02', 'r1-t1-flightend', 'r1-t1-pose', 'r1-t1-armsdown', 'r1-open', 'r1-t1-sun-shock',
      'r1-t1-dance-1R', 'r1-t1-dance-1L', 'r1-t1-dance-2L', 'r1-t1-gx3-48', 'r1-t1-gx3-01', 'r1-t1-gx1-02', 'r1-t1-gx-end', 'r1-t1-sun-reset',
    ];
    expect([...shuffled].sort(compareFrameNames)).toEqual([
      'r1-open', 'r1-t1-pose', 'r1-t1-armsdown', 'r1-t1-ban-02', 'r1-t1-ban-10', 'r1-t1-flightend', 'r1-t1-sun-shock',
      'r1-t1-exp-e00', 'r1-t1-exp-e14', 'r1-t1-exp-c14', 'r1-t1-exp-c00', 'r1-t1-crater', 'r1-t1-gx1-02', 'r1-t1-gx3-48', 'r1-t1-gx3-01',
      'r1-t1-gx-end', 'r1-t1-dance-1L', 'r1-t1-dance-1R', 'r1-t1-dance-2L', 'r1-t1-sun-reset', 'r1-t2-pose', 'r1-final', 'r2-open',
    ]);
  });

  it('pairs the union and flags the side that is missing', () => {
    expect(pairFrames(['r1-open', 'r1-final'], ['r1-open', 'r1-t1-pose'])).toEqual([
      { frame: 'r1-open', oracle: true, port: true },
      { frame: 'r1-t1-pose', oracle: false, port: true },
      { frame: 'r1-final', oracle: true, port: false },
    ]);
  });
});

describe('diffEvents', () => {
  const ev = (x: number, wind = 3) => [
    { frame: 'r1-t1-ban-01', round: 1, throw: 1, step: 1, 'x#': x, 'y#': 10, rot: 1, wind, gorillas: [[10, 20], [600, 30]] },
    { frame: 'r1-t1-ban-02', round: 1, throw: 1, step: 2, 'x#': 12, 'y#': 11, rot: 2, wind, gorillas: [[10, 20], [600, 30]] },
  ];
  it('ignores the real-QBasic capture internal file key but still diffs every other field', () => {
    const o = ev(2).map((e) => ({ ...e, file: 'F0001' }));
    expect(diffEvents(o, ev(2))).toEqual([]);
    expect(diffEvents(o.map((e, i) => (i === 1 ? { ...e, wind: 99 } : e)), ev(2)).map((m) => m.field)).toEqual(['wind']);
  });

  it('compares a banana by its exact hex, not by the decimal digits QBasic prints differently', () => {
    const b = (y: number, yHex: string) => [{ frame: 'r1-t1-ban-001', banana: { x: 1, y, rot: 1, xHex: '000000000000F03F', yHex } }];
    const h = '46B6C757399C5E40';
    expect(diffEvents(b(122.4409999323189, h), b(122.440999932319, h))).toEqual([]);
    expect(diffEvents(b(122.4409999323189, h), b(122.4409999323189, '46B6C757399C5E41')).map((m) => m.field)).toEqual(['banana']);
  });

  it('identical -> no mismatches', () => expect(diffEvents(ev(5), { events: ev(5) })).toEqual([]));
  it('reports the first differing field in frame order', () => {
    const m = diffEvents(ev(5), ev(6, 4));
    expect(m[0]).toEqual({ frame: 'r1-t1-ban-01', field: 'x#', oracle: 5, port: 6 });
    expect(m.map((x) => x.field)).toContain('wind');
  });
  it('flags a frame present on one side only', () => {
    expect(diffEvents(ev(5), ev(5).slice(0, 1))[0]).toMatchObject({ frame: 'r1-t1-ban-02', field: '(frame)', port: 'missing' });
  });
});

describe('runMatch', () => {
  const buf = (v: number, patch: [number, number][] = []) => {
    const b = new Uint8Array(W * H).fill(v);
    b[W * H - 1] = v + 1; // not flat, so it is not a blank frame
    for (const [i, a] of patch) b[i] = a;
    return b;
  };
  it('tables frames, names the first diverging frame and writes json + diff png', () => {
    const ev = mkdtempSync(join(tmpdir(), 'cmp-'));
    mkdirSync(join(ev, 'oracle'));
    const put = (side: 'oracle' | 'scene', frame: string, b: Uint8Array) =>
      writeFileSync(side === 'oracle' ? join(ev, 'oracle', `oracle-m1-${frame}.attr`) : join(ev, `scene-m1-${frame}.attr`), b);
    put('oracle', 'r1-open', buf(1)); put('scene', 'r1-open', buf(1));
    put('oracle', 'r1-t1-pose', buf(1)); put('scene', 'r1-t1-pose', buf(1, [[5, 2], [6, 2], [7, 2]]));
    put('oracle', 'r1-t1-armsdown', buf(1)); // port side missing
    put('scene', 'r1-final', buf(1)); // oracle side missing
    writeFileSync(join(ev, 'oracle', 'oracle-m1-events.json'), JSON.stringify([{ frame: 'r1-open', wind: 1 }]));
    writeFileSync(join(ev, 'scene-m1-events.json'), JSON.stringify([{ frame: 'r1-open', wind: 2 }]));

    const r = runMatch(ev, 'm1', { target: 'qb64' });
    expect(r.frames.map((f) => [f.frame, f.status, f.attrDiff])).toEqual([
      ['r1-open', 'ok', 0],
      ['r1-t1-pose', 'diff', 3],
      ['r1-t1-armsdown', 'missing-port', 0],
      ['r1-final', 'missing-oracle', 0],
    ]);
    expect(r.firstDivergingFrame).toBe('r1-t1-pose');
    expect(r.events.first).toMatchObject({ frame: 'r1-open', field: 'wind' });
    expect(r.failures).toBe(4);
    expect(existsSync(join(ev, 'compare', 'match-m1-r1-t1-pose.png'))).toBe(true);
    expect(existsSync(join(ev, 'compare', 'match-m1-r1-open.png'))).toBe(false);
    expect(JSON.parse(readFileSync(join(ev, 'compare', 'match-m1.json'), 'utf8')).firstDivergingFrame).toBe('r1-t1-pose');
    expect(formatTable(r)).toContain('first diverging frame: r1-t1-pose');
  });
});

describe('review-3 guards (M1, L8)', () => {
  it('M1: a match with no frames on either side fails even when both events files are empty', () => {
    const ev = mkdtempSync(join(tmpdir(), 'cmp0-'));
    mkdirSync(join(ev, 'oracle'));
    writeFileSync(join(ev, 'oracle', 'oracle-zz-events.json'), JSON.stringify({ events: [] }));
    writeFileSync(join(ev, 'scene-zz-events.json'), JSON.stringify({ events: [] }));
    const r = runMatch(ev, 'zz', { target: 'qb64' });
    expect(r.frames).toEqual([]);
    expect(r.failures).toBeGreaterThan(0);
  });

  it('L8: a duplicate frame name in an events file is a mismatch, not silently the last entry', () => {
    const dup = [{ frame: 'r1-open', wind: 1 }, { frame: 'r1-open', wind: 1 }];
    expect(duplicateFrames(dup)).toEqual(['r1-open']);
    expect(duplicateFrames({ events: [{ frame: 'a' }, { frame: 'b' }] })).toEqual([]);
    const m = diffEvents(dup, [{ frame: 'r1-open', wind: 1 }]);
    expect(m).toEqual([{ frame: 'r1-open', field: '(duplicate)', oracle: 'duplicate', port: 'ok' }]);
    expect(diffEvents([{ frame: 'r1-open', wind: 1 }], dup)[0]).toMatchObject({ field: '(duplicate)', port: 'duplicate' });
  });
});

describe('review-4 guards (R4-2)', () => {
  const setup = (match: string, oracleFrames: string[], portFrames: string[], events: string[], fill = 1) => {
    const ev = mkdtempSync(join(tmpdir(), 'cmp4-'));
    mkdirSync(join(ev, 'oracle'));
    // a frame with two colours so it is not blank, unless fill says otherwise
    const frame = () => {
      const b = new Uint8Array(W * H).fill(fill);
      if (fill !== 0) b[0] = fill + 1;
      return b;
    };
    for (const f of oracleFrames) writeFileSync(join(ev, 'oracle', `oracle-${match}-${f}.attr`), frame());
    for (const f of portFrames) writeFileSync(join(ev, `scene-${match}-${f}.attr`), frame());
    const list = JSON.stringify(events.map((frame) => ({ frame, wind: 1 })));
    writeFileSync(join(ev, 'oracle', `oracle-${match}-events.json`), list);
    writeFileSync(join(ev, `scene-${match}-events.json`), list);
    return ev;
  };

  it('control: frames present on both sides and listed in events pass', () => {
    const r = runMatch(setup('ok', ['r1-open'], ['r1-open'], ['r1-open']), 'ok', { target: 'qb64' });
    expect(r.failures).toBe(0);
  });

  it('B: an all-zero frame that is identical on both sides is a failure (status blank)', () => {
    const r = runMatch(setup('bb', ['r1-open'], ['r1-open'], ['r1-open'], 0), 'bb', { target: 'qb64' });
    expect(r.frames.map((f) => f.status)).toEqual(['blank']);
    expect(r.failures).toBeGreaterThan(0);
    expect(r.firstDivergingFrame).toBe('r1-open');
  });

  it('C: an events entry with no .attr on either side is a failure', () => {
    const r = runMatch(setup('cc', ['r1-open'], ['r1-open'], ['r1-open', 'r1-t1-pose']), 'cc', { target: 'qb64' });
    expect(r.frames.map((f) => [f.frame, f.status])).toEqual([['r1-open', 'ok'], ['r1-t1-pose', 'missing-oracle']]);
    expect(r.failures).toBeGreaterThan(0);
  });
});
