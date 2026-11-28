import { createAudioPlayer } from '../audio/player.ts';
import type { AudioPlayer } from '../audio/player.ts';
import { DEFAULT_TARGET, parseTarget, type RenderTarget } from '../sim/target.ts';

/** The render target named by the page URL's query string (`?target=qb64|qbasic`); default qbasic. Throws on another value. */
export function pageTarget(search: string): RenderTarget {
  const t = new URLSearchParams(search).get('target');
  return t === null ? DEFAULT_TARGET : parseTarget(t);
}

/** The page's target and its audio player; the player's wave shape follows the target (qb64 triangle, qbasic square). */
export function createPageAudio(search: string): { target: RenderTarget; audio: AudioPlayer | null } {
  const target = pageTarget(search);
  return { target, audio: createAudioPlayer(target) };
}
