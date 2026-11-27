/**
 * Which original the port reproduces. Type only, so sim and render both import it downward.
 *  - 'qb64'   : QB64 (the default; every committed oracle gate is against it).
 *  - 'qbasic' : real QBasic 1.1 under DOSBox-X. Until PRs A-C land it maps to the same
 *               code as 'qb64' (see src/render/target.ts).
 * The target changes gameplay, not only pixels (collision reads drawn pixels, the AI
 * searches through the raster), so it belongs in GameConfig and in every replay/campaign key.
 */
export type RenderTarget = 'qb64' | 'qbasic';

export const RENDER_TARGETS: readonly RenderTarget[] = ['qb64', 'qbasic'];

export const DEFAULT_TARGET: RenderTarget = 'qb64';

/** Parse a --target value; throws on anything else. */
export function parseTarget(s: string): RenderTarget {
  if (s === 'qb64' || s === 'qbasic') return s;
  throw new Error(`unknown target "${s}" (expected qb64 or qbasic)`);
}

/** Suffix for evidence names: qb64 keeps the historic names, other targets add `-<target>`. */
export function targetSuffix(target: RenderTarget): string {
  return target === 'qb64' ? '' : `-${target}`;
}
