/**
 * Exact binary arithmetic for reproducing QB64's mixed double / long double
 * expressions. QB64 compiles `t# ^ 2` to `pow2()`, which returns an x87 80-bit
 * long double (64-bit mantissa), and `Wind / 5` to `Wind / (long double)5`, so
 * the banana path is evaluated partly in 64-bit and only rounded to double
 * when it is stored in x# / y#. JS has no long double, so values here are
 * exact m * 2^e BigInt pairs rounded to a chosen mantissa width
 * (round half to even, as the FPU does).
 *
 * shortcut: no exponent range, subnormals or infinities; fine for the
 * banana-path magnitudes, wrong for general use.
 */

export interface Bin {
  m: bigint;
  e: number;
}

const f64 = new DataView(new ArrayBuffer(8));

export function fromDouble(v: number): Bin {
  if (v === 0) return { m: 0n, e: 0 };
  f64.setFloat64(0, v);
  const bits = f64.getBigUint64(0);
  const ex = Number((bits >> 52n) & 0x7ffn);
  let man = bits & ((1n << 52n) - 1n);
  let e: number;
  if (ex === 0) e = -1074;
  else {
    man |= 1n << 52n;
    e = ex - 1075;
  }
  return { m: bits >> 63n ? -man : man, e };
}

export const fromInt = (n: number): Bin => ({ m: BigInt(n), e: 0 });

/** Round to `bits` significant bits, half to even. */
export function round(x: Bin, bits: number): Bin {
  if (x.m === 0n) return x;
  const neg = x.m < 0n;
  let m = neg ? -x.m : x.m;
  let e = x.e;
  const len = m.toString(2).length;
  if (len > bits) {
    const sh = BigInt(len - bits);
    const q = m >> sh;
    const r = m & ((1n << sh) - 1n);
    const half = 1n << (sh - 1n);
    m = r > half || (r === half && (q & 1n) === 1n) ? q + 1n : q;
    e += len - bits;
  }
  return { m: neg ? -m : m, e };
}

export const mul = (a: Bin, b: Bin, bits: number): Bin => round({ m: a.m * b.m, e: a.e + b.e }, bits);

export function add(a: Bin, b: Bin, bits: number): Bin {
  if (a.m === 0n) return round(b, bits);
  if (b.m === 0n) return round(a, bits);
  const e = Math.min(a.e, b.e);
  return round({ m: (a.m << BigInt(a.e - e)) + (b.m << BigInt(b.e - e)), e }, bits);
}

export const neg = (a: Bin): Bin => ({ m: -a.m, e: a.e });

/** Integer quotient a / b rounded to `bits` (sticky bit keeps the rounding exact). */
export function divInt(a: number, b: number, bits: number): Bin {
  const k = 300n;
  const n = BigInt(a) << k;
  const q = n / BigInt(b);
  const r = n % BigInt(b);
  return round({ m: q * 2n + (r !== 0n ? 1n : 0n), e: -301 }, bits);
}

export function toDouble(x: Bin): number {
  const r = round(x, 53);
  return Number(r.m) * 2 ** r.e;
}

export const DBL = 53;
export const LDBL = 64;
