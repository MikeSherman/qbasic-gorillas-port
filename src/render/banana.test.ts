import { describe, it, expect } from 'vitest';
import { BANANAS, putSprite } from './banana.ts';
import { DenseAttrBuffer } from '../sim/collision.ts';

describe('banana sprites (EGABanana DATA)', () => {
  it('decodes sizes: 6x7 left/right, 9x4 up/down', () => {
    expect(BANANAS.map((b) => [b.width, b.height])).toEqual([[6, 7], [9, 4], [9, 4], [6, 7]]);
  });
  it('left banana first row is yellow (14) at x=4,5 only', () => {
    expect(Array.from(BANANAS[0]!.pixels.slice(0, 6))).toEqual([0, 0, 0, 0, 14, 14]);
  });
  it('XOR with the same sprite zeroes the whole box, including non-zero pixels PSET overwrote', () => {
    const b = new DenseAttrBuffer(20, 20, 5);
    expect(putSprite(b, 3, 4, BANANAS[0]!, 'pset')).toBe(true);
    expect(b.attrAt(3, 4)).toBe(0); // PSET writes the sprite's 0 pixels too
    putSprite(b, 3, 4, BANANAS[0]!, 'xor');
    for (let y = 4; y < 11; y++) for (let x = 3; x < 9; x++) expect(b.attrAt(x, y)).toBe(0);
    expect(b.attrAt(9, 4)).toBe(5);
  });
  it('refuses a PUT that leaves the screen (QB64 error 5)', () => {
    const b = new DenseAttrBuffer(20, 20);
    expect(putSprite(b, 18, 4, BANANAS[0]!, 'pset')).toBe(false);
    expect(b.attrAt(18, 4)).toBe(0);
  });
});
