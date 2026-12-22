/* global process, Buffer */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { BasPatch } from './bas-patch.mjs';
import { findDosBoxX, findGorillaBas, findQb64, findQBasic } from './locate.mjs';
import { freeMB, parseMemInfo, parseVmStat } from './memory.mjs';
import { evidenceDir, exeName, repoRoot } from './paths.mjs';
import { killTree, runProcess, waitForFile } from './proc.mjs';
import { withScratch } from './scratch.mjs';
import { moveFileName, readLines, toCrlf, writeAscii } from './textio.mjs';

// A folder name with a space, as a user checkout or a runner path may have.
const base = mkdtempSync(path.join(tmpdir(), 'tools lib '));
afterAll(() => rmSync(base, { recursive: true, force: true }));

describe('paths', () => {
  it('finds the repo root and the evidence folder', () => {
    expect(existsSync(path.join(repoRoot(), 'package.json'))).toBe(true);
    expect(evidenceDir('/r')).toBe(path.join('/r', 'evidence'));
  });
  it('adds .exe on Windows only', () => {
    expect(exeName('qb64', 'win32')).toBe('qb64.exe');
    expect(exeName('qb64', 'darwin')).toBe('qb64');
    expect(exeName('dosbox-x', 'linux')).toBe('dosbox-x');
  });
});

describe('textio', () => {
  const read = (bytes) => {
    const f = path.join(base, 'r.txt');
    writeFileSync(f, bytes);
    return readLines(f);
  };
  it('splits CRLF, LF and CR, mixed, with or without a final break', () => {
    expect(read('a\r\nb\nc\rd')).toEqual(['a', 'b', 'c', 'd']);
    expect(read('a\nb\n')).toEqual(['a', 'b']);
    expect(read('a\r\n\r\n')).toEqual(['a', '']);
    expect(read('')).toEqual([]);
  });
  it('refuses a non-ASCII byte', () => {
    expect(() => read(Buffer.from([0x41, 0xe9]))).toThrow(/not ASCII/);
  });
  it('converts to CRLF without doubling', () => {
    expect(toCrlf('a\nb\r\nc')).toBe('a\r\nb\r\nc');
  });
  it('writes the bytes it is given, no BOM', () => {
    const f = path.join(base, 'w.bin');
    writeAscii(f, 'a\r\nb\n');
    expect([...readFileSync(f)]).toEqual([0x61, 13, 10, 0x62, 10]);
  });
  it('reads the match name of a move file', () => {
    expect(moveFileName('# c\r\nmatch a_crater\r\nthrow 1 2')).toBe('a_crater');
    expect(moveFileName('match b_x\nthrow 1 2')).toBe('b_x');
    expect(moveFileName('throw 1 2')).toBeUndefined();
  });
});

describe('BasPatch', () => {
  it('matches case-insensitively on the trimmed line, with * only', () => {
    const p = new BasPatch(['  Do Sun SUNHAPPY  ', 'x.y']);
    p.expect(1, 'do sun sunhappy');
    p.expect(1, 'DO SUN*');
    p.expect(2, 'x.y');
    expect(() => p.expect(2, 'xzy')).toThrow("line 2 is 'x.y', expected 'xzy'");
    expect(() => p.expect(1, 'a?b')).toThrow(/only the \* wildcard/);
    expect(() => p.expect(9, 'a')).toThrow('line 9 is missing');
  });
  it('replaces and appends with CRLF, and does not touch a line that fails the check', () => {
    const p = new BasPatch(['A', 'B', 'C']);
    p.replace(1, 'A', ['a1', 'a2']);
    p.after(2, 'B', ['b1']);
    expect(() => p.replace(3, 'nope', ['x'])).toThrow();
    expect(p.lines).toEqual(['a1\r\na2', 'B\r\nb1', 'C']);
    p.insert(1, ['i']);
    expect(p.lines[1]).toBe('i');
  });
  it('turns PLAY lines into comments', () => {
    const p = new BasPatch(['  play "c"', 'PLAYER = 1', 'PLAY X$']);
    p.removePlay();
    expect(p.lines).toEqual(["  ' (PLAY removed)", 'PLAYER = 1', "  ' (PLAY removed)"]);
  });
  it('renders body CRLF, tail bytes untouched, one CRLF last', () => {
    const p = new BasPatch(['a', 'b']);
    expect(p.render().toString('latin1')).toBe('a\r\nb\r\n');
    expect(p.render('\nT1\nT2\r\nT3').toString('latin1')).toBe('a\r\nb\r\n\nT1\nT2\r\nT3\r\n');
  });
});

describe('locate', () => {
  const root = path.join(base, 'root with space');
  mkdirSync(path.join(root, 'evidence', 'oracle'), { recursive: true });
  const bas = path.join(root, 'evidence', 'oracle', 'GORILLA.BAS');
  writeFileSync(bas, 'x');
  it('finds GORILLA.BAS: flag, then env, then evidence', () => {
    expect(findGorillaBas({ root, env: {} })).toBe(bas);
    expect(findGorillaBas({ root: '/nowhere', env: { GORILLA_BAS: bas } })).toBe(bas);
    expect(findGorillaBas({ flag: bas, root: '/nowhere', env: {} })).toBe(bas);
  });
  it('says what it looked for when the source is missing', () => {
    expect(() => findGorillaBas({ root: path.join(base, 'none'), env: {} })).toThrow(/original GORILLA\.BAS not found: .*GORILLA\.BAS \(pass --source or set GORILLA_BAS/);
    expect(() => findGorillaBas({ flag: base, root, env: {} })).toThrow(/not found/); // a folder is not a file
  });
  it('finds QB64, QBASIC.EXE and DOSBox-X, with the .exe name on Windows', () => {
    const q = path.join(root, 'qb64');
    mkdirSync(q);
    writeFileSync(path.join(q, 'qb64.exe'), '');
    expect(findQb64({ root, env: {}, platform: 'win32' })).toBe(path.join(q, 'qb64.exe'));
    expect(() => findQb64({ root, env: {}, platform: 'linux' })).toThrow(/^qb64 not found: .*\(set QB64_EXE\)/);
    expect(() => findQBasic({ root, env: {} })).toThrow(/QBASIC\.EXE not found/);
    const bin = path.join(root, 'bin');
    mkdirSync(bin);
    writeFileSync(path.join(bin, 'dosbox-x'), '');
    expect(findDosBoxX({ env: { PATH: bin }, platform: 'linux' })).toBe(path.join(bin, 'dosbox-x'));
    expect(() => findDosBoxX({ env: { PATH: '' }, platform: 'linux' })).toThrow(/DOSBox-X not configured/);
  });
});

describe('withScratch', () => {
  it('removes the folder after the work, and after a throw', async () => {
    let seen;
    await withScratch(path.join(base, 'scratch parent'), 'run', async (d) => {
      seen = d;
      writeFileSync(path.join(d, 'f'), '1');
    });
    expect(existsSync(seen)).toBe(false);
    await expect(
      withScratch(path.join(base, 'scratch parent'), 'run', async (d) => {
        seen = d;
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(existsSync(seen)).toBe(false);
  });
});

describe('runProcess', () => {
  it('returns the exit code', async () => {
    const r = await runProcess(process.execPath, ['-e', 'process.exit(3)'], { stdio: 'ignore' });
    expect(r).toMatchObject({ code: 3, timedOut: false });
  });
  it('kills a child that outlives the time limit', async () => {
    const r = await runProcess(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { timeoutMs: 500, stdio: 'ignore' });
    expect(r.timedOut).toBe(true);
    expect(r.ms).toBeLessThan(20000);
  });
  it('rejects when the program does not exist', async () => {
    await expect(runProcess(path.join(base, 'no-such-program'), [], { stdio: 'ignore' })).rejects.toThrow();
  });
  it('killTree ignores a missing pid', () => {
    expect(() => killTree(undefined)).not.toThrow();
    expect(() => killTree(2 ** 22 + 12345, 'linux')).not.toThrow();
  });
});

describe('waitForFile', () => {
  it('returns true once the file appears, false after the limit', async () => {
    const f = path.join(base, 'done.txt');
    let t = 0;
    const sleepFn = async () => {
      t += 100;
      if (t === 300) writeFileSync(f, 'ok');
    };
    expect(await waitForFile(f, { timeoutMs: 10_000, pollMs: 100, sleepFn, now: () => t })).toBe(true);
    t = 0;
    expect(await waitForFile(path.join(base, 'never'), { timeoutMs: 500, sleepFn, now: () => t })).toBe(false);
  });
});

describe('free memory', () => {
  const vmStat = `Mach Virtual Memory Statistics: (page size of 16384 bytes)
Pages free:                               62484.
Pages active:                            200000.
Pages inactive:                          916821.
Pages speculative:                         1156.
Pages purgeable:                          30418.
`;
  it('reads vm_stat as free + inactive + speculative pages', () => {
    expect(parseVmStat(vmStat)).toBeCloseTo(((62484 + 916821 + 1156) * 16384) / 1048576, 5);
    expect(parseVmStat('garbage')).toBeUndefined();
  });
  it('reads MemAvailable from /proc/meminfo', () => {
    expect(parseMemInfo('MemTotal: 1 kB\nMemAvailable:   2048000 kB\n')).toBe(2000);
    expect(parseMemInfo('nothing')).toBeUndefined();
  });
  it('picks the source by platform and falls back to os.freemem', () => {
    const freemem = () => 512 * 1048576;
    expect(freeMB({ platform: 'darwin', exec: () => vmStat, freemem })).toBeGreaterThan(15000);
    expect(freeMB({ platform: 'linux', readFile: () => 'MemAvailable: 1024 kB', freemem })).toBe(1);
    expect(freeMB({ platform: 'win32', freemem })).toBe(512);
    expect(freeMB({ platform: 'darwin', exec: () => 'junk', freemem })).toBe(512);
    expect(
      freeMB({
        platform: 'darwin',
        exec: () => {
          throw new Error('no vm_stat');
        },
        freemem,
      }),
    ).toBe(512);
  });
  it('reads the real host', () => {
    expect(freeMB()).toBeGreaterThan(0);
  });
});
