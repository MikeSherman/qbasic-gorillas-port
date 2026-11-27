/**
 * Real QBasic 1.1 CIRCLE (the 'qbasic' target): full circles, aspect (default, 1, <1, >1 and the
 * explosion's -1.57) and arcs. Port of tools/dos/qbasic-circle.mjs, which reproduces the 13 raster
 * fixtures of tools/dos/fixtures/qbasic-raster at 0 px (IMG3-6, ARC1-5); the rule is written out in
 * evidence/compare/qbasic-arc-rule.md. Structure after Microsoft's published GW-BASIC source
 * (ADVGRP.ASM, MIT licence); the start/end count is QBasic's own.
 *
 * shortcut: a negative start or end (radius line to the centre) draws the arc only; GORILLA.BAS never
 * uses it. An angle above 2*pi draws nothing (QBasic raises error 5). Upgrade if a game ever needs it.
 */

import { cint } from '../sim/qb-math.ts';
import type { Pen } from './qb-circle.ts';

const f32 = Math.fround;
/** SCREEN 9 default aspect as an 8.8 fixed-point word: 4/3 * 350/640 * 256 = 186.67, rounded. */
const DEFAULT_ASPECT_WORD = 187;

export interface QBasicCircleOptions {
  start?: number;
  end?: number;
  aspect?: number;
}

/** Aspect argument -> 8.8 word (only the LOW byte multiplies) and whether x is scaled instead of y (aspect > 1). */
function aspectWord(aspect: number | undefined): { word: number; swap: boolean } {
  if (aspect === undefined) return { word: DEFAULT_ASPECT_WORD, swap: false };
  const a = f32(aspect);
  if (a > 1) return { word: cint(f32(f32(1 / a) * 256)) & 0xffff, swap: true };
  return { word: cint(f32(a * 256)) & 0xffff, swap: false }; // a negative a wraps: -1.57 -> low byte 110
}

function scale(v: number, word: number): number {
  const lo = word & 0xff;
  const hi = (word >> 8) & 0xff;
  if (lo === 0) return hi !== 0 ? v : 0;
  return Math.floor((lo * v + 128) / 256);
}

/** Angle -> point count, or null when the angle is out of range (> 2*pi in single precision). */
function count(angle: number | undefined, R: number, N: number, dflt: number): number | null {
  if (angle === undefined) return dflt;
  const a = Math.abs(f32(angle));
  if (f32(a * f32(1 / (2 * Math.PI))) > 1) return null;
  const q = Math.PI / 4;
  const k = Math.min(7, Math.floor(a / q));
  return k % 2 === 0 ? k * N + cint(R * Math.sin(a - k * q)) : (k + 1) * N - cint(R * Math.sin((k + 1) * q - a));
}

/** QBasic CIRCLE (x, y), r, col, start, end, aspect. x, y and r are rounded like CINT (single precision first, half to even). */
export function circleQBasic(pen: Pen, x: number, y: number, rIn: number, col: number, opts: QBasicCircleOptions = {}): void {
  const cx = cint(f32(x));
  const cy = cint(f32(y));
  const R = cint(f32(rIn));
  const N = cint(f32(f32(R) * f32(Math.SQRT1_2)));
  const s = count(opts.start, R, N, 0);
  const e = count(opts.end, R, N, 0xffff);
  if (s === null || e === null) return;
  let start = s;
  let end = e;
  let outside = false;
  if (end < start) {
    [start, end] = [end, start];
    outside = true;
  }
  const { word, swap } = aspectWord(opts.aspect);
  const take = (pc: number): boolean => {
    if (pc === start || pc === end) return true;
    const between = pc > start && pc < end;
    return outside ? !between : between;
  };
  const plot8 = (X: number, Y: number): void => {
    const sY = swap ? Y : scale(Y, word);
    const sX = swap ? X : scale(X, word);
    const xX = swap ? scale(X, word) : X;
    const xY = swap ? scale(Y, word) : Y;
    const pts: [number, number, number][] = [
      [xX, -sY, Y], [-xY, -sX, 2 * N + Y], [-xX, sY, 4 * N + Y], [xY, sX, 6 * N + Y],
      [xY, -sX, 2 * N - Y], [-xX, -sY, 4 * N - Y], [-xY, sX, 6 * N - Y], [xX, sY, 8 * N - Y],
    ];
    for (const [dx, dy, pc] of pts) if (take(pc)) pen(cx + dx, cy + dy, col);
  };
  // point generator in half-pixel units: X = 2R, Y = 0, SUM = 0
  let X = 2 * R;
  let Y = 0;
  let sum = 0;
  for (;;) {
    if ((Y & 1) === 0) {
      plot8((X + 1) >> 1, (Y + 1) >> 1);
      if (Y >= X) break;
    }
    sum += 2 * Y + 1;
    if (sum >= 0) {
      sum -= 2 * X - 1;
      X--;
    }
    Y++;
  }
}
