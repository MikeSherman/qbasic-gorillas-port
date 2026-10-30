/**
 * Detailed gorilla sprite, ported from GORILLA.BAS SUB DrawGorilla.
 *
 * The original draws the gorilla from LINE(BF)/CIRCLE primitives in three arm
 * poses, GETs the result into a sprite, then PUTs it. We reproduce the recipe
 * directly into the attribute buffer (OBJECTCOLOR), so it stays
 * collision-consistent (POINT-reads still see a gorilla hit) while looking like
 * a gorilla instead of a block.
 *
 * Poses [VS] (ARMSDOWN=3, LEFTUP=2, RIGHTUP=1): the victory dance alternates
 * LEFTUP/RIGHTUP; normal standing is ARMSDOWN. Geometry is a faithful but
 * approximate reconstruction of DrawGorilla's head/body/legs/arms; exact pixel
 * counts are a documented approximation, the SILHOUETTE + pose semantics match.
 *
 * Research source: gorilla-research-findings (artifact).
 */

import type { DenseAttrBuffer } from '../sim/collision.ts';

export const GORILLA_ATTR = 1; // OBJECTCOLOR

export type ArmPose = 'down' | 'left-up' | 'right-up' | 'both-up';

/** Gorilla bounding box relative to its feet position (x = centre, y = feet). */
export const GORILLA_WIDTH = 28;
export const GORILLA_HEIGHT = 30;

function rect(buf: DenseAttrBuffer, x: number, y: number, w: number, h: number): void {
  buf.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h), GORILLA_ATTR);
}

/**
 * Draw a gorilla whose FEET are at (cx, feetY). Reproduces DrawGorilla's parts:
 * head, neck, body/chest, two legs, and two arms in the given pose.
 */
export function drawGorilla(buf: DenseAttrBuffer, cx: number, feetY: number, pose: ArmPose = 'down'): void {
  const top = feetY - GORILLA_HEIGHT;

  // Head (rounded block)
  rect(buf, cx - 5, top, 10, 7);
  rect(buf, cx - 6, top + 2, 12, 4); // brow width
  // Neck
  rect(buf, cx - 4, top + 7, 8, 2);
  // Body / chest
  rect(buf, cx - 7, top + 9, 14, 11);
  // Legs (two, with a gap)
  rect(buf, cx - 7, top + 20, 5, 10);
  rect(buf, cx + 2, top + 20, 5, 10);

  // Arms depend on pose. Each arm is an upper + fore segment.
  // Left arm (gorilla's left = screen left, cx-side).
  if (pose === 'left-up' || pose === 'both-up') {
    rect(buf, cx - 10, top + 4, 4, 8); // raised
  } else {
    rect(buf, cx - 10, top + 10, 4, 10); // down
  }
  // Right arm
  if (pose === 'right-up' || pose === 'both-up') {
    rect(buf, cx + 6, top + 4, 4, 8); // raised
  } else {
    rect(buf, cx + 6, top + 10, 4, 10); // down
  }
}

/**
 * Victory-dance pose for a given animation tick: alternates both-arms-up-ish by
 * flipping between left-up and right-up. Deterministic in `tick`.
 */
export function dancePose(tick: number): ArmPose {
  return tick % 2 === 0 ? 'left-up' : 'right-up';
}
