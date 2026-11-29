/**
 * Credit: translated from GORILLA.BAS (IBM/Microsoft, 1991), which is not in this repo. See NOTICE.
 * Credit: derived from QB64 V2.1 (MIT, Copyright 2007-2022 Galleon & The QB64 Team). See NOTICE.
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
import { DEFAULT_TARGET, type RenderTarget } from '../sim/target.ts';
import { circle, type Pen } from './qb-circle.ts';
import { rule } from './target.ts';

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

function bf(pen: Pen, x1: number, y1: number, x2: number, y2: number, col: number): void {
  for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) pen(x, y, col);
}

function render(arms: 1 | 2 | 3, target: RenderTarget): Uint8Array {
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
    circle(pen, i, 25, 10, C, (3 * PI) / 4, (9 * PI) / 8, target);
    circle(pen, -6 + i, 25, 10, C, (15 * PI) / 8, PI / 4, target);
  }
  // chest
  circle(pen, -5, 10, 5, 0, (3 * PI) / 2, 0, target);
  circle(pen, 5, 10, 5, 0, PI, (3 * PI) / 2, target);
  // arms
  const upY1 = arms === 1 ? 14 : arms === 2 ? 4 : 14;
  const upY2 = arms === 1 ? 4 : arms === 2 ? 14 : 14;
  for (let i = -5; i <= -1; i++) {
    circle(pen, i, upY1, 9, C, (3 * PI) / 4, (5 * PI) / 4, target);
    circle(pen, 5 + i, upY2, 9, C, (7 * PI) / 4, PI / 4, target);
  }
  return box;
}

type MaskSet = Record<'down' | 'left-up' | 'right-up', Uint8Array>;

/** Masks are cached PER TARGET: a qbasic mask can never serve a qb64 call. Built lazily, never shared between targets. */
const MASKS = new Map<RenderTarget, MaskSet>();

function masksFor(target: RenderTarget): MaskSet {
  let m = MASKS.get(target);
  if (!m) {
    if (rule(target, 'gorillaMask') !== rule(target, 'circle')) throw new Error('gorilla mask rule must follow the circle rule for ' + target);
    m = { down: render(3, target), 'left-up': render(2, target), 'right-up': render(1, target) };
    MASKS.set(target, m);
  }
  return m;
}

/** The 30x30 sprite mask (row-major, 1 = OBJECTCOLOR) for a pose. */
export function gorillaMask(pose: ArmPose = 'down', target: RenderTarget = DEFAULT_TARGET): Uint8Array {
  return masksFor(target)[pose === 'both-up' ? 'down' : pose];
}

/**
 * Stamp a gorilla whose centre column is cx and whose feet rest on feetY (the
 * building top). The 30x30 box sits at (cx-14, feetY-30), as in PlaceGorillas.
 */
export function drawGorilla(buf: DenseAttrBuffer, cx: number, feetY: number, pose: ArmPose = 'down', target: RenderTarget = DEFAULT_TARGET): void {
  const mask = gorillaMask(pose, target);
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
