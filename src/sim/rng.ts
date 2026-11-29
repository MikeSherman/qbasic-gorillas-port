/**
 * Credit: derived from QB64 V2.1 (MIT, Copyright 2007-2022 Galleon & The QB64 Team). See NOTICE.
 * QB64-compatible seeded PRNG: RANDOMIZE n / RND(1) / FnRan, bit for bit.
 *
 * GORILLA.BAS calls `RANDOMIZE (TIMER)` once per round, then draws everything
 * from `FnRan(x) = INT(RND(1) * x) + 1`. This class reproduces QB64 V2.1
 * (internal/c/libqb.cpp, `sub_randomize` and `func_rnd`):
 *
 *   state starts at 327680 (0x50000), a uint32
 *   RANDOMIZE n (n converted to a double):
 *     m = high 32 bits of the IEEE-754 double; m ^= m >>> 16
 *     state = ((m & 0xffff) << 8) | (state & 0xff)   <- low byte of the CURRENT state is kept
 *   RND(1):
 *     state = (state * 16598013 + 12820163) & 0xffffff
 *     value = state / 2^24   (exact as a single)
 *
 * Because RANDOMIZE keeps the low byte, one generator must be carried across
 * rounds (see GameState.rngState) for round 2+ to match the original.
 *
 * Verified against QB64 output for several seeds (src/sim/__fixtures__/qb64-levels.json).
 * Real DOS QBasic 1.1 is checked for the path the game uses, RANDOMIZE with a
 * single-precision TIMER value (src/sim/__fixtures__/qbasic-timer-edges.txt, run in
 * timer-seed-edges.test.ts). Other seed types (a double or integer argument) are not
 * checked against real QBasic.
 */

const MASK24 = 0xffffff;
const MULTIPLIER = 16598013;
const INCREMENT = 12820163;
/** QB64's initial rnd_seed (no RANDOMIZE yet). */
export const INITIAL_STATE = 327680;

const f64 = new DataView(new ArrayBuffer(8));

export class QBasicRng {
  private state: number;

  /**
   * @param seed value given to `RANDOMIZE seed` on a fresh generator.
   *   Omit to get the raw initial state (no RANDOMIZE). To continue a
   *   generator from a saved state use `QBasicRng.fromState`.
   */
  constructor(seed?: number) {
    this.state = INITIAL_STATE;
    if (seed !== undefined) this.randomize(seed);
  }

  /** Resume a generator from a state previously read with getSeed(). */
  static fromState(state: number): QBasicRng {
    const r = new QBasicRng();
    r.state = state >>> 0;
    return r;
  }

  /** RANDOMIZE n: mixes the double's high word into bits 8..23, keeps bits 0..7. */
  randomize(n: number): void {
    f64.setFloat64(0, n, true); // x86 little-endian, as QB64 reads it
    let m = f64.getUint32(4, true);
    m = (m ^ (m >>> 16)) >>> 0;
    this.state = (((m & 0xffff) << 8) | (this.state & 0xff)) >>> 0;
  }

  /** RND(1): next float in [0, 1). */
  next(): number {
    this.state = ((Math.imul(this.state, MULTIPLIER) + INCREMENT) >>> 0) & MASK24;
    return this.state / 0x1000000;
  }

  /**
   * FnRan(x) from GORILLA.BAS: INT(RND(1) * x) + 1, integer in [1, x].
   * The product is single precision in QB64, hence Math.fround.
   */
  fnRan(x: number): number {
    return Math.floor(Math.fround(this.next() * x)) + 1;
  }

  /** Current internal state (uint32), for carrying across rounds / snapshots. */
  getSeed(): number {
    return this.state;
  }
}
