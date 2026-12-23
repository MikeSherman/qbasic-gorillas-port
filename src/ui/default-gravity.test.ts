import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { Flow } from './flow.ts';
import type { RenderTarget } from '../sim/target.ts';

/**
 * Issue #259: an empty gravity entry is the original's own assignment `gravity# = 9.8`, a SINGLE literal under real QBasic
 * (fround(9.8)); a typed 9.8 is VAL, a double. The expected hashes are the board at frame ban-050 (the one frame where the
 * two values land on different sides of a pixel edge), from match-frames' gate path, which already used the right value
 * (checked against real QBasic in docs/oracle-and-targets.md). They live here, not in a fixture, on purpose.
 */
const BAN_050: Record<string, string> = {
  '42/qbasic/empty': 'f9df074b0f408063',
  '42/qbasic/9.8': 'c6ec87241789fd63',
  '42/qb64/empty': 'f7253fbc1ed9001c',
  '42/qb64/9.8': 'f7253fbc1ed9001c',
  '2024/qbasic/empty': 'e5ff5a2e5528ffc6',
  '2024/qbasic/9.8': '309b979305ab19aa',
  '2024/qb64/empty': '1d276cf5b4fe55b7',
  '2024/qb64/9.8': '1d276cf5b4fe55b7',
};

/** Play one throw through the page's Flow with typed keys; returns the hash of frame ban-050. */
function ban050(seed: number, angle: number, velocity: number, target: RenderTarget, gravity: string): string {
  let hash = '';
  const flow = new Flow({
    target,
    roundSeed: () => seed,
    onFrame: ({ round, throwNo, name }, buf) => {
      if (round !== 1 || throwNo !== 1 || name !== 'ban-050') return;
      const a = new Uint8Array(buf.width * buf.height);
      for (let y = 0; y < buf.height; y++) for (let x = 0; x < buf.width; x++) a[y * buf.width + x] = buf.attrAt(x, y);
      hash = createHash('sha256').update(a).digest('hex').slice(0, 16);
    },
  });
  const type = (s: string): void => {
    for (const ch of s) flow.key(ch);
  };
  flow.key('x');
  type('Alice');
  flow.key('Enter');
  type('Bob');
  flow.key('Enter');
  type('1');
  flow.key('Enter');
  type(gravity);
  flow.key('Enter');
  flow.key('p');
  type(String(angle));
  flow.key('Enter');
  type(String(velocity));
  flow.key('Enter');
  for (let i = 0; i < 100000 && (flow.phase === 'fly' || flow.phase === 'sleep'); i++) flow.advance(20);
  return hash;
}

describe('default gravity on the page (#259)', () => {
  for (const [seed, angle, velocity] of [[42, 30, 58], [2024, 30, 100]] as const) {
    for (const target of ['qbasic', 'qb64'] as const) {
      it(`seed ${seed}, ${target}: empty entry`, () => {
        expect(ban050(seed, angle, velocity, target, '')).toBe(BAN_050[`${seed}/${target}/empty`]);
      });
      it(`seed ${seed}, ${target}: typed 9.8 stays a double`, () => {
        expect(ban050(seed, angle, velocity, target, '9.8')).toBe(BAN_050[`${seed}/${target}/9.8`]);
      });
    }
  }
});
