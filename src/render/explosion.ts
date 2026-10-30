/**
 * Explosion + crater, ported from GORILLA.BAS SUB DoExplosion.
 *
 * Original: expands CIRCLEs out to Radius = ScrHeight/50 (=7 in EGA) in
 * ExplosionColor, then contracts them back painting in BACKATTR. The net effect
 * is an animated flash that LEAVES A CRATER: the contracting BACKATTR pass wipes
 * whatever building pixels were inside the blast to sky. That is the game's
 * destructible terrain.
 *
 * We split this into:
 *  - explosionFrames(): the sequence of (radius, filled) rings for the renderer
 *    to animate (pure data, no DOM).
 *  - carveCrater(): permanently set a disc in the attribute buffer to SKY_ATTR,
 *    which is the lasting damage the collision model then reads as open sky.
 *
 * Research source: gorilla-research-findings + DoExplosion (verified).
 */

import type { DenseAttrBuffer } from '../sim/collision.ts';

export const SKY_ATTR = 0;
export const EXPLOSION_ATTR = 2; // ExplosionColor (remapped attr 2)

/** Blast radius: ScrHeight/50 (EGA 350 -> 7). */
export function blastRadius(scrHeight = 350): number {
  return Math.round(scrHeight / 50);
}

export interface ExplosionFrame {
  radius: number;
  /** true = expanding (draw in explosion colour), false = contracting (erase) */
  expanding: boolean;
}

/**
 * The animation frames: expand 0..R then contract R..0, matching the source's
 * two FOR loops (STEP Inc#). Pure — the renderer draws each frame's ring.
 */
export function explosionFrames(scrHeight = 350, inc = 1): ExplosionFrame[] {
  const R = blastRadius(scrHeight);
  const frames: ExplosionFrame[] = [];
  for (let c = 0; c <= R; c += inc) frames.push({ radius: c, expanding: true });
  for (let c = R; c >= 0; c -= inc) frames.push({ radius: c, expanding: false });
  return frames;
}

/**
 * Permanently carve a crater: set every pixel within `radius` of (cx, cy) to
 * SKY_ATTR. This is the lasting terrain damage (what the contracting BACKATTR
 * pass leaves behind in the original). Collision then reads the carved area as
 * open sky, so a later shot can pass through the notch.
 */
export function carveCrater(buf: DenseAttrBuffer, cx: number, cy: number, radius = blastRadius()): void {
  const r = Math.round(radius);
  const cxi = Math.round(cx);
  const cyi = Math.round(cy);
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r) buf.setAttr(cxi + x, cyi + y, SKY_ATTR);
    }
  }
}
