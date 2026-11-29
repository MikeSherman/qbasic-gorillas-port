/**
 * Credit: translated from GORILLA.BAS (IBM/Microsoft, 1991), which is not in this repo. See NOTICE.
 * Credit: derived from QB64 V2.1 (MIT, Copyright 2007-2022 Galleon & The QB64 Team). See NOTICE.
 * Banana sprites, ported from GORILLA.BAS EGABanana (DATA, lines 297-309) and
 * SUB DrawBan, with the QB64 PUT semantics of sub_graphics_put (libqb.cpp:14919).
 *
 * The DATA is a QuickBASIC GET array for SCREEN 9: a 4-byte header (width and
 * height as little-endian 16-bit words) followed by the pixel rows, each stored
 * as 4 bit planes of ceil(width / 8) bytes (plane 0 = bit 0 of the attribute,
 * most significant bit = leftmost pixel). READ order is Left, Down, Up, Right;
 * DrawBan picks them by rot: 0 = Left, 1 = Up, 2 = Down, 3 = Right.
 *
 * PUT PSET writes every pixel of the box (including 0 pixels). PUT XOR with
 * the same sprite then clears the whole box to 0 and never restores what was
 * underneath, so a banana permanently zeroes anything non-0 inside its box.
 */

import type { DenseAttrBuffer } from '../sim/collision.ts';

const LEFT = [458758, 202116096, 471604224, 943208448, 943208448, 943208448, 471604224, 202116096, 0];
const DOWN = [262153, -2134835200, -2134802239, -2130771968, -2130738945, 8323072, 8323199, 4063232, 4063294];
const UP = [262153, 4063232, 4063294, 8323072, 8323199, -2130771968, -2130738945, -2134835200, -2134802239];
const RIGHT = [458758, -1061109760, -522133504, 1886416896, 1886416896, 1886416896, -522133504, -1061109760, 0];

export interface BananaSprite {
  width: number;
  height: number;
  /** row-major attribute per pixel (0..15) */
  pixels: Uint8Array;
}

/** Decode a QB GET array of 32-bit LONGs (SCREEN 9, 4 planes) into attributes. */
export function decodeGetArray(longs: readonly number[]): BananaSprite {
  const bytes = new Uint8Array(longs.length * 4);
  const dv = new DataView(bytes.buffer);
  longs.forEach((v, i) => dv.setInt32(i * 4, v, true));
  const width = dv.getUint16(0, true);
  const height = dv.getUint16(2, true);
  const z = (width + 7) >> 3; // bytes per plane row
  const pixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let col = 0;
      for (let p = 0; p < 4; p++) {
        const b = bytes[4 + y * 4 * z + p * z + (x >> 3)]!;
        col |= ((b >> (7 - (x & 7))) & 1) << p;
      }
      pixels[y * width + x] = col;
    }
  }
  return { width, height, pixels };
}

/** DrawBan's rot -> sprite: 0 Left, 1 Up, 2 Down, 3 Right. */
export const BANANAS: readonly BananaSprite[] = [LEFT, UP, DOWN, RIGHT].map(decodeGetArray);

/**
 * PUT (x, y), sprite, PSET|XOR at already-rounded integer coordinates (the
 * caller applies QB64's float32 + round-half-even). Without the CLIP option
 * QB64 raises error 5 when any part of the box lies off screen and draws nothing.
 * Returns false in that case.
 */
export function putSprite(buf: DenseAttrBuffer, x: number, y: number, sprite: BananaSprite, mode: 'pset' | 'xor'): boolean {
  if (x < 0 || y < 0 || x + sprite.width - 1 >= buf.width || y + sprite.height - 1 >= buf.height) return false;
  for (let j = 0; j < sprite.height; j++) {
    for (let i = 0; i < sprite.width; i++) {
      const c = sprite.pixels[j * sprite.width + i]!;
      buf.setAttr(x + i, y + j, mode === 'pset' ? c : buf.attrAt(x + i, y + j) ^ c);
    }
  }
  return true;
}
