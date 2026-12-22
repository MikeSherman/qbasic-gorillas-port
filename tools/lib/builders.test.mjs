/* global process, Buffer, URL */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { makeDosOracle } from '../dos/make-dos-oracle.mjs';
import { makeTextOracle } from '../dos/make-text-oracle.mjs';
import { makeMatchOracle } from '../oracle/make-match-oracle.mjs';
import { makeOracle } from '../oracle/make-oracle.mjs';
import { GOLDEN } from './check-golden.mjs';
import { expectedLines, syntheticLines } from './make-synthetic-source.mjs';

// The builders run on a synthetic source (the real GORILLA.BAS is not in the repo). The expected hashes are the files
// Windows PowerShell 5.1 and pwsh wrote from the same synthetic source, so they prove the bytes (CRLF body, untouched tail),
// on Windows with core.autocrlf too (the templates are -text). The real-source hashes are in check-golden.mjs, run locally.
const SYNTHETIC_GOLDEN = {
  'GORILLA_oracle.BAS': '53bdc4bde0f1e70b657aff279b0a78e4780b84eb00da24a4b987ff7c3f2bfcde',
  'GORILLA_match.BAS': '028e1cc76d373b722a7ded1e45ce67afb5578c4e4cd94cf023214087f97e60df',
  'GORILLA_DOS.BAS': '00f2cb617c3dd24403ce4710fa96e1dbeb1264e433f07b299ae8f4a0c46f5aa0',
  'GORILLA_TEXT.BAS': 'a0e128ffe6d12553873453dcf7188a3c1a923b79e55ab7eaab8893cf7a89becc',
  'GORILLA_TEXT2.BAS': '3da25cc81bf3fd60e72aada99f59bd246f0cc778e90a4038dc9e8ec0a95c6738',
};
const sha256 = (b) => createHash('sha256').update(b).digest('hex');

// A path with a space, as a user checkout may have.
const dir = mkdtempSync(path.join(tmpdir(), 'builders test '));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const source = (eol) => {
  const f = path.join(dir, `synthetic-${eol === '\r\n' ? 'crlf' : 'lf'}.BAS`);
  writeFileSync(f, syntheticLines().join(eol) + eol);
  return f;
};
const runners = {
  'GORILLA_oracle.BAS': (o) => makeOracle(o),
  'GORILLA_match.BAS': (o) => makeMatchOracle(o),
  'GORILLA_DOS.BAS': (o) => makeDosOracle(o),
  'GORILLA_TEXT.BAS': (o) => makeTextOracle({ ...o, scenario: 1 }),
  'GORILLA_TEXT2.BAS': (o) => makeTextOracle({ ...o, scenario: 2 }),
};

describe('the four builders on the synthetic source', () => {
  it.each(Object.entries(SYNTHETIC_GOLDEN))('%s has the bytes PowerShell wrote', (name, hash) => {
    for (const eol of ['\n', '\r\n']) {
      const out = path.join(dir, `out ${name} ${eol === '\n' ? 'lf' : 'crlf'}`);
      const r = runners[name]({ source: source(eol), outDir: out });
      expect(path.basename(r.file)).toBe(name);
      expect(sha256(readFileSync(r.file))).toBe(hash); // the file on disk
      expect(sha256(r.bytes)).toBe(hash);
    }
  });

  it('writes every line of the body with CRLF and keeps the tail as the template has it', () => {
    const { bytes } = makeMatchOracle({ source: source('\n'), outDir: path.join(dir, 'o') });
    const text = bytes.toString('latin1');
    const tail = readFileSync(fileURLToPath(new URL('../oracle/templates/match-tail.tpl', import.meta.url))).toString('latin1');
    expect(text.endsWith(`${tail}\r\n`)).toBe(true);
    const body = text.slice(0, text.length - tail.length - 2);
    expect(body.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });

  it('the real-source golden hashes are for the five files', () => {
    expect(Object.keys(GOLDEN).sort()).toEqual(Object.keys(SYNTHETIC_GOLDEN).sort());
  });

  it('the synthetic source holds one pattern per line number and no line of the original', () => {
    expect(expectedLines().size).toBe(46);
    expect(syntheticLines()).toHaveLength(2300);
  });
});

describe('bad input', () => {
  it('stops with the line it expected when a source line does not match', () => {
    const lines = syntheticLines();
    lines[1740] = 'RANDOMIZE 5';
    const f = path.join(dir, 'mismatch.BAS');
    writeFileSync(f, lines.join('\n'));
    for (const run of Object.values(runners)) {
      expect(() => run({ source: f, outDir: path.join(dir, 'bad') })).toThrow("line 1741 is 'RANDOMIZE 5', expected 'RANDOMIZE (TIMER)'");
    }
    expect(existsSync(path.join(dir, 'bad', 'GORILLA_match.BAS'))).toBe(false);
  });

  it('stops when the source is too short', () => {
    const f = path.join(dir, 'short.BAS');
    writeFileSync(f, "' one line\n");
    expect(() => makeOracle({ source: f, outDir: path.join(dir, 'bad') })).toThrow(/line 211 is missing/);
  });

  it('names the missing source', () => {
    const f = path.join(dir, 'does not exist.BAS');
    expect(() => makeDosOracle({ source: f, outDir: dir })).toThrow(`original GORILLA.BAS not found: ${f}`);
  });

  it('refuses a non-ASCII source', () => {
    const f = path.join(dir, 'latin1.BAS');
    writeFileSync(f, Buffer.concat([Buffer.from(syntheticLines().join('\n')), Buffer.from([0xe9, 10])]));
    expect(() => makeMatchOracle({ source: f, outDir: dir })).toThrow(/not ASCII/);
  });
});

describe('command line', () => {
  const run = (script, args, env = {}) =>
    spawnSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url)), ...args], { encoding: 'utf8', env: { ...process.env, ...env } });

  it('--source and --out-dir (paths with spaces) write the file and print one line', () => {
    const out = path.join(dir, 'cli out');
    const r = run('../dos/make-text-oracle.mjs', ['--source', source('\n'), '--out-dir', out, '--scenario', '2']);
    expect(r.status).toBe(0);
    expect(r.stdout).toBe('wrote GORILLA_TEXT2.BAS (2306 lines + tail)\n');
    expect(sha256(readFileSync(path.join(out, 'GORILLA_TEXT2.BAS')))).toBe(SYNTHETIC_GOLDEN['GORILLA_TEXT2.BAS']);
  });

  it('GORILLA_BAS names the source when --source is not given', () => {
    const out = path.join(dir, 'cli env');
    const r = run('../oracle/make-oracle.mjs', ['--out-dir', out], { GORILLA_BAS: source('\r\n') });
    expect(r.status).toBe(0);
    expect(r.stdout).toBe('wrote GORILLA_oracle.BAS (2343 lines)\n');
  });

  it('exits 1 with the message on a missing source', () => {
    const r = run('../oracle/make-match-oracle.mjs', ['--source', path.join(dir, 'missing.BAS'), '--out-dir', path.join(dir, 'x')]);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('original GORILLA.BAS not found');
  });
});
