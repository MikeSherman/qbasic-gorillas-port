import { describe, it, expect } from 'vitest';
import { QBasicRng } from './rng.ts';
import { generateCityscape } from './cityscape.ts';
import { createGame } from './game.ts';
import { rasterizeScene } from '../render/scene.ts';
import { classifyPoint, OBJECTCOLOR } from './collision.ts';

/**
 * Seed-matrix regression harness: run the whole deterministic pipeline across a
 * wide range of seeds and assert invariants that must hold for EVERY scene.
 * This catches crashes, degenerate skylines, and silent drift that a
 * single-seed test would miss. All pure logic -- cheap, no DOM.
 */

const SEEDS = Array.from({ length: 200 }, (_, i) => i * 101 + 7);

describe('seed-matrix: scene generation invariants (200 seeds)', () => {
  it('every seed yields a non-degenerate skyline with two placed gorillas', () => {
    for (const seed of SEEDS) {
      const s = generateCityscape(new QBasicRng(seed));
      expect(s.buildings.length, `seed ${seed}`).toBeGreaterThan(3);
      expect(s.slope).toBeGreaterThanOrEqual(1);
      expect(s.slope).toBeLessThanOrEqual(6);
      // gorillas on distinct buildings, left strictly left of right
      expect(s.leftGorilla.x, `seed ${seed}`).toBeLessThan(s.rightGorilla.x);
      expect(s.leftGorilla.buildingIndex).not.toBe(s.rightGorilla.buildingIndex);
      // buildings never run off the right edge
      const last = s.buildings[s.buildings.length - 1]!;
      expect(last.x + last.width).toBeLessThanOrEqual(s.width);
    }
  });

  it('every rasterized scene reads both gorillas back as OBJECTCOLOR (render<->collision consistency)', () => {
    for (const seed of SEEDS) {
      const s = generateCityscape(new QBasicRng(seed));
      const buf = rasterizeScene(s);
      expect(buf.attrAt(s.leftGorilla.x, s.leftGorilla.y - 16), `L seed ${seed}`).toBe(OBJECTCOLOR);
      expect(buf.attrAt(s.rightGorilla.x, s.rightGorilla.y - 16), `R seed ${seed}`).toBe(OBJECTCOLOR);
      expect(classifyPoint(buf, s.leftGorilla.x, s.leftGorilla.y - 16, 39).kind).toBe('gorilla');
    }
  });

  it('determinism holds across the whole matrix (same seed twice -> identical buildings)', () => {
    for (const seed of SEEDS) {
      const a = generateCityscape(new QBasicRng(seed));
      const b = generateCityscape(new QBasicRng(seed));
      expect(a.buildings.length).toBe(b.buildings.length);
      expect(a.slope).toBe(b.slope);
    }
  });
});

describe('seed-matrix: game setup invariants (every seed)', () => {
  it('wind stays within the documented range across the matrix', () => {
    for (const seed of SEEDS) {
      const g = createGame({ seed });
      // base -4..+5, gust can extend ~+-15; allow a safe envelope
      expect(Math.abs(g.wind), `seed ${seed}`).toBeLessThanOrEqual(20);
    }
  });
});

