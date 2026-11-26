import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { QBasicRng } from './rng.ts';
import {
  generateCityscape,
  toOracleLevel,
  BOTTOM_LINE,
  EGA_WIDTH,
  BUILDING_WIDTH_MIN,
  BUILDING_WIDTH_MAX,
  type OracleLevel,
} from './cityscape.ts';

const gen = (seed: number) => generateCityscape(new QBasicRng(seed));

// Level numbers dumped by the original GORILLA.BAS compiled with QB64 (one RANDOMIZE <seed> per run).
const ORACLE = JSON.parse(
  readFileSync(new URL('./__fixtures__/qb64-levels.json', import.meta.url), 'utf8'),
) as OracleLevel[];

describe('QB64 parity: the port generates the original level for the same seed', () => {
  it('has at least 5 oracle seeds', () => {
    expect(ORACLE.length).toBeGreaterThanOrEqual(5);
  });

  for (const level of ORACLE) {
    it(`seed ${level.seed}: buildings, gorillas, wind and lastBuilding deep-equal QB64`, () => {
      expect(toOracleLevel(level.seed, gen(level.seed))).toEqual(level);
    });
  }
});

describe('generateCityscape (deterministic from seeded RNG)', () => {
  it('same seed -> identical cityscape (the visual-regression guarantee)', () => {
    expect(gen(2024)).toEqual(gen(2024));
  });

  it('different seeds -> different skylines', () => {
    expect(gen(1).buildings.map((b) => b.top)).not.toEqual(gen(2).buildings.map((b) => b.top));
  });

  it('slope is in 1..6 (FnRan(6))', () => {
    for (let s = 1; s <= 50; s++) {
      expect(gen(s).slope).toBeGreaterThanOrEqual(1);
      expect(gen(s).slope).toBeLessThanOrEqual(6);
    }
  });

  it('buildings tile left-to-right with a 2 px gap and stay on screen', () => {
    const { buildings } = gen(555);
    expect(buildings.length).toBeGreaterThan(3);
    expect(buildings[0]!.x).toBe(2);
    for (let i = 1; i < buildings.length; i++) {
      expect(buildings[i]!.x).toBe(buildings[i - 1]!.x + buildings[i - 1]!.width + 2);
    }
    for (const b of buildings) expect(b.x + b.width).toBeLessThanOrEqual(EGA_WIDTH);
  });

  it('building widths are FnRan(37)+37 = 38..74 (the last may be clamped narrower)', () => {
    for (const seed of [808, 31337, 1]) {
      for (const b of gen(seed).buildings.slice(0, -1)) {
        expect(b.width).toBeGreaterThanOrEqual(BUILDING_WIDTH_MIN);
        expect(b.width).toBeLessThanOrEqual(BUILDING_WIDTH_MAX);
      }
    }
  });

  it('buildings end at BottomLine 335 (top + height == 335), leaving the strip below as sky', () => {
    for (const b of gen(13).buildings) expect(b.top + b.height).toBe(BOTTOM_LINE);
  });

  it('windows: column-major draws every 10 px, rows every 15 px up from the roof', () => {
    const b = gen(2024).buildings[0]!;
    expect(b.windows[0]).toMatchObject({ x: b.x + 3, y: BOTTOM_LINE - (b.height - 3) });
    const firstColumn = b.windows.filter((w) => w.x === b.x + 3);
    for (let i = 1; i < firstColumn.length; i++) expect(firstColumn[i]!.y - firstColumn[i - 1]!.y).toBe(15);
    expect(b.windows.some((w) => w.x === b.x + 13)).toBe(true);
  });

  it('DRAW-ORDER coupling: consuming the RNG stream out of order desyncs the scene', () => {
    const clean = new QBasicRng(321);
    const dirty = new QBasicRng(321);
    dirty.next(); // steal one draw
    expect(generateCityscape(clean)).not.toEqual(generateCityscape(dirty));
  });

  it('places two gorillas on distinct buildings near opposite edges, standing on the roof', () => {
    const c = gen(7777);
    expect(c.leftGorilla.buildingIndex).toBeLessThan(c.rightGorilla.buildingIndex);
    expect(c.leftGorilla.x).toBeLessThan(c.rightGorilla.x);
    expect(c.leftGorilla.y).toBe(c.buildings[c.leftGorilla.buildingIndex]!.top);
    expect([1, 2]).toContain(c.leftGorilla.buildingIndex);
    expect([c.buildings.length - 2, c.buildings.length - 3]).toContain(c.rightGorilla.buildingIndex);
  });
});
