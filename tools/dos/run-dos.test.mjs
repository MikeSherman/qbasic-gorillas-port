/* global process */
// Tests for run-dos, run-qb64, run-dos-oracle and run-probes with stub emulators: Node scripts that write the files the real exe writes.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runProcess } from '../lib/proc.mjs';
import { runDosOracle } from './run-dos-oracle.mjs';
import { buildConf, runDos } from './run-dos.mjs';
import { runProbes } from './run-probes.mjs';
import { runQb64 } from './run-qb64.mjs';

// A folder name with a space, as a user checkout or a runner path may have.
const base = mkdtempSync(path.join(tmpdir(), 'run dos '));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const root = path.join(base, 'root');
const dosboxStub = path.join(base, 'stub-dosbox.cjs');
const qb64Stub = path.join(base, 'stub-qb64.cjs');
const fakeDosbox = path.join(base, 'dosbox-x');
const fakeQBasic = path.join(base, 'QBASIC.EXE');
const fakeQb64 = path.join(base, 'qb64');

beforeAll(() => {
  mkdirSync(path.join(root, 'docs', 'dos'), { recursive: true });
  writeFileSync(path.join(root, 'docs', 'dos', 'dosbox-x.pinned.conf'), '# pinned\r\n[cpu]\r\nfpu=true\r\ncore=normal\r\n');
  for (const f of [fakeDosbox, fakeQBasic, fakeQb64]) writeFileSync(f, 'stub');
  // DOSBox-X stand-in: reads -conf, finds the mounted folder, writes what QBasic and the probe would write.
  writeFileSync(
    dosboxStub,
    `const fs = require('fs'), path = require('path');
const conf = fs.readFileSync(process.argv[process.argv.indexOf('-conf') + 1], 'latin1');
const work = /mount c "(.*)"/.exec(conf)[1];
const mode = process.env.STUB_MODE;
if (mode === 'hang') { setInterval(() => {}, 1000); }
else {
  fs.writeFileSync(path.join(work, 'VER.TXT'), 'DOS 6.22');
  fs.writeFileSync(path.join(work, 'HELLO.TXT'), fs.readFileSync(path.join(work, 'PROBE.BAS')));
  fs.writeFileSync(path.join(work, 'F0001.P0'), 'plane');
  if (mode === 'error') fs.writeFileSync(path.join(work, 'ERROR.TXT'), 'error 5');
  fs.writeFileSync(path.join(work, 'DONE.TXT'), 'ok');
}
`,
  );
  // QB64 stand-in: "compiles" by writing a node program at the -o path; the program writes the probe's files next to itself.
  writeFileSync(
    qb64Stub,
    `const fs = require('fs');
const a = process.argv.slice(2);
const bas = fs.readFileSync(a[a.indexOf('-c') + 1], 'latin1');
if (bas.includes('NOCOMPILE')) process.exit(1);
let body = "const fs = require('fs'), p = require('path');\\n";
if (bas.includes('HANG')) body += 'setInterval(() => {}, 1000);\\n';
else {
  body += "fs.writeFileSync(p.join(__dirname, 'FLOATS.TXT'), " + JSON.stringify(bas) + ");\\n";
  body += "fs.writeFileSync(p.join(__dirname, 'DATA.BIN'), 'bin');\\n";
  if (bas.includes('ERR')) body += "fs.writeFileSync(p.join(__dirname, 'ERROR.TXT'), 'err 7');\\n";
  if (!bas.includes('NODONE')) body += "fs.writeFileSync(p.join(__dirname, 'DONE.TXT'), 'ok');\\n";
}
fs.writeFileSync(a[a.indexOf('-o') + 1], body);
`,
  );
});

const dosOptions = (mode, extra = {}) => ({
  root,
  dosbox: fakeDosbox,
  qbasic: fakeQBasic,
  work: path.join(base, 'work'),
  graceSec: 0.3,
  pollMs: 20,
  spawnFn: (cmd, args, o) => spawn(process.execPath, [dosboxStub, ...args], { ...o, env: { ...process.env, STUB_MODE: mode } }),
  ...extra,
});

describe('buildConf', () => {
  it('appends cpu and autoexec sections after the pinned lines', () => {
    const text = buildConf({ pinned: ['# p'], work: '/w', pre: 'TIME 23:59:59', machine: 'ega', fpu: 'false' });
    expect(text.split('\n')).toEqual([
      '# p', '', '[dosbox]', 'machine=ega', '', '[cpu]', 'fpu=false', 'cycles=fixed 30000', '', '[autoexec]', '@echo off',
      'mount c "/w"', 'c:', 'ver > VER.TXT', 'TIME 23:59:59', 'qbasic /run probe.bas', 'exit', '',
    ]);
  });
});

describe('runDos', () => {
  it('runs the stub, writes CRLF inputs and copies results as <name>.qbasic.txt', async () => {
    const bas = path.join(base, 'in.bas');
    writeFileSync(bas, "PRINT 1\nPRINT 2\n");
    const moves = path.join(base, 'moves.txt');
    writeFileSync(moves, 'match x\nmove 1\n');
    const out = path.join(base, 'out1');
    const r = await runDos({ ...dosOptions('ok'), bas, moves, out });
    expect(r.ok).toBe(true);
    expect(readFileSync(path.join(r.work, 'PROBE.BAS'), 'latin1')).toBe('PRINT 1\r\nPRINT 2\r\n');
    expect(readFileSync(path.join(r.work, 'MOVES.TXT'), 'latin1')).toBe('match x\r\nmove 1\r\n');
    expect(readFileSync(path.join(r.work, 'run.conf'), 'latin1')).toContain(`mount c "${r.work}"`);
    expect(readdirSync(out).sort()).toEqual(['HELLO.qbasic.txt', 'MOVES.qbasic.txt']);
  });
  it('--copy-all copies every result except QBASIC.EXE, PROBE.BAS and run.conf, and clears the old run', async () => {
    const bas = path.join(base, 'in.bas');
    const work = path.join(base, 'work2');
    mkdirSync(work, { recursive: true });
    writeFileSync(path.join(work, 'OLD.TXT'), 'old');
    const out = path.join(base, 'out2');
    const r = await runDos({ ...dosOptions('ok', { work }), bas, out, copyAll: true });
    expect(r.ok).toBe(true);
    expect(existsSync(path.join(work, 'OLD.TXT'))).toBe(false);
    expect(readdirSync(out).sort()).toEqual(['DONE.TXT', 'F0001.P0', 'HELLO.TXT', 'VER.TXT']);
  });
  it('reports a probe ERROR.TXT as a failure and copies nothing', async () => {
    const out = path.join(base, 'out3');
    const r = await runDos({ ...dosOptions('error'), bas: path.join(base, 'in.bas'), out });
    expect(r).toMatchObject({ ok: false, error: 'error 5' });
    expect(existsSync(out)).toBe(false);
  });
  it('kills the emulator on timeout and reports a missing marker', async () => {
    const r = await runDos({ ...dosOptions('hang'), bas: path.join(base, 'in.bas'), timeout: 0.2 });
    expect(r).toMatchObject({ ok: false, timedOut: true });
  });
  it('stops with a clear message when DOSBox-X or QBASIC.EXE is missing', async () => {
    await expect(runDos({ ...dosOptions('ok'), bas: 'x', dosbox: path.join(base, 'nope') })).rejects.toThrow(/DOSBox-X not found/);
    await expect(runDos({ ...dosOptions('ok'), bas: 'x', qbasic: path.join(base, 'nope') })).rejects.toThrow(/QBASIC.EXE not found/);
  });
});

// Runs the QB64 stub for the compile step and node for the "compiled" program.
const qb64Runner = (cmd, args, o) =>
  cmd === fakeQb64 ? runProcess(process.execPath, [qb64Stub, ...args], o) : runProcess(process.execPath, [cmd, ...args], o);

describe('runQb64', () => {
  const bas = (name, text) => {
    const f = path.join(base, `${name}.bas`);
    writeFileSync(f, text);
    return f;
  };
  it('compiles, runs, and copies results as <NAME>.qb64.txt plus the .BIN files', async () => {
    const out = path.join(base, 'q out');
    await runQb64({ bas: bas('floats', "a\nb\n"), out, qb64: fakeQb64, runner: qb64Runner, root });
    expect(readdirSync(out).sort()).toEqual(['DATA.BIN', 'FLOATS.qb64.txt']);
    expect(readFileSync(path.join(out, 'FLOATS.qb64.txt'), 'latin1')).toBe('a\r\nb\r\n');
  });
  it('fails on a compile error, a hang, a runtime error and a missing marker', async () => {
    const o = (name) => ({ out: path.join(base, 'q fail'), qb64: fakeQb64, runner: qb64Runner, root, bas: bas(name, name.toUpperCase()) });
    await expect(runQb64(o('nocompile'))).rejects.toThrow(/compile failed/);
    await expect(runQb64({ ...o('hang'), timeout: 0.3 })).rejects.toThrow(/hung/);
    await expect(runQb64(o('err'))).rejects.toThrow(/runtime error: err 7/);
    await expect(runQb64(o('nodone'))).rejects.toThrow(/without DONE.TXT/);
    expect(readdirSync(path.join(base, 'q fail'))).toEqual([]); // scratch folder removed each time
  });
});

describe('runDosOracle', () => {
  const setup = () => {
    const r = path.join(base, `oracle-root-${Math.random().toString(36).slice(2)}`);
    mkdirSync(path.join(r, 'tools', 'oracle', 'matches'), { recursive: true });
    mkdirSync(path.join(r, 'tools', 'dos', 'matches'), { recursive: true });
    writeFileSync(path.join(r, 'tools', 'oracle', 'matches', 'a.txt'), 'match a\nmove 1\n');
    writeFileSync(path.join(r, 'tools', 'dos', 'matches', 'b.txt'), 'match b\r\nmove 2\r\n');
    const calls = [];
    const deps = {
      root: r,
      tmp: path.join(base, 'tmp'),
      makeOracle: (o) => { calls.push(['make', o.outDir]); return { file: path.join(o.outDir, 'GORILLA_DOS.BAS') }; },
      dos: async (o) => { calls.push(['dos', readFileSync(o.moves, 'latin1'), o.bas, o.out, o.work, o.copyAll, o.timeout]); return { ok: true }; },
      convert: async (run, frames) => { calls.push(['convert', run, frames]); },
    };
    return { r, calls, deps };
  };
  it('builds the oracle once, then runs and converts each match; appends banevery and pointcheck', async () => {
    const { r, calls, deps } = setup();
    const ev = path.join(r, 'evidence');
    await runDosOracle({ ...deps, match: ['a', 'b'], banEvery: 4, pointCheck: true, timeout: 99 });
    const oracle = path.join(ev, 'dos', 'oracle');
    expect(calls).toEqual([
      ['make', oracle],
      ['dos', 'match a\r\nmove 1\r\nbanevery 4\r\npointcheck\r\n', path.join(oracle, 'GORILLA_DOS.BAS'), path.join(ev, 'dos', 'run-a'), path.join(ev, 'dos', 'work'), true, 99],
      ['convert', path.join(ev, 'dos', 'run-a'), path.join(ev, 'dos', 'frames')],
      ['dos', 'match b\r\nmove 2\r\nbanevery 4\r\npointcheck\r\n', path.join(oracle, 'GORILLA_DOS.BAS'), path.join(ev, 'dos', 'run-b'), path.join(ev, 'dos', 'work'), true, 99],
      ['convert', path.join(ev, 'dos', 'run-b'), path.join(ev, 'dos', 'frames')],
    ]);
  });
  it('--move-file runs the name on its match line; --base moves the evidence folder', async () => {
    const { r, calls, deps } = setup();
    const mf = path.join(base, 'campaign game.txt');
    writeFileSync(mf, '# c\nmatch zed 5\nmove 3\n');
    const baseDir = path.join(base, 'alt evidence');
    await runDosOracle({ ...deps, moveFile: mf, base: baseDir });
    expect(calls[1][3]).toBe(path.join(baseDir, 'dos', 'run-zed'));
    expect(calls[1][1]).toBe('# c\r\nmatch zed 5\r\nmove 3\r\nbanevery 1\r\n');
    expect(existsSync(path.join(r, 'evidence'))).toBe(false);
  });
  it('fails clearly: no match, unknown match, move file without a name, emulator failure', async () => {
    const { deps } = setup();
    await expect(runDosOracle(deps)).rejects.toThrow(/pass --match/);
    await expect(runDosOracle({ ...deps, match: ['nope'] })).rejects.toThrow(/no move file for nope/);
    const mf = path.join(base, 'noname.txt');
    writeFileSync(mf, 'move 1\n');
    await expect(runDosOracle({ ...deps, moveFile: mf })).rejects.toThrow(/no match <name> line/);
    await expect(runDosOracle({ ...deps, moveFile: path.join(base, 'missing.txt') })).rejects.toThrow(/move file not found/);
    await expect(runDosOracle({ ...deps, match: ['a'], dos: async () => ({ ok: false }) })).rejects.toThrow(/DOS run of a failed/);
  });
});

describe('runProbes', () => {
  it('runs each probe on QBasic then QB64, then the port twin and the comparison', async () => {
    const calls = [];
    await runProbes({
      out: '/o', probes: ['floats', 'rnd'], root: '/r',
      dos: async (o) => { calls.push(['dos', path.basename(o.bas), o.out, o.timeout]); return { ok: true }; },
      qb64: async (o) => { calls.push(['qb64', path.basename(o.bas), o.out, o.timeout]); },
      node: async (script, args) => { calls.push(['node', path.basename(script), args]); },
    });
    expect(calls).toEqual([
      ['dos', 'floats.bas', '/o', 120], ['qb64', 'floats.bas', '/o', 120],
      ['dos', 'rnd.bas', '/o', 120], ['qb64', 'rnd.bas', '/o', 120],
      ['node', 'port-probes.ts', ['/o']], ['node', 'compare-probes.mjs', ['/o']],
    ]);
  });
  it('stops when a DOS run fails', async () => {
    await expect(runProbes({ out: '/o', probes: ['floats'], dos: async () => ({ ok: false }), qb64: async () => {}, node: async () => {} })).rejects.toThrow(/DOSBox-X run of floats failed/);
  });
});
