/**
 * Pixel-buffer collision, ported from the GORILLA.BAS PlotShot collision model.
 *
 * The original detects collisions by READING THE PIXEL COLOUR at the banana's
 * sampled points: `pointval = POINT(x# + LookX, y# + LookY)`, then classifying
 * by the EGA attribute found there. This is the heart of fidelity -- the truest
 * port renders the scene to an offscreen buffer whose attributes match the
 * original and samples that buffer, rather than doing geometric hit-tests.
 *
 * Attribute classification [VS] (gorilla-research-findings):
 *   BACKATTR     = 0  -> sky, no collision (miss)
 *   OBJECTCOLOR  = 1  -> gorilla -> DIRECT HIT
 *   SUNATTR      = 3  -> sun; passes THROUGH while y < SunHt (sun reacts), else
 *                        treated as a solid impact (defensive; original only
 *                        reads sun colour near the sun)
 *   anything else    -> building / window -> IMPACT
 *
 * Research source: gorilla-research-findings (artifact), verified against
 * GORILLA.BAS.
 */

export const BACKATTR = 0;
export const OBJECTCOLOR = 1;
export const SUNATTR = 3;

export type CollisionKind = 'miss' | 'gorilla' | 'sun-passthrough' | 'impact';

export interface CollisionResult {
  kind: CollisionKind;
  /** the attribute value read at the sample point */
  attr: number;
}

/**
 * A read-only view over an attribute buffer. The renderer owns the concrete
 * buffer; collision only needs to read an attribute at (x, y). Out-of-bounds
 * reads return BACKATTR (sky) -- matching POINT returning background off the
 * drawn area.
 */
export interface AttrBuffer {
  readonly width: number;
  readonly height: number;
  /** attribute (EGA colour index) at integer (x, y); BACKATTR if out of range */
  attrAt(x: number, y: number): number;
}

/** Simple dense Uint8 attribute buffer implementation. */
export class DenseAttrBuffer implements AttrBuffer {
  readonly width: number;
  readonly height: number;
  private readonly data: Uint8Array;

  constructor(width: number, height: number, fill = BACKATTR) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height).fill(fill);
  }

  attrAt(x: number, y: number): number {
    const xi = Math.trunc(x);
    const yi = Math.trunc(y);
    if (xi < 0 || yi < 0 || xi >= this.width || yi >= this.height) return BACKATTR;
    return this.data[yi * this.width + xi]!;
  }

  setAttr(x: number, y: number, attr: number): void {
    const xi = Math.trunc(x);
    const yi = Math.trunc(y);
    if (xi < 0 || yi < 0 || xi >= this.width || yi >= this.height) return;
    this.data[yi * this.width + xi] = attr;
  }

  /** Fill an axis-aligned rectangle (used by tests / renderer). */
  fillRect(x: number, y: number, w: number, h: number, attr: number): void {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) this.setAttr(xx, yy, attr);
    }
  }
}

/**
 * Classify a single sampled point against the buffer.
 * @param sunHeight the SunHt threshold; a SUNATTR read ABOVE this line
 *   (y < sunHeight) is a pass-through (the sun gets shocked but the shot
 *   continues), matching the original.
 */
export function classifyPoint(
  buf: AttrBuffer,
  x: number,
  y: number,
  sunHeight: number,
): CollisionResult {
  const attr = buf.attrAt(x, y);
  if (attr === BACKATTR) return { kind: 'miss', attr };
  if (attr === OBJECTCOLOR) return { kind: 'gorilla', attr };
  if (attr === SUNATTR) {
    return y < sunHeight
      ? { kind: 'sun-passthrough', attr }
      : { kind: 'impact', attr };
  }
  return { kind: 'impact', attr };
}
