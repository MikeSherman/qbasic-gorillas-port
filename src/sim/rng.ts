/**
 * QuickBASIC-compatible seeded PRNG.
 *
 * GORILLA.BAS uses `RANDOMIZE (TIMER)` once per round, then `FnRan(x) =
 * INT(RND(1) * x) + 1` for all randomness (skyline slope, building sizes,
 * window lights, wind). Replacing the single TIMER seed with a FIXED seed
 * makes the entire generated scene deterministic -- which is what enables
 * pixel/visual regression: same seed -> same skyline, gorilla positions, wind.
 *
 * Research source: gorilla-research-findings (artifact), verified against
 * GORILLA.BAS and corroborated via QB64 docs.
 *
 * The QuickBASIC / MS C-runtime RND is a linear congruential generator:
 *   seed = (seed * 214013 + 2531011) mod 2^24
 *   RND  = seed / 2^24   (in [0, 1))
 * Sequence length is 2^24 = 16,777,216.
 *
 * NOTE [Tier 1 vs Tier 2]: this reproduces the LCG *recurrence* so our port
 * is internally deterministic and testable (Tier 1 -- the project goal).
 * Byte-identical reproduction of QBasic's exact RANDOMIZE(n)->initial-seed
 * mixing (Tier 2) is deferred: that mixing is undocumented/uncertain and is
 * NOT required for pixel regression within the port.
 */

const MODULUS = 0x1000000; // 2^24 = 16,777,216
const MULTIPLIER = 214013;
const INCREMENT = 2531011;

export class QBasicRng {
  private seed: number;

  /**
   * @param seed initial 24-bit seed (0 .. 2^24-1). Any integer is masked
   *   into range. This is the fixed value that makes a scene reproducible.
   */
  constructor(seed: number) {
    this.seed = ((seed % MODULUS) + MODULUS) % MODULUS;
  }

  /** RND(1): next pseudo-random float in [0, 1). */
  next(): number {
    this.seed = (this.seed * MULTIPLIER + INCREMENT) % MODULUS;
    return this.seed / MODULUS;
  }

  /**
   * FnRan(x) from GORILLA.BAS: INT(RND(1) * x) + 1.
   * Returns an integer in [1, x] inclusive.
   */
  fnRan(x: number): number {
    return Math.floor(this.next() * x) + 1;
  }

  /** Current internal seed (for test snapshots / resumability). */
  getSeed(): number {
    return this.seed;
  }
}
