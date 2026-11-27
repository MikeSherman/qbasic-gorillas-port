/**
 * Per-target raster rules. One record per target; leaf drawing functions look their
 * rule up here from a `target` PARAMETER. No module-level current target, env var or
 * singleton: vitest runs both targets in one process and caches must be keyed by target.
 *
 * PR 0: 'qbasic' names the same rules as 'qb64', so nothing changes. PRs A-C replace
 * entries of the 'qbasic' row (font, LINE, CIRCLE, arcs) and add the matching code.
 */

import type { RenderTarget } from '../sim/target.ts';

export interface TargetRules {
  /** HUD glyph table */
  glyphs: 'qb64-vga8x16-rows1-14' | 'qbasic-ega8x14';
  /** sloped LINE rasteriser */
  line: 'qb64-float32' | 'qbasic';
  /** CIRCLE rasteriser, arc ends included */
  circle: 'qb64' | 'qbasic';
  /** aspect handling (default SCREEN 9 aspect, -1.57 as the explosion uses it); travels with the circle rule */
  aspect: 'qb64' | 'qbasic';
  /** gorilla sprite mask (built from circle arcs, so it follows the circle rule) */
  gorillaMask: 'qb64' | 'qbasic';
}

const QB64_RULES: TargetRules = {
  glyphs: 'qb64-vga8x16-rows1-14',
  line: 'qb64-float32',
  circle: 'qb64',
  aspect: 'qb64',
  gorillaMask: 'qb64',
};

export const TARGET_RULES: Record<RenderTarget, TargetRules> = {
  qb64: QB64_RULES,
  // PR A: real-QBasic font and LINE. PR B: CIRCLE with aspect (the QBasic rule includes arcs, so the gorilla mask and sun mouth follow it; PAINT is the same flood fill in both).
  qbasic: { glyphs: 'qbasic-ega8x14', line: 'qbasic', circle: 'qbasic', aspect: 'qbasic', gorillaMask: 'qbasic' },
};

/** Rule for one primitive; throws for an unknown target so a bad value cannot silently fall back. */
export function rule<K extends keyof TargetRules>(target: RenderTarget, key: K): TargetRules[K] {
  const r = TARGET_RULES[target];
  if (!r) throw new Error(`unknown render target: ${String(target)}`);
  return r[key];
}
