/**
 * Port of QB64's CIRCLE rasteriser (libqb.cpp sub_circle), shared by the
 * gorilla and sun sprites. Not a textbook midpoint circle: SCREEN 9 default
 * aspect 4*(350/640)/3, step-and-skip plotting over four mirrored quadrants,
 * and the exclusive-arc rule when end < start.
 *
 * shortcut: no radius lines (negative start/end) and no custom aspect; add them
 * if a caller ever needs CIRCLE with those arguments.
 */

export type Pen = (x: number, y: number, col: number) => void;

const PI = Math.PI;
const PI2 = Math.PI * 2;
// QB64 SCREEN 9 default CIRCLE aspect.
const ASPECT = (4.0 * (350.0 / 640.0)) / 3.0;
/** Port of QB64 sub_circle for arcs with positive start/end (no radius lines). */
export function circle(pen: Pen, cx: number, cy: number, r: number, col: number, startIn = 0, endIn = PI2): void {
  let start = startIn;
  let end = endIn;
  let exclusive = false;
  if (end < start) {
    [start, end] = [end, start];
    exclusive = true;
  }
  const xspan = r;
  const yspan = r * ASPECT;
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

  for (;;) {
    const x2 = Math.trunc(px * xspan + 0.5);
    const y2 = Math.trunc(py * yspan - 0.5);
    let plot = false;
    if (i === 0) {
      lastCheckX = x2;
      lastCheckY = y2;
      plot = true;
    } else if (Math.abs(x2 - lastPlotX) >= 2 || Math.abs(y2 - lastPlotY) >= 2) {
      plot = true;
    }
    if (plot) {
      if (inArc(arc1)) pen(cx + lastCheckX, cy + lastCheckY, col);
      if (inArc(arc2)) pen(cx - lastCheckX, cy + lastCheckY, col);
      if (inArc(arc3)) pen(cx - lastCheckX, cy - lastCheckY, col);
      if (inArc(arc4)) pen(cx + lastCheckX, cy - lastCheckY, col);
      if (i > pixels) return;
      lastPlotX = lastCheckX;
      lastPlotY = lastCheckY;
    }
    lastCheckX = x2;
    lastCheckY = y2;
    i++;
    if (i > pixels) {
      // "goto plot" with the final lastchecked point
      if (inArc(arc1)) pen(cx + lastCheckX, cy + lastCheckY, col);
      if (inArc(arc2)) pen(cx - lastCheckX, cy + lastCheckY, col);
      if (inArc(arc3)) pen(cx - lastCheckX, cy - lastCheckY, col);
      if (inArc(arc4)) pen(cx + lastCheckX, cy - lastCheckY, col);
      return;
    }
    const px2 = px * cosb + py * sinb;
    py = py * cosb - px * sinb;
    px = px2;
    arc1 += arcinc;
    arc2 -= arcinc;
    arc3 += arcinc;
    arc4 -= arcinc;
  }
}
