import { describe, it, expect } from 'vitest';
import {
  DenseAttrBuffer,
  classifyPoint,
  BACKATTR,
  OBJECTCOLOR,
  SUNATTR,
} from './collision.ts';

const SUN_HT = 39; // EGA SunHt [VS]

describe('DenseAttrBuffer', () => {
  it('defaults to sky (BACKATTR) everywhere', () => {
    const b = new DenseAttrBuffer(10, 10);
    expect(b.attrAt(5, 5)).toBe(BACKATTR);
  });

  it('reads back written attributes', () => {
    const b = new DenseAttrBuffer(10, 10);
    b.setAttr(3, 4, OBJECTCOLOR);
    expect(b.attrAt(3, 4)).toBe(OBJECTCOLOR);
  });

  it('out-of-bounds reads return BACKATTR (POINT off drawn area)', () => {
    const b = new DenseAttrBuffer(10, 10);
    expect(b.attrAt(-1, 5)).toBe(BACKATTR);
    expect(b.attrAt(5, -1)).toBe(BACKATTR);
    expect(b.attrAt(10, 5)).toBe(BACKATTR);
    expect(b.attrAt(5, 10)).toBe(BACKATTR);
  });

  it('truncates fractional coordinates (QBasic integer pixel space)', () => {
    const b = new DenseAttrBuffer(10, 10);
    b.setAttr(2, 2, 7);
    expect(b.attrAt(2.9, 2.9)).toBe(7);
  });

  it('fillRect fills a region', () => {
    const b = new DenseAttrBuffer(20, 20);
    b.fillRect(5, 5, 4, 3, 6);
    expect(b.attrAt(5, 5)).toBe(6);
    expect(b.attrAt(8, 7)).toBe(6);
    expect(b.attrAt(9, 8)).toBe(BACKATTR); // just outside
  });
});

describe('classifyPoint (POINT colour-read collision model)', () => {
  const buf = new DenseAttrBuffer(100, 100);
  buf.setAttr(10, 10, BACKATTR); // sky
  buf.setAttr(20, 20, OBJECTCOLOR); // gorilla
  buf.setAttr(30, 30, SUNATTR); // sun (below sun line, y=30 < 39)
  buf.setAttr(40, 80, SUNATTR); // sun-coloured pixel BELOW the sun line
  buf.setAttr(50, 50, 5); // building colour

  it('sky -> miss', () => {
    expect(classifyPoint(buf, 10, 10, SUN_HT)).toEqual({ kind: 'miss', attr: BACKATTR });
  });

  it('gorilla attribute -> direct gorilla hit', () => {
    expect(classifyPoint(buf, 20, 20, SUN_HT)).toEqual({ kind: 'gorilla', attr: OBJECTCOLOR });
  });

  it('sun attribute ABOVE the sun line -> pass-through', () => {
    const r = classifyPoint(buf, 30, 30, SUN_HT); // y=30 < 39
    expect(r.kind).toBe('sun-passthrough');
    expect(r.attr).toBe(SUNATTR);
  });

  it('sun-coloured pixel BELOW the sun line -> impact (defensive)', () => {
    const r = classifyPoint(buf, 40, 80, SUN_HT); // y=80 >= 39
    expect(r.kind).toBe('impact');
  });

  it('building colour -> impact', () => {
    expect(classifyPoint(buf, 50, 50, SUN_HT)).toEqual({ kind: 'impact', attr: 5 });
  });

  it('off-buffer sample -> miss (sky)', () => {
    expect(classifyPoint(buf, 999, 999, SUN_HT).kind).toBe('miss');
  });
});
