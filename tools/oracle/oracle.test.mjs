/* global process, Buffer, URL */
// The Node oracle tools with a stub QB64: no emulator, no GORILLA.BAS. The stub "compiler" writes a marker exe; running that
// exe runs testdata/stub-oracle-exe.mjs, which writes the files the real exe writes. Must pass on macOS, Linux and Windows.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { syntheticLines } from '../lib/make-synthetic-source.mjs';
import { runProcess } from '../lib/proc.mjs';
import { attrToPng } from './attr-to-png.mjs';
import { capture } from './capture.mjs';
import { captureMatch } from './capture-match.mjs';
import { oracleDir } from './oracle-common.mjs';
import { runEdge, tzFor } from './run-edge.mjs';
import { describeEvents, runEndless } from './run-endless.mjs';
import { verify } from './verify.mjs';

const STUB = fileURLToPath(new URL('./testdata/stub-oracle-exe.mjs', import.meta.url));
// A folder name with a space, as a user checkout or a runner path may have.
const base = mkdtempSync(path.join(tmpdir(), 'oracle tools '));
afterAll(() => rmSync(base, { recursive: true, force: true }));

const source = path.join(base, 'synthetic.BAS');
writeFileSync(source, syntheticLines().join('\n') + '\n');
const qb64 = path.join(base, 'qb64-stub');
writeFileSync(qb64, '');

let root;
let calls;
let n = 0;
beforeEach(() => {
  root = path.join(base, `root${++n}`);
  mkdirSync(path.join(root, 'evidence', 'oracle'), { recursive: true });
  calls = [];
});

/** A `run` that stands in for QB64 and for the compiled exes; other commands are only recorded. */
const stubRun = async (cmd, args, opts = {}) => {
  calls.push({ cmd, args, opts });
  if (cmd === qb64) {
    writeFileSync(args[args.indexOf('-o') + 1], 'stub exe');
    return { code: 0, signal: null, timedOut: false, ms: 0 };
  }
  if (cmd === process.execPath) return { code: 0, signal: null, timedOut: false, ms: 0 };
  return runProcess(process.execPath, [STUB, ...args], { cwd: opts.cwd, timeoutMs: opts.timeoutMs, stdio: 'ignore' });
};
const compiles = () => calls.filter((c) => c.cmd === qb64).length;
const dirOf = () => oracleDir(root);
const leftovers = () => readdirSync(dirOf()).filter((f) => f.startsWith('_'));

const moveFile = (name, extra = '') => {
  const f = path.join(root, `${name} moves.txt`);
  writeFileSync(f, `# test\r\nmatch ${name}\r\n${extra}\r\n`);
  return f;
};

describe('capture (opening frame)', () => {
  const opts = () => ({ qb64, source, root, run: stubRun, sideBySide: false });

  it('builds, compiles once, runs in a scratch folder and writes attr, pal, json and png', async () => {
    const r = await capture({ seed: 2024, ...opts() });
    expect(r.png).toBe(path.join(dirOf(), 'oracle-2024.png'));
    for (const e of ['attr', 'pal', 'json', 'png']) expect(existsSync(path.join(dirOf(), `oracle-2024.${e}`))).toBe(true);
    expect(readFileSync(path.join(dirOf(), 'oracle-2024.png')).subarray(1, 4).toString()).toBe('PNG');
    expect(existsSync(path.join(dirOf(), 'GORILLA_oracle.BAS'))).toBe(true);
    expect(leftovers()).toEqual([]);
    expect(compiles()).toBe(1);
    const compile = calls.find((c) => c.cmd === qb64);
    expect(compile.args.slice(0, 2)).toEqual(['-x', '-c']);
    expect(compile.opts.cwd).toBe(path.dirname(qb64));
    await capture({ seed: 7, ...opts() });
    expect(compiles()).toBe(1);
    await capture({ seed: 7, rebuild: true, ...opts() });
    expect(compiles()).toBe(2);
  });

  it('--no-hud passes nohud and writes -nohud names, leaving the HUD capture alone', async () => {
    await capture({ seed: 2024, ...opts() });
    const hud = readFileSync(path.join(dirOf(), 'oracle-2024.json'), 'utf8');
    await capture({ seed: 2024, noHud: true, ...opts() });
    expect(readFileSync(path.join(dirOf(), 'oracle-2024.json'), 'utf8')).toBe(hud);
    expect(readFileSync(path.join(dirOf(), 'oracle-2024-nohud.json'), 'utf8')).toContain('"hud":false');
    expect(existsSync(path.join(dirOf(), 'oracle-2024-nohud.png'))).toBe(true);
  });

  it('a runtime error file is thrown with its text, and the scratch folder is gone', async () => {
    await expect(capture({ seed: 13, ...opts() })).rejects.toThrow(/oracle runtime error: error 5 line 99/);
    expect(leftovers()).toEqual([]);
  });

  it('an exe that writes no attr file is an error', async () => {
    await expect(capture({ seed: 14, ...opts() })).rejects.toThrow('oracle did not write the .attr file');
  });

  it('a run past the time limit is an error', async () => {
    const slow = async (cmd, args, o) => (cmd === qb64 ? stubRun(cmd, args, o) : { code: null, signal: 'SIGKILL', timedOut: true, ms: 1 });
    await expect(capture({ seed: 5, ...opts(), run: slow })).rejects.toThrow('oracle exe did not exit within 60s');
    expect(leftovers()).toEqual([]);
  });

  it('a failed compile and a missing QB64 are errors', async () => {
    const bad = async () => ({ code: 1, signal: null, timedOut: false, ms: 0 });
    await expect(capture({ seed: 5, ...opts(), run: bad })).rejects.toThrow('QB64 compile failed');
    await expect(capture({ seed: 5, ...opts(), qb64: path.join(base, 'nope') })).rejects.toThrow(/not found/);
  });

  it('asks for a whole-number seed', async () => {
    await expect(capture({ seed: NaN, ...opts() })).rejects.toThrow('pass --seed');
  });

  it('side by side: the oracle frame alone, or with the port frame when it exists', async () => {
    await capture({ seed: 2024, ...opts(), sideBySide: true });
    let sbs = calls.find((c) => c.args[0]?.endsWith('side-by-side.mjs'));
    expect(sbs.args[1]).toBe(path.join(root, 'evidence', 'compare', 'side-by-side-2024.png'));
    expect(sbs.args.slice(8)).toEqual([path.join(dirOf(), 'oracle-2024.attr')]);
    writeFileSync(path.join(root, 'evidence', 'scene-2024.attr'), '');
    calls.length = 0;
    await capture({ seed: 2024, ...opts(), sideBySide: true });
    sbs = calls.find((c) => c.args[0]?.endsWith('side-by-side.mjs'));
    expect(sbs.args.slice(8)).toHaveLength(2);
  });

  it('no side by side for a no-HUD capture', async () => {
    await capture({ seed: 2024, noHud: true, ...opts(), sideBySide: true });
    expect(calls.some((c) => c.args[0]?.endsWith('side-by-side.mjs'))).toBe(false);
  });
});

describe('capture-match', () => {
  const opts = () => ({ qb64, source, root, run: stubRun, warn: () => {} });

  it('moves the frames, events and palette in, replaces an older capture and makes the pngs', async () => {
    writeFileSync(path.join(dirOf(), 'oracle-a_x-old-frame.attr'), 'old');
    writeFileSync(path.join(dirOf(), 'oracle-a_xy-r1-open.attr'), 'another match');
    const r = await captureMatch({ moveFile: moveFile('a_x'), banEvery: 5, top: true, ...opts() });
    expect(r).toMatchObject({ name: 'a_x', frames: 5, end: 'complete', dumpMode: 'memimage' });
    expect(existsSync(path.join(dirOf(), 'oracle-a_x-old-frame.attr'))).toBe(false);
    expect(readFileSync(path.join(dirOf(), 'oracle-a_xy-r1-open.attr'), 'utf8')).toBe('another match');
    for (const f of ['oracle-a_x-r1-open.attr', 'oracle-a_x-r1-open.png', 'oracle-a_x-r1-t1-ban-005.attr', 'oracle-a_x-r1-t1-top-010.png', 'oracle-a_x-events.json', 'oracle-a_x.pal']) {
      expect(existsSync(path.join(dirOf(), f)), f).toBe(true);
    }
    expect(leftovers()).toEqual([]);
    const exeCall = calls.find((c) => c.args[0] === 'moves.txt');
    expect(exeCall.args).toEqual(['moves.txt', 'banevery=5', 'top']);
  });

  it('finds tools/oracle/matches/<name>.txt for --match', async () => {
    const r = await captureMatch({ match: 'a_crater', ...opts() });
    expect(r.name).toBe('a_crater');
    expect(calls.find((c) => c.args[0] === 'moves.txt').args).toEqual(['moves.txt', 'banevery=1']);
  });

  it('warns when the moves ran out', async () => {
    const warnings = [];
    const r = await captureMatch({ moveFile: moveFile('b_x', '# stub-early'), ...opts(), warn: (m) => warnings.push(m) });
    expect(r.end).toBe('moves-exhausted');
    expect(warnings[0]).toContain('match ended early: moves-exhausted');
  });

  it('a runtime error file, a missing move file and a move file with no match line are errors', async () => {
    await expect(captureMatch({ moveFile: moveFile('c_x', '# stub-crash'), ...opts() })).rejects.toThrow(/oracle runtime error: error 5 line 1234/);
    expect(leftovers()).toEqual([]);
    await expect(captureMatch({ moveFile: path.join(root, 'none.txt'), ...opts() })).rejects.toThrow('move file not found');
    const noName = path.join(root, 'noname.txt');
    writeFileSync(noName, '# nothing\n');
    await expect(captureMatch({ moveFile: noName, ...opts() })).rejects.toThrow('no "match <name>" line');
    await expect(captureMatch(opts())).rejects.toThrow('pass --match');
  });

  it('a run past 15 minutes is an error', async () => {
    const slow = async (cmd, args, o) => (cmd === qb64 ? stubRun(cmd, args, o) : { code: null, signal: 'SIGKILL', timedOut: true, ms: 1 });
    await expect(captureMatch({ moveFile: moveFile('d_x'), ...opts(), run: slow })).rejects.toThrow('match oracle did not exit within 15 min');
  });
});

describe('verify', () => {
  const fake = (sameSeeds) => async ({ seed, root: r }) => {
    const d = oracleDir(r);
    mkdirSync(d, { recursive: true });
    const fill = sameSeeds ? 3 : seed % 16;
    writeFileSync(path.join(d, `oracle-${seed}.attr`), Buffer.alloc(640 * 350, fill));
    writeFileSync(path.join(d, `oracle-${seed}.pal`), Buffer.alloc(48, 9));
    writeFileSync(path.join(d, `oracle-${seed}.json`), `{"seed":${seed}}`);
    writeFileSync(path.join(d, `oracle-${seed}.png`), attrToPng(Buffer.alloc(640 * 350, fill), Buffer.alloc(48, 9)));
  };

  it('passes when the repeat is identical and seed 7 differs, and prints the size and histogram', async () => {
    const r = await verify({ root, captureFn: fake(false) });
    expect(r.ok).toBe(true);
    expect(r.lines).toContain('identical: true');
    expect(r.lines).toContain('differs from 2024: true');
    expect(r.lines).toContain('size: 640x350');
    expect(r.lines.some((l) => l === 'attr histogram: 8=224000')).toBe(true);
  });

  it('fails when seed 7 looks like 2024', async () => {
    const r = await verify({ root, captureFn: fake(true) });
    expect(r.ok).toBe(false);
    expect(r.lines.at(-1)).toContain('verify FAILED');
  });

  it('runs end to end with the stub QB64', async () => {
    const r = await verify({ root, qb64, source, run: stubRun });
    expect(r.ok).toBe(true);
  });
});

describe('run-edge', () => {
  it('tzFor: the offset is the shortest way round, with the POSIX sign', () => {
    expect(tzFor(12 * 3600, 0)).toBe('XXX-12:0:0');
    expect(tzFor(0, 5 * 3600)).toBe('XXX+5:0:0');
    expect(tzFor(23 * 3600 + 59 * 60 + 59, 3600)).toBe('XXX+1:0:1'); // 23:59:59 local at 01:00:00 UTC is 1 h 0 min 1 s behind
    expect(tzFor(100, 100)).toBe('XXX-0:0:0');
    expect(tzFor(3 * 3600 + 30 * 60 + 5, 0)).toBe('XXX-3:30:5');
  });

  it('writes the meta file, passes TZ and the arguments, and reports a kill', async () => {
    const dir = path.join(base, 'edge dir');
    mkdirSync(dir, { recursive: true });
    const logs = [];
    const run = async (cmd, args, o) => {
      calls.push({ cmd, args, opts: o });
      return { code: null, signal: 'SIGKILL', timedOut: true, ms: 1 };
    };
    const r = await runEdge({ name: 'midnight', targetSecOfDay: 86390, secs: 40, dir, run, now: () => new Date('2026-01-01T10:00:00.250Z'), log: (m) => logs.push(m) });
    expect(r.tz).toBe(tzFor(86390, 36000.25));
    expect(readFileSync(path.join(dir, 'midnight.meta.txt'), 'utf8')).toBe(`midnight TZ=${r.tz} launchUtc=10:00:00.250 targetSod=86390\n`);
    expect(calls[0].args).toEqual(['midnight.txt', '40']);
    expect(calls[0].opts).toMatchObject({ cwd: dir, timeoutMs: 70000 });
    expect(calls[0].opts.env.TZ).toBe(r.tz);
    expect(logs).toEqual(['KILLED midnight']);
  });

  it('refuses a missing or odd name and a missing time', async () => {
    await expect(runEdge({ targetSecOfDay: 1 })).rejects.toThrow('--name');
    await expect(runEdge({ name: '../x', targetSecOfDay: 1 })).rejects.toThrow('--name');
    await expect(runEdge({ name: 'x', targetSecOfDay: NaN })).rejects.toThrow('--target-sec-of-day');
  });
});

describe('run-endless', () => {
  const prepare = () => writeFileSync(path.join(dirOf(), process.platform === 'win32' ? 'gorilla_match.exe' : 'gorilla_match'), 'stub exe');

  it('reports state, top dumps, error and the events of a run that exited', async () => {
    prepare();
    const line = await runEndless({ moveFile: moveFile('e_x'), every: 100, root, run: stubRun });
    expect(line).toMatch(/^state=exited secs=\d+\.\d topDumps=2 \(every 100, steps ~ 200\) error='' end=complete flightend=x 12\.5 y -3e-2$/);
    expect(calls[0].args).toEqual(['moves.txt', 'banevery=100', 'nocheck', 'top']);
    expect(leftovers()).toEqual([]);
  });

  it('--no-top drops the top argument; a run past the limit is "killed at limit"; a crash shows its error', async () => {
    prepare();
    const line = await runEndless({ moveFile: moveFile('f_x', '# stub-crash'), noTop: true, root, run: stubRun });
    expect(calls[0].args).toEqual(['moves.txt', 'banevery=30000', 'nocheck']);
    expect(line).toContain("error='error 5 line 1234'");
    expect(line).toContain('no events file');
    const slow = async () => ({ code: null, signal: 'SIGKILL', timedOut: true, ms: 1 });
    expect(await runEndless({ moveFile: moveFile('g_x'), root, run: slow })).toContain('state=killed at limit');
  });

  it('needs the match exe and a move file', async () => {
    await expect(runEndless({ moveFile: moveFile('h_x'), root })).rejects.toThrow('build the match oracle first');
    prepare();
    await expect(runEndless({ moveFile: path.join(root, 'none.txt'), root })).rejects.toThrow('move file not found');
  });

  it('describeEvents reads end and the first flight end', () => {
    expect(describeEvents('{"end":"complete"}')).toBe('end=complete flightend=none');
    expect(describeEvents('x')).toBe('end=none flightend=none');
  });
});

describe('attrToPng and the command lines', () => {
  it('a 640x350 PNG with the palette colours, and an error for a wrong size', () => {
    const png = attrToPng(Buffer.alloc(640 * 350, 1), Buffer.from(Array.from({ length: 48 }, (_, i) => i)));
    expect(png.readUInt32BE(16)).toBe(640);
    expect(png.readUInt32BE(20)).toBe(350);
    expect(() => attrToPng(Buffer.alloc(3), Buffer.alloc(48), 'f.attr')).toThrow('f.attr: size 3');
  });

  it('each script exits 1 with a message when its arguments are wrong', () => {
    const run = (script, args) => spawnSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url)), ...args], { encoding: 'utf8' });
    expect(run('./capture.mjs', [])).toMatchObject({ status: 1, stderr: expect.stringContaining('pass --seed') });
    expect(run('./capture-match.mjs', ['--ban-every', '0'])).toMatchObject({ status: 1, stderr: expect.stringContaining('--ban-every') });
    expect(run('./run-edge.mjs', [])).toMatchObject({ status: 1, stderr: expect.stringContaining('--name') });
    expect(run('./run-endless.mjs', ['--move-file', 'nope.txt'])).toMatchObject({ status: 1 });
    expect(run('./attr-to-png.mjs', [])).toMatchObject({ status: 2 });
  });
});
