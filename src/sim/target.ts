/**
 * Which original the port reproduces. Type only, so sim and render both import it downward.
 *  - 'qbasic' : real QBasic 1.1 under DOSBox-X (the default; font, LINE, CIRCLE and the MB PLAY queue).
 *  - 'qb64'   : QB64 V2.1, the first oracle; the QB64 gates pin it explicitly.
 * The target changes gameplay, not only pixels (collision reads drawn pixels, the AI
 * searches through the raster), so it belongs in GameConfig and in every replay/campaign key.
 */
export type RenderTarget = 'qb64' | 'qbasic';

export const RENDER_TARGETS: readonly RenderTarget[] = ['qb64', 'qbasic'];

/**
 * Default since issue #125: 'qbasic' (it matches real QBasic at 0 px on all 20 scripted matches).
 * Every QB64 gate passes 'qb64' explicitly; pick QB64 with --target qb64 or `target: 'qb64'`.
 */
export const DEFAULT_TARGET: RenderTarget = 'qbasic';
/** The QB64 oracle's target, for gates and tools that compare against QB64 captures. */
export const QB64_TARGET: RenderTarget = 'qb64';

/** Parse a --target value; throws on anything else. */
export function parseTarget(s: string): RenderTarget {
  if (s === 'qb64' || s === 'qbasic') return s;
  throw new Error(`unknown target "${s}" (expected qb64 or qbasic)`);
}

/** Suffix for evidence names: qb64 keeps the historic names, other targets add `-<target>`. */
export function targetSuffix(target: RenderTarget): string {
  return target === 'qb64' ? '' : `-${target}`;
}
