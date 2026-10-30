import { describe, it, expect } from 'vitest';
import { QBasicRng } from './rng.ts';
import {
  generateCityscape,
  EGA_WIDTH,
  EGA_HEIGHT,
  BUILDING_WIDTH_MIN,
  BUILDING_WIDTH_MAX,
} from './cityscape.ts';

const gen = (seed: number) => generateCityscape(new QBasicRng(seed));

describe('generateCityscape (deterministic from seeded RNG)', () => {
  it('same seed -> identical cityscape (the visual-regression guarantee)', () => {
    expect(gen(2024)).toEqual(gen(2024));
  });

  it('different seeds -> different skylines', () => {
    const a = gen(1);
    const b = gen(2);
    // at least slope or building layout differs
    const differ =
      a.slope !== b.slope ||
      a.buildings.length !== b.buildings.length ||
      JSON.stringify(a.buildings.map((x) => x.height)) !==
        JSON.stringify(b.buildings.map((x) => x.height));
    expect(differ).toBe(true);
  });

  it('slope is in 1..6 (FnRan(6))', () => {
    for (let s = 1; s <= 50; s++) {
      expect(gen(s).slope).toBeGreaterThanOrEqual(1);
      expect(gen(s).slope).toBeLessThanOrEqual(6);
    }
  });

  it('buildings tile left-to-right without overlap and stay on screen', () => {
    const { buildings } = gen(555);
    expect(buildings.length).toBeGreaterThan(3);
    let prevRight = 0;
    for (const b of buildings) {
      expect(b.x).toBeGreaterThanOrEqual(prevRight);
      expect(b.x + b.width).toBeLessThanOrEqual(EGA_WIDTH);
      prevRight = b.x + b.width;
    }
  });

  it('building widths respect the [37..74] bound', () => {
    const { buildings } = gen(808);
    // last building may be clamped narrower to fit; check the rest
    for (const b of buildings.slice(0, -1)) {
      expect(b.width).toBeGreaterThanOrEqual(BUILDING_WIDTH_MIN);
      expect(b.width).toBeLessThanOrEqual(BUILDING_WIDTH_MAX);
    }
  });

  it('buildings sit on the bottom edge (top + height == screen height)', () => {
    for (const b of gen(13).buildings) {
      expect(b.top + b.height).toBe(EGA_HEIGHT);
    }
  });

  it('DRAW-ORDER coupling: consuming the RNG stream out of order desyncs the scene', () => {
    // If a caller draws an extra value before generation, the scene must change
    // (proves the generator relies on a single ordered stream, like the original).
    const clean = new QBasicRng(321);
    const dirty = new QBasicRng(321);
    dirty.next(); // steal one draw
    expect(generateCityscape(clean)).not.toEqual(generateCityscape(dirty));
  });

  it('places two gorillas on distinct buildings near opposite edges', () => {
    const c = gen(7777);
    expect(c.leftGorilla.buildingIndex).toBeLessThan(c.rightGorilla.buildingIndex);
    expect(c.leftGorilla.x).toBeLessThan(c.rightGorilla.x);
    // gorillas stand on a building top
    const lb = c.buildings[c.leftGorilla.buildingIndex]!;
    expect(c.leftGorilla.y).toBe(lb.top);
  });

  it('lit-window grid size matches cols*rows for each building', () => {
    for (const b of gen(99).buildings) {
      expect(b.litWindows).toHaveLength(b.cols * b.rows);
    }
  });
});
