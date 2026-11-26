/**
 * Gorilla sprite, ported from GORILLA.BAS SUB DrawGorilla (SCREEN 9 branch).
 *
 * The original draws the gorilla with LINE/BF, CIRCLE arcs and PSETs, then GETs
 * the 30x30 box (x-15, y-1)-(x+14, y+28) into GorD/GorL/GorR, and PlaceGorillas
 * PUTs that box at (centre-14, buildingTop-30). We run the same recipe into a
 * local 30x30 box (BACKATTR=0, OBJECTCOLOR=1, with the 0-coloured eyes/chest
 * erasures applied in order) and stamp the OBJECTCOLOR pixels into the scene.
 *
 * CIRCLE is a port of QB64's sub_circle (libqb.cpp), not a textbook midpoint
 * circle: SCREEN 9 default aspect 4*(350/640)/3, step-and-skip plotting with
 * four mirrored quadrants, and the exclusive-arc rule when end < start.
 *
 * shortcut: only OBJECTCOLOR pixels are stamped; the original's PUT PSET also
 * writes the box's 0 pixels over whatever lies behind it. Upgrade if a taller
 * neighbouring building ever overlaps the 30x30 box.
 */

import type { DenseAttrBuffer } from '../sim/collision.ts';

export const GORILLA_ATTR = 1; // OBJECTCOLOR

/**
 * Original poses: ARMSDOWN=3 ('down'), LEFTUP=2, RIGHTUP=1. 'both-up' has no
 * original counterpart; it is kept so existing callers compile and renders as
 * arms down (the standing pose in PlaceGorillas).
 */
export type ArmPose = 'down' | 'left-up' | 'right-up' | 'both-up';

/** The GET/PUT box is 30x30. */
export const GORILLA_BOX = 30;
export const GORILLA_WIDTH = GORILLA_BOX;
export const GORILLA_HEIGHT = GORILLA_BOX;

// DrawGorilla origin (x, y) inside the box: GET starts at (x-15, y-1).
const OX = 15;
const OY = 1;
const PI = Math.PI;
const PI2 = Math.PI * 2;
// QB64 SCREEN 9 default CIRCLE aspect.
const ASPECT = (4.0 * (350.0 / 640.0)) / 3.0;

type Pen = (x: number, y: number, col: number) => void;

function bf(pen: Pen, x1: number, y1: number, x2: number, y2: number, col: number): void {
  for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) pen(x, y, col);
}

/** Port of QB64 sub_circle for arcs with positive start/end (no radius lines). */
function circle(pen: Pen, cx: number, cy: number, r: number, col: number, startIn: number, endIn: number): void {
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

function render(arms: 1 | 2 | 3): Uint8Array {
  const box = new Uint8Array(GORILLA_BOX * GORILLA_BOX);
  const pen: Pen = (x, y, col) => {
    const bx = x + OX;
    const by = y + OY;
    if (bx >= 0 && bx < GORILLA_BOX && by >= 0 && by < GORILLA_BOX) box[by * GORILLA_BOX + bx] = col;
  };
  const C = GORILLA_ATTR;
  // Scl() in SCREEN 9 is CINT(n); every literal below is already integral or
  // pre-rounded (2.9 -> 3, 6.9 -> 7, 4.9 -> 5, i - .1 -> i).

  // head
  bf(pen, -4, 0, 3, 6, C);
  bf(pen, -5, 2, 4, 4, C);
  // eyes/brow
  bf(pen, -3, 2, 2, 2, 0);
  // nose (EGA)
  for (let i = -2; i <= -1; i++) {
    pen(i, 4, 0);
    pen(i + 3, 4, 0);
  }
  // neck
  bf(pen, -3, 7, 2, 7, C);
  // body
  bf(pen, -8, 8, 7, 14, C);
  bf(pen, -6, 15, 5, 20, C);
  // legs
  for (let i = 0; i <= 4; i++) {
    circle(pen, i, 25, 10, C, (3 * PI) / 4, (9 * PI) / 8);
    circle(pen, -6 + i, 25, 10, C, (15 * PI) / 8, PI / 4);
  }
  // chest
  circle(pen, -5, 10, 5, 0, (3 * PI) / 2, 0);
  circle(pen, 5, 10, 5, 0, PI, (3 * PI) / 2);
  // arms
  const upY1 = arms === 1 ? 14 : arms === 2 ? 4 : 14;
  const upY2 = arms === 1 ? 4 : arms === 2 ? 14 : 14;
  for (let i = -5; i <= -1; i++) {
    circle(pen, i, upY1, 9, C, (3 * PI) / 4, (5 * PI) / 4);
    circle(pen, 5 + i, upY2, 9, C, (7 * PI) / 4, PI / 4);
  }
  return box;
}

const MASKS: Record<'down' | 'left-up' | 'right-up', Uint8Array> = {
  down: render(3),
  'left-up': render(2),
  'right-up': render(1),
};

/** The 30x30 sprite mask (row-major, 1 = OBJECTCOLOR) for a pose. */
export function gorillaMask(pose: ArmPose = 'down'): Uint8Array {
  return MASKS[pose === 'both-up' ? 'down' : pose];
}

/**
 * Stamp a gorilla whose centre column is cx and whose feet rest on feetY (the
 * building top). The 30x30 box sits at (cx-14, feetY-30), as in PlaceGorillas.
 */
export function drawGorilla(buf: DenseAttrBuffer, cx: number, feetY: number, pose: ArmPose = 'down'): void {
  const mask = gorillaMask(pose);
  const left = cx - 14;
  const top = feetY - GORILLA_BOX;
  for (let y = 0; y < GORILLA_BOX; y++)
    for (let x = 0; x < GORILLA_BOX; x++) if (mask[y * GORILLA_BOX + x] === 1) buf.setAttr(left + x, top + y, GORILLA_ATTR);
}

/**
 * Victory-dance pose for a given animation tick: alternates between left-up
 * and right-up. Deterministic in `tick`.
 */
export function dancePose(tick: number): ArmPose {
  return tick % 2 === 0 ? 'left-up' : 'right-up';
}
