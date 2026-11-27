/**
 * Regression gate: every frame of the scripted matches must equal the QB64
 * oracle's, pixel for pixel in attr space, and every banana position and flight-end
 * impact point must equal the oracle's x#/y# bit for bit. Fixtures: per-frame SHA-256 of the oracle
 * captures (src/demo/oracle-hashes.ts), since the frames themselves are ~200 KB
 * each. Moves come from tools/oracle/matches/.
 *
 * a_crater, d_selfhit, e_offscreen, f_floor: crater, self-hit, off-screen shot, floor impact
 * (f_floor was captured with BanEvery 4; the gate reads ban-every from each fixture header).
 * b_sun: sun shock and reset, crater, gorilla explosion, dance.
 * c_hit_round2: hit in round 1, round 2 with carried RNG and turn order, second hit.
 * g_negwind_3rounds: wind 1 in round 2 needs the x87 cos (cosSin); Math.cos is 1 ULP off.
 * h_p2_sun_lob, i_extremes: P2 sun lob, building clip, angle 0/90, velocity 2, huge velocities.
 * k_top_return: bananas that leave through the top (y <= 0, not drawn) and come back, then land or hit.
 * l_gravity5, m_gravity20: `gravity <n>` move-file line (GetInputs gravity#).
 * n_vel01_decimal: velocity 0 and 1 (source 1925), decimal angles incl. the P2 mirror.
 * p_x87_corners: cos/sin at 0/90/180/270/360 and near-misses, velocity 200..1000.
 * q_decimal_velocity: decimal velocities (55.5, 56.5, 0.5, 2.5 ...) rounded to the INTEGER with fistp = half to even.
 * r_frac_seed, s_big_seed, t_timer_seed: fractional, above-2^32 and TIMER-form RANDOMIZE seeds.
 * j_selfhit_2rounds: self-hit in round 1; r2-open pins the score line (the opponent scores, 0>Score<1).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseMoveFile, runMatch, type FrameEvent } from './match-frames.ts';
import { frameHash, hashesBanEvery, parseHashes } from './oracle-hashes.ts';

describe('mid-game oracle gate (QB64 frames, attr space)', () => {
  for (const match of ['a_crater', 'b_sun', 'c_hit_round2', 'd_selfhit', 'e_offscreen', 'f_floor', 'j_selfhit_2rounds', 'g_negwind_3rounds', 'h_p2_sun_lob', 'i_extremes', 'k_top_return', 'l_gravity5', 'm_gravity20', 'n_vel01_decimal', 'o_names_rounds', 'p_x87_corners', 'q_decimal_velocity', 'r_frac_seed', 's_big_seed', 't_timer_seed']) {
    it(`${match}: every frame and banana position equals the oracle`, () => {
      const text = readFileSync(`${process.cwd()}/src/demo/__fixtures__/oracle-${match}.hashes`, 'utf8');
      const want = parseHashes(text, match);
      const got: string[][] = [];
      const sink = (name: string, attrs: Uint8Array, ev: FrameEvent): void => {
        got.push([name, frameHash(attrs), ...(ev.banana ? [ev.banana.xHex, ev.banana.yHex] : []), ...(ev.impact ? [ev.impact.xHex, ev.impact.yHex] : []), ...(ev.final ? [JSON.stringify(ev.final)] : [])]);
      };
      runMatch(parseMoveFile(readFileSync(`${process.cwd()}/tools/oracle/matches/${match}.txt`, 'utf8')), sink, { banEvery: hashesBanEvery(text, match), target: 'qb64' });
      const drift = want.findIndex((w, i) => (got[i] ?? []).join(' ') !== w.join(' '));
      expect(drift === -1 ? null : { oracle: want[drift]!.join(' '), port: (got[drift] ?? ['(none)']).join(' ') }).toBeNull();
      expect(got.length).toBe(want.length);
    });
  }
});

describe('hashesBanEvery (R4-6)', () => {
  it('reads the header value and throws when it is missing', () => {
    expect(hashesBanEvery('# x; captured 2026 qb64 V2.1 ban-every 4\nr1-open abc\n')).toBe(4);
    expect(() => hashesBanEvery('# x\nr1-open abc\n', 'old')).toThrow(/ban-every/);
  });
});

describe('parseHashes (L5)', () => {
  it('rejects a fixture that has only comments', () => {
    expect(() => parseHashes('# header\n\n# nothing else\n', 'empty')).toThrow(/no frame lines/);
  });
  it('keeps data lines and skips # lines', () => {
    expect(parseHashes('# h\nr1-open abc\n')).toEqual([['r1-open', 'abc']]);
  });
});
