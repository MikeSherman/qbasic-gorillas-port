/**
 * `npx tsx src/demo/gif-frames.ts <move-file> [out dir] [tail seconds]`: the PNG frames and an ffmpeg concat list for
 * the README gameplay GIF, headless, under the default qbasic target. Plays the first throws of a scripted
 * match up to the first hit through LiveMatch and shows each frame for the time the original waits before
 * the next one (src/sim/timing.ts, frameTimes at PLAYBACK_SPEED). Frames with no wait are applied but not
 * written. The encoder is an external ffmpeg: see tools/make-readme-gif.ps1. Default out dir is ./evidence/gif.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DenseAttrBuffer } from '../sim/collision.ts';
import { applyJournal, copyBuffer, frameTimes, LiveMatch } from '../render/live-match.ts';
import { attrBufferToRGBA } from '../render/scene.ts';
import { buildGamePalette } from '../ui/palettes.ts';
import { encodePng } from '../tools/png.ts';
import { parseMoveFile } from './match-frames.ts';

const file = process.argv[2];
if (file === undefined) throw new Error('usage: gif-frames <move-file> [out dir] [tail seconds]');
const dir = process.argv[3] ?? join(process.cwd(), 'evidence', 'gif');
const tail = Number(process.argv[4] ?? 0.5);
mkdirSync(dir, { recursive: true });

const mf = parseMoveFile(readFileSync(file, 'utf8'));
const live = new LiveMatch(mf.seeds[0]!, { rounds: mf.seeds.length, roundSeed: (r) => mf.seeds[r - 1]! });
const pal = buildGamePalette();
const list: string[] = [];
let n = 0;
// GIF delays are whole centiseconds: round the running end time, not each duration, so the total stays exact
let exact = 0;
let shown = 0;
const emit = (buf: DenseAttrBuffer, secondsExact: number): void => {
  exact += secondsExact;
  const seconds = Math.round(exact * 100) / 100 - shown;
  if (seconds <= 0.001) return;
  shown += seconds;
  const name = `f${String(n++).padStart(4, '0')}.png`;
  writeFileSync(join(dir, name), encodePng(attrBufferToRGBA(buf, pal), buf.width, buf.height));
  list.push(`file '${name}'`, `duration ${seconds.toFixed(3)}`);
};

let total = 0;
for (const m of mf.throws) {
  const pb = live.throwShot(m.angle, m.velocity);
  const { at } = frameTimes(pb);
  const cur = copyBuffer(pb.start, new DenseAttrBuffer(640, 350));
  emit(cur, at[0] ?? 0);
  let from = 0;
  pb.frames.forEach((f, i) => {
    applyJournal(cur, pb.journal, from, f.upto);
    from = f.upto;
    const next = i + 1 < at.length ? at[i + 1]! : at[i]! + (pb.hit ? tail : pb.tailWait);
    emit(cur, next - at[i]!);
  });
  total += (at[at.length - 1] ?? 0) + (pb.hit ? tail : pb.tailWait);
  if (pb.hit) break;
}
// shortcut: ffmpeg's concat demuxer gives the last frame the previous frame's duration, not its own (listing it twice
// would add a second hold on top), so the final hold is the previous frame's duration, not `tail`. Upgrade if it matters.
writeFileSync(join(dir, 'frames.txt'), list.join('\n') + '\n');
console.log(`gif-frames: ${n} frames, ${total.toFixed(2)} s -> ${dir}`);
