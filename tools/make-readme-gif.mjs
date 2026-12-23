// Builds docs/images/gameplay.gif from a scripted match. Needs an external ffmpeg (on PATH or --ffmpeg);
// ffmpeg is not a dependency of the repo. Run from the repo root:
//   node tools/make-readme-gif.mjs [--match tools/oracle/matches/b_sun.txt] [--out docs/images/gameplay.gif] [--ffmpeg <path>] [--ui]
// --ui plays the match through the page's own Flow (names, prompts typed key by key; src/demo/gif-frames-ui.ts) instead of LiveMatch.
// Steps: src/demo/gif-frames(-ui).ts writes PNG frames plus a concat list with the original's frame timing,
// then ffmpeg builds an exact palette (palettegen, full stats, no smoothing) and applies it (paletteuse, no dither).
// The GIF call has no -r or -vsync/-fps_mode: the gif muxer already keeps the concat timestamps (variable frame rate),
// and ffmpeg 6 and later refuse -r with -fps_mode vfr. Checked frame by frame on ffmpeg 4.4, 5.1, 6.1 and 9.1 (issue #288):
// the README match gives the tracked docs/images/gameplay.gif's frames and delays on all four. Shortcut: the old `-r 100`
// rounded the last delay by accumulated error (4 or 8 cs depending on the match), the new call keeps the listed 40 ms.
// Replaces tools/make-readme-gif.ps1 (same frame scripts, same ffmpeg arguments). Tested by tools/make-readme-gif.test.ts.
/* global process, console */
import { spawnSync } from 'node:child_process';
import { existsSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

/** The two ffmpeg argument lists: palette, then the GIF. */
export function ffmpegArgs(list, pal, out) {
  return {
    palette: ['-y', '-v', 'error', '-f', 'concat', '-i', list, '-vf', 'palettegen=stats_mode=full:max_colors=16', pal],
    gif: ['-y', '-v', 'error', '-f', 'concat', '-i', list, '-i', pal, '-lavfi', 'paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', out],
  };
}

/** The first line of `ffmpeg -version` ("ffmpeg version 9.1 Copyright ..."), reduced to the version, or 'unknown version'. */
export function ffmpegVersion(ffmpeg) {
  const r = spawnSync(ffmpeg, ['-version'], { encoding: 'utf8' });
  return /^ffmpeg version (\S+)/m.exec(r.stdout ?? '')?.[1] ?? 'unknown version';
}

/** ffmpeg on PATH, or undefined. */
export function findFfmpeg(pathVar = process.env.PATH ?? '', platform = process.platform) {
  const names = platform === 'win32' ? ['ffmpeg.exe', 'ffmpeg.cmd', 'ffmpeg.bat'] : ['ffmpeg'];
  for (const dir of pathVar.split(delimiter).filter(Boolean)) for (const n of names) if (existsSync(join(dir, n))) return join(dir, n);
  return undefined;
}

function fail(message) {
  console.error(`make-readme-gif: ${message}`);
  return 1;
}

function main(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      match: { type: 'string', default: 'tools/oracle/matches/b_sun.txt' },
      out: { type: 'string', default: 'docs/images/gameplay.gif' },
      ffmpeg: { type: 'string', default: '' },
      ui: { type: 'boolean', default: false },
      'work-dir': { type: 'string', default: join(tmpdir(), 'readme-gif-frames') },
    },
  });
  const ffmpeg = values.ffmpeg || findFfmpeg();
  if (!ffmpeg) return fail('ffmpeg not found on PATH; pass --ffmpeg <path>');
  const work = resolve(values['work-dir']);
  rmSync(work, { recursive: true, force: true });
  const gen = values.ui ? 'src/demo/gif-frames-ui.ts' : 'src/demo/gif-frames.ts';
  // the tsx CLI under the running node, not npx (npx.cmd is Windows only)
  const gf = spawnSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', gen, values.match, work], { stdio: 'inherit' });
  if (gf.status !== 0) return fail('gif-frames failed');
  const list = join(work, 'frames.txt');
  const pal = join(work, 'palette.png');
  const a = ffmpegArgs(list, pal, values.out);
  if (spawnSync(ffmpeg, a.palette, { stdio: 'inherit' }).status !== 0) return fail(`palettegen failed (ffmpeg ${ffmpegVersion(ffmpeg)})`);
  if (spawnSync(ffmpeg, a.gif, { stdio: 'inherit' }).status !== 0) return fail(`paletteuse failed (ffmpeg ${ffmpegVersion(ffmpeg)})`);
  console.log(`${resolve(values.out)} ${statSync(values.out).size} bytes`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) process.exit(main(process.argv.slice(2)));
