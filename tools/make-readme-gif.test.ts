import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error TS7016: the .mjs tool has no declaration file, and it is not type-checked (tools/*.mjs convention)
import { ffmpegArgs, ffmpegVersion, findFfmpeg } from './make-readme-gif.mjs';

// tools/make-readme-gif.mjs replaces make-readme-gif.ps1: same frame script, same two ffmpeg calls.
describe('make-readme-gif', () => {
  it('passes ffmpeg the arguments the .ps1 did', () => {
    const a = ffmpegArgs('L', 'P', 'O');
    expect(a.palette.join(' ')).toBe('-y -v error -f concat -i L -vf palettegen=stats_mode=full:max_colors=16 P');
    expect(a.gif.join(' ')).toBe('-y -v error -f concat -i L -i P -lavfi paletteuse=dither=none:diff_mode=rectangle -loop 0 O');
  });

  it('gives the GIF call no -r, -vsync or -fps_mode (ffmpeg 6+ refuses -vsync, and -r with -fps_mode vfr)', () => {
    const gif = ffmpegArgs('L', 'P', 'O').gif;
    for (const f of ['-r', '-vsync', '-fps_mode']) expect(gif).not.toContain(f);
  });

  it('finds ffmpeg on a PATH and says nothing is found on an empty one', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ffm-'));
    expect(findFfmpeg(dir, 'linux')).toBeUndefined();
    writeFileSync(join(dir, 'ffmpeg'), '');
    expect(findFfmpeg(dir, 'linux')).toBe(join(dir, 'ffmpeg'));
    expect(findFfmpeg(dir, 'win32')).toBeUndefined();
  });

  it('fails with a message when ffmpeg is missing', () => {
    const r = spawnSync(process.execPath, ['tools/make-readme-gif.mjs'], { encoding: 'utf8', env: { ...process.env, PATH: '/nonexistent' } });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('ffmpeg not found on PATH; pass --ffmpeg');
  });

  // shortcut: the stub ffmpeg is a shell script, so this test is skipped on Windows (the argument lists are checked above); upgrade to a .cmd stub if Windows frames need proof
  it.skipIf(process.platform === 'win32')('writes the frames of src/demo/gif-frames-ui.ts and calls ffmpeg twice (stub ffmpeg)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'gif-'));
    const stub = join(dir, 'ffmpeg-stub');
    writeFileSync(stub, `#!/bin/sh\nif [ "$1" = -version ]; then echo "ffmpeg version 9.9-stub Copyright"; exit 0; fi\necho "$@" >> ${join(dir, 'calls.txt')}\nfor last; do :; done\necho x > "$last"\n`);
    chmodSync(stub, 0o755);
    const work = join(dir, 'frames');
    const out = join(dir, 'out.gif');
    const r = spawnSync(
      process.execPath,
      ['tools/make-readme-gif.mjs', '--ui', '--match', 'tools/oracle/matches/b_sun.txt', '--ffmpeg', stub, '--out', out, '--work-dir', work],
      { encoding: 'utf8' },
    );
    expect(r.status, r.stderr).toBe(0);
    // the same frames as running the generator by hand
    const hand = join(dir, 'hand');
    const g = spawnSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'src/demo/gif-frames-ui.ts', 'tools/oracle/matches/b_sun.txt', hand], { encoding: 'utf8' });
    expect(g.status, g.stderr).toBe(0);
    const pngs = (d: string) => readdirSync(d).filter((f) => /^f\d+\.png$/.test(f)).sort();
    expect(pngs(work).length).toBeGreaterThan(10);
    expect(pngs(work)).toEqual(pngs(hand));
    for (const f of pngs(work)) expect(readFileSync(join(work, f)).equals(readFileSync(join(hand, f))), f).toBe(true);
    expect(readFileSync(join(work, 'frames.txt'), 'utf8')).toBe(readFileSync(join(hand, 'frames.txt'), 'utf8'));
    const calls = readFileSync(join(dir, 'calls.txt'), 'utf8').trim().split('\n');
    expect(calls).toHaveLength(2);
    expect(calls[0]).toContain('palettegen=stats_mode=full:max_colors=16');
    expect(calls[1]).toContain('paletteuse=dither=none:diff_mode=rectangle');
  });

  it.skipIf(process.platform === 'win32')('names the ffmpeg version when ffmpeg fails (stub ffmpeg)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'gif-'));
    const stub = join(dir, 'ffmpeg-stub');
    writeFileSync(stub, '#!/bin/sh\nif [ "$1" = -version ]; then echo "ffmpeg version 9.1 Copyright"; exit 0; fi\nexit 1\n');
    chmodSync(stub, 0o755);
    expect(ffmpegVersion(stub)).toBe('9.1');
    expect(ffmpegVersion(join(dir, 'missing'))).toBe('unknown version');
    const r = spawnSync(
      process.execPath,
      ['tools/make-readme-gif.mjs', '--ui', '--match', 'tools/oracle/matches/b_sun.txt', '--ffmpeg', stub, '--out', join(dir, 'o.gif'), '--work-dir', join(dir, 'frames')],
      { encoding: 'utf8' },
    );
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('palettegen failed (ffmpeg 9.1)');
  });
});
