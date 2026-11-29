/**
 * Print the wall time of every throw of a scripted match under the original's
 * pacing model, next to the old 50 Hz pacing (one frame per 1/50 s; the removed `loop.ts` STEP_HZ).
 * Usage: npm run timing -- tools/oracle/matches/c_hit_round2.txt
 */
import { readFileSync } from 'node:fs';
import { frameTimes, LiveMatch } from '../render/live-match.ts';
import { parseMoveFile } from './match-frames.ts';

const OLD_STEP_HZ = 50;
const file = process.argv[2] ?? 'tools/oracle/matches/c_hit_round2.txt';
const mf = parseMoveFile(readFileSync(file, 'utf8'));
const live = new LiveMatch(mf.seeds[0]!, { rounds: mf.seeds.length, roundSeed: (r) => mf.seeds[r - 1]! });
let before = 0;
let after = 0;
mf.throws.forEach((m, i) => {
  const pb = live.throwShot(m.angle, m.velocity);
  const b = pb.frames.length / OLD_STEP_HZ;
  const a = frameTimes(pb).end;
  const dance = pb.frames.filter((f) => f.name.startsWith('dance-') || f.name === 'final').reduce((s, f) => s + f.waitBefore, 0);
  before += b;
  after += a;
  console.log(`throw ${i + 1} (${pb.hit ? 'hit' : 'miss'}): ${pb.frames.length} frames, old ${b.toFixed(2)} s, original ${a.toFixed(2)} s (dance ${dance.toFixed(2)} s, tail ${pb.tailWait} s)`);
});
console.log(`total: old ${before.toFixed(2)} s, original ${after.toFixed(2)} s`);
