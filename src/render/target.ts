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
  circle: 'qb64';
  /** aspect handling (-1.57 true circle, default SCREEN 9 aspect) */
  aspect: 'qb64';
  /** gorilla sprite mask (built from circle arcs) */
  gorillaMask: 'qb64';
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
  // PR A: real-QBasic font and LINE. shortcut: circle, aspect and gorilla mask stay qb64 until PR B (circles) and C (arcs).
  qbasic: { ...QB64_RULES, glyphs: 'qbasic-ega8x14', line: 'qbasic' },
};

/** Rule for one primitive; throws for an unknown target so a bad value cannot silently fall back. */
export function rule<K extends keyof TargetRules>(target: RenderTarget, key: K): TargetRules[K] {
  const r = TARGET_RULES[target];
  if (!r) throw new Error(`unknown render target: ${String(target)}`);
  return r[key];
}
