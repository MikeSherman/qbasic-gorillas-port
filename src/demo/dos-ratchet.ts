/**
 * Residual of the port (target 'qbasic') against the real-QBasic frame hashes, per frame kind.
 *
 * Hashes say THAT a frame differs, not by how many pixels; the pixel counts per kind live in
 * evidence/compare/qbasic-dos-frames.md. The ratchet counts differing frames per kind:
 * a PR that makes the qbasic target closer lowers the baseline in
 * src/demo/__fixtures__/dos-ratchet.json (`npx tsx src/demo/dos-ratchet.ts`), and the gate
 * fails when any kind gets worse. A frame the port does not emit, or that DOS does not have,
 * counts as differing.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { parseMoveFile, runMatch, type FrameEvent } from './match-frames.ts';
import { frameHash, hashesBanEvery, parseHashes } from './oracle-hashes.ts';

export const DOS_MATCHES = ['a_crater', 'b_sun', 'c_hit_round2', 'd_selfhit', 'e_offscreen', 'f_floor', 'g_negwind_3rounds', 'h_p2_sun_lob', 'i_extremes', 'j_selfhit_2rounds', 'k_top_return', 'l_gravity5', 'm_gravity20', 'n_vel01_decimal', 'o_names_rounds', 'p_x87_corners', 'q_decimal_velocity', 'r_frac_seed', 's_big_seed', 't_timer_seed'];

export interface KindCount {
  frames: number;
  differing: number;
}

/** `r1-t2-ban-003` -> `ban`, `r1-t1-exp-e07` -> `exp-e`, `r2-t1-gx1-05` -> `gx1`, `r1-t3-dance-2L` -> `dance`, `r1-open` -> `open`. */
export function kindOf(frame: string): string {
  return frame.replace(/^r\d+-(t\d+-)?/, '').replace(/-?\d+[LR]?$/, '');
}

const cwd = (): string => process.cwd();

/** Per-kind counts for one match: port (target qbasic) against dos-<match>.hashes, matched by frame name. */
export function residualByKind(match: string): Record<string, KindCount> {
  const text = readFileSync(`${cwd()}/src/demo/__fixtures__/dos-${match}.hashes`, 'utf8');
  const want = new Map(parseHashes(text, match).map((r) => [r[0]!, r[1]!]));
  const got = new Map<string, string>();
  const sink = (name: string, attrs: Uint8Array, _ev: FrameEvent): void => {
    got.set(name, frameHash(attrs));
  };
  runMatch(parseMoveFile(readFileSync(`${cwd()}/tools/oracle/matches/${match}.txt`, 'utf8')), sink, { banEvery: hashesBanEvery(text, match), target: 'qbasic' });
  const out: Record<string, KindCount> = {};
  for (const name of new Set([...want.keys(), ...got.keys()])) {
    const k = (out[kindOf(name)] ??= { frames: 0, differing: 0 });
    k.frames++;
    if (want.get(name) !== got.get(name)) k.differing++;
  }
  return out;
}

export function residualAll(matches: readonly string[] = DOS_MATCHES): Record<string, KindCount> {
  const total: Record<string, KindCount> = {};
  for (const m of matches) {
    for (const [kind, c] of Object.entries(residualByKind(m))) {
      const t = (total[kind] ??= { frames: 0, differing: 0 });
      t.frames += c.frames;
      t.differing += c.differing;
    }
  }
  return total;
}

export const RATCHET_PATH = (): string => `${cwd()}/src/demo/__fixtures__/dos-ratchet.json`;

if (process.argv[1]?.endsWith('dos-ratchet.ts')) {
  const r = residualAll();
  const sorted = Object.fromEntries(Object.entries(r).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(RATCHET_PATH(), JSON.stringify(sorted, null, 1) + '\n');
  for (const [k, c] of Object.entries(sorted)) console.log(`${k.padEnd(10)} ${String(c.differing).padStart(5)} / ${c.frames}`);
}
