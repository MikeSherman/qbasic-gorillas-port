/**
 * Credit: derived from QB64 V2.1 (MIT, Copyright 2007-2022 Galleon & The QB64 Team). See NOTICE.
 * Port of QB64's CIRCLE rasteriser (libqb.cpp sub_circle), shared by the
 * gorilla and sun sprites and the explosions. Not a textbook midpoint circle:
 * SCREEN 9 default aspect 4*(350/640)/3, step-and-skip plotting over four
 * mirrored quadrants, and the exclusive-arc rule when end < start.
 *
 * `circleQB` takes real-valued centre and radius like the original (the centre
 * is rounded half away from zero, the radius is |(x + r) - x| in doubles),
 * an optional aspect (aspect < -1 means a true circle, -1..0 squashes y by
 * 1 + aspect, 0..1 squashes y, > 1 squashes x) and negative start/end
 * (a radius line to that end of the arc).
 *
 * shortcut: the radius lines use a plain Bresenham line, not QB64's fast_line,
 * and GORILLA.BAS never draws them (its CIRCLEs have positive arcs only).
 * Verify against fast_line before relying on negative start/end.
 */

import { DEFAULT_TARGET, type RenderTarget } from '../sim/target.ts';
import { rule } from './target.ts';
import { circleQBasic } from './qbasic-circle.ts';

export type Pen = (x: number, y: number, col: number) => void;

const PI = Math.PI;
const PI2 = Math.PI * 2;
// QB64 SCREEN 9 default CIRCLE aspect.
const ASPECT = (4.0 * (350.0 / 640.0)) / 3.0;

export interface CircleOptions {
  start?: number;
  end?: number;
  aspect?: number;
  /** raster rules to use (default qbasic); see ./target.ts */
  target?: RenderTarget;
}

function bresenham(pen: Pen, x0: number, y0: number, x1: number, y1: number, col: number): void {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  for (;;) {
    pen(x, y, col);
    if (x === x1 && y === y1) return;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
}

/** Port of QB64 sub_circle (libqb.cpp:9931). Returns without drawing on an illegal arc (QB error 5). */
export function circleQB(pen: Pen, x: number, y: number, rIn: number, col: number, opts: CircleOptions = {}): void {
  const target = opts.target ?? DEFAULT_TARGET;
  if (rule(target, 'circle') === 'qbasic') {
    circleQBasic(pen, x, y, rIn, col, opts); // the aspect rule travels with it (rule 'aspect' = 'qbasic')
    return;
  }
  let start = opts.start ?? 0;
  let end = opts.end ?? PI2;
  let lineToStart = false;
  let lineFromEnd = false;
  if (start < 0) {
    lineToStart = true;
    start = -start;
  }
  if (end < 0) {
    lineFromEnd = true;
    end = -end;
  }
  if (start > PI2 || end > PI2) return;

  let exclusive = false;
  if (end < start) {
    [start, end] = [end, start];
    [lineToStart, lineFromEnd] = [lineFromEnd, lineToStart];
    exclusive = true;
  }

  const ix = Math.trunc(x < 0 ? x - 0.5 : x + 0.5);
  const iy = Math.trunc(y < 0 ? y - 0.5 : y + 0.5);
  const r = Math.abs(x + rIn - x); // sic: QB64 derives the pixel radius as |(x + r) - x|

  let xspan = r;
  let yspan = r;
  const aspect = opts.aspect ?? ASPECT;
  if (aspect >= 0) {
    if (aspect < 1) yspan *= aspect;
    if (aspect > 1) xspan /= aspect;
  } else if (aspect > -1) {
    yspan *= 1 + aspect;
  }

  const pixels = Math.trunc((PI2 * r) / 4.0 + 0.5);
  const arcinc = PI / 2 / pixels;
  const sinb = Math.sin(arcinc);
  const cosb = Math.cos(arcinc);
  let arc1 = 0;
  let arc2 = PI;
  let arc3 = PI;
  let arc4 = PI2;
  let lastPlotX = -1;
  let lastPlotY = 0;
  let lastCheckX = -1;
  let lastCheckY = 0;
  let px = 1;
  let py = 0;
  let i = 0;
  const inArc = (a: number): boolean => (exclusive ? a <= start || a >= end : a >= start && a <= end);
  const plot = (): void => {
    if (inArc(arc1)) pen(ix + lastCheckX, iy + lastCheckY, col);
    if (inArc(arc2)) pen(ix - lastCheckX, iy + lastCheckY, col);
    if (inArc(arc3)) pen(ix - lastCheckX, iy - lastCheckY, col);
    if (inArc(arc4)) pen(ix + lastCheckX, iy - lastCheckY, col);
  };
  const radiusLine = (a: number): void => {
    const x2 = Math.trunc(Math.cos(a) * xspan + 0.5);
    const y2 = Math.trunc(Math.sin(a) * yspan - 0.5);
    bresenham(pen, ix, iy, ix + x2, iy - y2, col);
  };

  if (lineToStart) radiusLine(start);

  for (;;) {
    const x2 = Math.trunc(px * xspan + 0.5);
    const y2 = Math.trunc(py * yspan - 0.5);
    let doPlot = false;
    if (i === 0) {
      lastCheckX = x2;
      lastCheckY = y2;
      doPlot = true;
    } else if (Math.abs(x2 - lastPlotX) >= 2 || Math.abs(y2 - lastPlotY) >= 2) {
      doPlot = true;
    }
    if (doPlot) {
      plot();
      if (i > pixels) break;
      lastPlotX = lastCheckX;
      lastPlotY = lastCheckY;
    }
    lastCheckX = x2;
    lastCheckY = y2;
    i++;
    if (i > pixels) {
      plot(); // "goto plot" with the final lastchecked point
      break;
    }
    const px2 = px * cosb + py * sinb;
    py = py * cosb - px * sinb;
    px = px2;
    arc1 += arcinc;
    arc2 -= arcinc;
    arc3 += arcinc;
    arc4 -= arcinc;
  }

  if (lineFromEnd) radiusLine(end);
}

/** Integer-centre CIRCLE with the SCREEN 9 default aspect and positive start/end (sun, gorilla sprites). */
export function circle(pen: Pen, cx: number, cy: number, r: number, col: number, startIn = 0, endIn = PI2, target: RenderTarget = DEFAULT_TARGET): void {
  // a plain full circle passes no angles: QBasic's count defaults (0, 65535) differ from an explicit 0..2*pi only in intent, not pixels
  const full = startIn === 0 && endIn === PI2;
  circleQB(pen, cx, cy, r, col, { ...(full ? {} : { start: startIn, end: endIn }), target });
}
