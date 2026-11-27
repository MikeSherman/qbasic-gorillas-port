import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DenseAttrBuffer } from '../sim/collision.ts';
import { parseMoveFile, runMatch } from '../demo/match-frames.ts';
import { applyJournal, copyBuffer, LiveMatch } from './live-match.ts';

const sha = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex').slice(0, 16);
function attrs(buf: DenseAttrBuffer): Uint8Array {
  const a = new Uint8Array(buf.width * buf.height);
  for (let y = 0; y < buf.height; y++) for (let x = 0; x < buf.width; x++) a[y * buf.width + x] = buf.attrAt(x, y);
  return a;
}

/** Frames match-frames writes for a move file, as name -> hash. */
function reference(file: string): { hashes: Map<string, string>; seeds: number[]; throws: { angle: number; velocity: number }[] } {
  const mf = parseMoveFile(readFileSync(`${process.cwd()}/${file}`, 'utf8'));
  const hashes = new Map<string, string>();
  runMatch(mf, (name, a) => hashes.set(name, sha(a)), { top: true }); // the live path also has the top-<S> frames
  return { hashes, seeds: mf.seeds, throws: mf.throws };
}

describe('live path == match-frames', () => {
  // b_sun: sun shock + reset, crater, gorilla explosion, dance. c_hit_round2: round 2 with carried RNG and turn order.
  for (const file of ['tools/oracle/matches/b_sun.txt', 'tools/oracle/matches/c_hit_round2.txt']) {
    it(`every frame of ${file} is the same attribute buffer`, () => {
      const ref = reference(file);
      const live = new LiveMatch(ref.seeds[0]!, { rounds: ref.seeds.length, roundSeed: (r) => ref.seeds[r - 1]! });
      const seen = new Set<string>();
      let round = 1;
      expect(sha(attrs(live.buf))).toBe(ref.hashes.get('r1-open'));
      for (const mv of ref.throws) {
        const pb = live.throwShot(mv.angle, mv.velocity);
        expect(pb.round).toBe(round);
        const disp = copyBuffer(pb.start, new DenseAttrBuffer(640, 350));
        let at = 0;
        for (const f of pb.frames) {
          applyJournal(disp, pb.journal, at, f.upto);
          at = f.upto;
          const name = f.name === 'final' ? `r${pb.round}-final` : `r${pb.round}-t${pb.throwNo}-${f.name}`;
          expect(sha(attrs(disp)), name).toBe(ref.hashes.get(name));
          seen.add(name);
        }
        if (pb.hit) {
          if (live.over) {
            // GAME OVER: the board is the final board of the last round (match-frames' r<R>-gameover)
            expect(sha(attrs(disp)), 'gameover').toBe(ref.hashes.get(`r${pb.round}-gameover`));
            seen.add(`r${pb.round}-gameover`);
          }
          round++;
          if (ref.hashes.has(`r${round}-open`)) expect(sha(attrs(live.buf))).toBe(ref.hashes.get(`r${round}-open`));
        }
      }
      // nothing match-frames wrote went missing (opens are checked above)
      for (const name of ref.hashes.keys()) if (!/-open$/.test(name)) expect(seen.has(name), name).toBe(true);
    });
  }

  it('turn order and scores follow the original (P2 opens round 2 after P1 scored)', () => {
    const ref = reference('tools/oracle/matches/c_hit_round2.txt');
    const live = new LiveMatch(ref.seeds[0]!, { roundSeed: (r) => ref.seeds[r - 1]! });
    expect(live.current).toBe(1);
    live.throwShot(ref.throws[0]!.angle, ref.throws[0]!.velocity);
    expect(live.scores).toEqual({ 1: 1, 2: 0 });
    expect(live.current).toBe(2);
  });

  it('rounds a typed decimal velocity like the original INTEGER (50.5 -> 50, 51.5 -> 52)', () => {
    expect(new LiveMatch(2024).throwShot(45, 50.5).journal).toEqual(new LiveMatch(2024).throwShot(45, 50).journal);
    expect(new LiveMatch(2024).throwShot(45, 51.5).journal).toEqual(new LiveMatch(2024).throwShot(45, 52).journal);
    expect(() => new LiveMatch(2024).throwShot(45, 40000)).toThrow(/overflows/);
  });
});
