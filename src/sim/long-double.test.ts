import { describe, it, expect } from 'vitest';
import { cosSin } from './long-double.ts';

describe('cosSin (x87-style cos/sin)', () => {
  it('differs from Math.cos where QB64 does: cos(55 deg) * 70 is 1 ULP above the fdlibm product', () => {
    const a = (55 / 180) * Math.PI;
    // oracle g_negwind_3rounds round 2: banana x at step 6 is only reproduced with this value
    expect(Math.cos(a) * 70).toBe(40.15035054457322);
    expect(cosSin(a).cos * 70).toBe(40.15035054457323);
  });
  it('stays within 1 ULP of Math.cos/sin and handles 0 and negative angles', () => {
    for (const deg of [0, 1, 20, 45, 89, 90, 125, 180, 270, 360, -35]) {
      const a = (deg / 180) * Math.PI;
      const r = cosSin(a);
      expect(Math.abs(r.cos - Math.cos(a))).toBeLessThanOrEqual(2 ** -52 * Math.max(1, Math.abs(Math.cos(a))));
      expect(Math.abs(r.sin - Math.sin(a))).toBeLessThanOrEqual(2 ** -52 * Math.max(1, Math.abs(Math.sin(a))));
    }
    expect(cosSin(0)).toEqual({ cos: 1, sin: 0 });
  });
});
