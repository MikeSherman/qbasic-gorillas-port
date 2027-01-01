import { describe, expect, it } from 'vitest';
// @ts-expect-error TS7016: the .mjs tools have no declaration files (tools/*.mjs convention)
import { applyMutant, diffHashes, mutantKey, parseRun, sampleMutants, survivors } from './mutants.mjs';
// @ts-expect-error TS7016: see above
import { frameVerdict } from './confirm.mjs';
// @ts-expect-error TS7016: see above
import { buildPrompt, extractMoveFile, feedbackText, mutantDiff, throwCount } from './prompt.mjs';

// A small Stryker mutation-testing-elements report: lines are 1-based, columns are 1-based, end column exclusive.
const report = {
  files: {
    'src/sim/a.ts': {
      source: 'const x = 1;\nif (x > 0) y();\n',
      mutants: [
        { id: '1', mutatorName: 'EqualityOperator', replacement: 'x >= 0', status: 'Survived', location: { start: { line: 2, column: 5 }, end: { line: 2, column: 10 } } },
        { id: '2', mutatorName: 'BooleanLiteral', replacement: 'false', status: 'Killed', location: { start: { line: 2, column: 5 }, end: { line: 2, column: 10 } } },
        { id: '3', mutatorName: 'BlockStatement', replacement: '{}', status: 'NoCoverage', location: { start: { line: 1, column: 1 }, end: { line: 2, column: 16 } } },
      ],
    },
    'src/sim/b.ts': { source: 'z;\n', mutants: [{ id: '4', mutatorName: 'X', replacement: 'q', status: 'Survived', location: { start: { line: 1, column: 1 }, end: { line: 1, column: 2 } } }] },
  },
};

describe('applyMutant', () => {
  it('replaces the 1-based, end-exclusive range on one line', () => {
    const m = report.files['src/sim/a.ts'].mutants[0]!;
    expect(applyMutant(report.files['src/sim/a.ts'].source, m)).toBe('const x = 1;\nif (x >= 0) y();\n');
  });

  it('replaces a range across lines', () => {
    const m = report.files['src/sim/a.ts'].mutants[2]!;
    expect(applyMutant(report.files['src/sim/a.ts'].source, m)).toBe('{}\n');
  });

  it('refuses a range outside the source, so a stale report cannot write a wrong file', () => {
    const m = { ...report.files['src/sim/b.ts'].mutants[0]!, location: { start: { line: 3, column: 1 }, end: { line: 3, column: 2 } } };
    expect(() => applyMutant('z;\n', m)).toThrow(/outside/);
  });
});

describe('survivors and sampleMutants', () => {
  it('lists Survived and NoCoverage mutants of the files asked for, with a stable key', () => {
    const s = survivors(report, ['src/sim/a.ts']);
    expect(s.map((m: { id: string }) => m.id)).toEqual(['1', '3']);
    expect(mutantKey(s[0])).toBe('src/sim/a.ts:2:5-2:10 EqualityOperator x >= 0');
  });

  it('draws the same sample for the same seed and never repeats a mutant', () => {
    const all = survivors(report, ['src/sim/a.ts', 'src/sim/b.ts']);
    const a = sampleMutants(all, 2, 312);
    expect(sampleMutants(all, 2, 312)).toEqual(a);
    expect(new Set(a.map((m: { id: string }) => m.id)).size).toBe(2);
    expect(sampleMutants(all, 10, 312)).toHaveLength(3);
  });
});

describe('diffHashes', () => {
  const clean = { g1: [['r1-open', 'a'], ['r1-t1-pose', 'b']], g2: [['r1-open', 'c']] };

  it('kills on the first frame whose hash differs', () => {
    const d = diffHashes(clean, { g1: [['r1-open', 'a'], ['r1-t1-pose', 'X']], g2: [['r1-open', 'c']] });
    expect(d).toEqual({ g1: { killed: true, first: 'r1-t1-pose', differing: 1 }, g2: { killed: false, first: null, differing: 0 } });
  });

  it('kills when the frame list changes, even with equal hashes so far', () => {
    const d = diffHashes(clean, { g1: [['r1-open', 'a']], g2: [['r1-open', 'c'], ['r1-final', 'd']] });
    expect(d.g1).toEqual({ killed: true, first: 'r1-t1-pose', differing: 1 });
    expect(d.g2).toEqual({ killed: true, first: 'r1-final', differing: 1 });
  });

  it('kills when the mutant run threw (error in place of a frame list)', () => {
    expect(diffHashes(clean, { g1: { error: 'RangeError' }, g2: clean.g2 }).g1).toEqual({ killed: true, first: '(error) RangeError', differing: 1 });
  });
});

describe('parseRun', () => {
  it('reads one line per game and skips a torn last line from a killed run', () => {
    const text = '{"game":"g1","frames":[["r1-open","a"]]}\n{"game":"g2","error":"boom"}\n{"game":"g3","fra';
    expect(parseRun(text)).toEqual({ g1: [['r1-open', 'a']], g2: { error: 'boom' } });
  });
});

describe('frameVerdict', () => {
  it('confirms only when every frame is ok, and ignores event mismatches', () => {
    const ok = { frames: [{ frame: 'r1-open', status: 'ok', attrDiff: 0 }], events: { checked: true, mismatches: [{}] } };
    expect(frameVerdict(ok)).toEqual({ frames: 1, bad: 0, first: null, confirmed: true });
    const bad = { frames: [{ frame: 'r1-open', status: 'ok', attrDiff: 0 }, { frame: 'r1-t1-pose', status: 'missing-oracle', attrDiff: 0 }] };
    expect(frameVerdict(bad)).toMatchObject({ bad: 1, first: 'r1-t1-pose missing-oracle 0', confirmed: false });
    expect(frameVerdict({ frames: [] }).confirmed).toBe(false);
  });
});

describe('prompt', () => {
  const m = report.files['src/sim/a.ts'].mutants[0]!;
  const source = report.files['src/sim/a.ts'].source;
  const mutated = applyMutant(source, m);

  it('shows the changed line before and after', () => {
    expect(mutantDiff(source, mutated, { ...m, file: 'src/sim/a.ts' })).toBe('--- src/sim/a.ts (port)\n+++ src/sim/a.ts (mutant)\n-if (x > 0) y();\n+if (x >= 0) y();');
  });

  it('is the same text for the same inputs and carries earlier tries with their result', () => {
    const args = { m: { ...m, file: 'src/sim/a.ts' }, source, mutated, moveRules: 'match <name>', maxThrows: 40 };
    expect(buildPrompt(args)).toBe(buildPrompt(args));
    const p = buildPrompt({ ...args, history: [{ moveFile: 'match x\nthrow 45 50', feedback: 'no frame differs (10 frames compared).' }] });
    expect(p).toContain('Try 1 was:');
    expect(p).toContain('Result: no frame differs (10 frames compared).');
  });

  it('takes the first code block and sets the match name', () => {
    const r = 'Here:\n```text\nmatch mine\nround seed 5\nthrow 45 50\n```\nbye';
    expect(extractMoveFile(r, 'h_t01_1')).toBe('match h_t01_1\nround seed 5\nthrow 45 50\n');
    expect(throwCount(extractMoveFile(r, 'x'))).toBe(1);
  });

  it('words the result the same way for every model', () => {
    expect(feedbackText({ invalid: 'move file line 2: bad' })).toBe('not a valid move file: move file line 2: bad');
    expect(feedbackText({ killed: true, first: 'r1-open', differing: 3 })).toBe('the frames differ: first differing frame r1-open, 3 frame(s) differ.');
    expect(feedbackText({ killed: false, frames: 12 })).toBe('no frame differs (12 frames compared).');
  });
});
