import { createHash } from 'node:crypto';
import { DenseAttrBuffer } from '../src/sim/collision.ts';
import { attrBufferToRGBA } from '../src/render/scene.ts';
import { buildGamePalette } from '../src/ui/palettes.ts';

const PALETTE = buildGamePalette();

/** sha256 hex of the RGBA the page paints (OriginalUi: attrBufferToRGBA, game palette) for 640x350 attribute bytes */
export function rgbaHash(attrs: Uint8Array): string {
  const b = new DenseAttrBuffer(640, 350);
  for (let i = 0; i < attrs.length; i++) b.setAttr(i % 640, Math.floor(i / 640), attrs[i]!);
  return createHash('sha256').update(attrBufferToRGBA(b, PALETTE)).digest('hex');
}
