/**
 * Regression gate: every frame of two scripted matches must equal the QB64
 * oracle's, pixel for pixel in attr space, and every banana position must equal
 * the oracle's x#/y# bit for bit. Fixtures: per-frame SHA-256 of the oracle
 * captures (src/demo/oracle-hashes.ts), since the frames themselves are ~200 KB
 * each. Moves come from tools/oracle/matches/.
 *
 * b_sun: sun shock and reset, crater, gorilla explosion, dance.
 * c_hit_round2: hit in round 1, round 2 with carried RNG and turn order, second hit.
 * g_negwind_3rounds: wind 1 in round 2 needs the x87 cos (cosSin); Math.cos is 1 ULP off.
 * h_p2_sun_lob, i_extremes: P2 sun lob, building clip, angle 0/90, velocity 2, huge velocities.
 * k_top_return: bananas that leave through the top (y <= 0, not drawn) and come back, then land or hit.
 * l_gravity5, m_gravity20: `gravity <n>` move-file line (GetInputs gravity#).
 * n_vel01_decimal: velocity 0 and 1 (source 1925), decimal angles incl. the P2 mirror.
 * j_selfhit_2rounds: self-hit in round 1; r2-open pins the score line (the opponent scores, 0>Score<1).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseMoveFile, runMatch } from './match-frames.ts';
import { frameHash } from './oracle-hashes.ts';

describe('mid-game oracle gate (QB64 frames, attr space)', () => {
  for (const match of ['b_sun', 'c_hit_round2', 'j_selfhit_2rounds', 'g_negwind_3rounds', 'h_p2_sun_lob', 'i_extremes', 'k_top_return', 'l_gravity5', 'm_gravity20', 'n_vel01_decimal', 'o_names_rounds']) {
    it(`${match}: every frame and banana position equals the oracle`, () => {
      const want = readFileSync(`${process.cwd()}/src/demo/__fixtures__/oracle-${match}.hashes`, 'utf8')
        .split(/\r?\n/)
        .filter((l) => l && !l.startsWith('#'))
        .map((l) => l.split(' '));
      const got: string[][] = [];
      runMatch(parseMoveFile(readFileSync(`${process.cwd()}/tools/oracle/matches/${match}.txt`, 'utf8')), (name, attrs, ev) => {
        got.push([name, frameHash(attrs), ...(ev.banana ? [ev.banana.xHex, ev.banana.yHex] : []), ...(ev.final ? [JSON.stringify(ev.final)] : [])]);
      });
      const drift = want.findIndex((w, i) => (got[i] ?? []).join(' ') !== w.join(' '));
      expect(drift === -1 ? null : { oracle: want[drift]!.join(' '), port: (got[drift] ?? ['(none)']).join(' ') }).toBeNull();
      expect(got.length).toBe(want.length);
    });
  }
});
