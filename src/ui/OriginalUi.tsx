import { useEffect, useRef } from 'react';
import { Flow } from './flow.ts';
import { buildDefaultPalette, buildGamePalette } from './palettes.ts';
import { attrBufferToRGBA } from '../render/scene.ts';
import { MUTE_KEY } from '../audio/player.ts';
import { createPageAudio } from './page-audio.ts';
import type { PlayCall } from '../audio/types.ts';

const TEXT_PALETTE = buildDefaultPalette();
const GAME_PALETTE = buildGamePalette();
/** a frame longer than this (tab in the background) is clamped so animations do not jump */
const MAX_DT_MS = 100;

/**
 * The whole page: one canvas that shows the game as the original does, nothing else.
 * Keys: everything is typed into the canvas. F or Alt+Enter toggles full screen (F only where
 * the game is not taking text), double-click toggles it too. Tab at the intro starts AI vs AI.
 * Sound: every PLAY goes to the Web Audio player (src/audio); it unlocks on the first key or click,
 * and M mutes when the game is not taking text or an angle/velocity.
 */
export function OriginalUi() {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // the target comes first: the sound's wave shape follows it (qb64 triangle, qbasic square)
    const { target, audio } = createPageAudio(window.location.search); // audio is null without Web Audio
    // default qbasic (real QBasic's look: EGA 8x14 text screens, QBasic font, LINE, CIRCLE, PLAY queue); ?target=qb64 selects QB64
    const flow = new Flow({ target, ...(audio ? { sound: (call: PlayCall, delay: number) => audio.play(call, delay) } : {}) });
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let last = performance.now();
    let raf = 0;
    let h = 0;

    const loop = (now: number): void => {
      flow.advance(Math.min(now - last, MAX_DT_MS));
      last = now;
      if (flow.dirty) {
        flow.dirty = false;
        const f = flow.frame();
        if (canvas.height !== f.buf.height) {
          canvas.height = f.buf.height;
          h = f.buf.height;
          canvas.style.aspectRatio = `640 / ${h}`;
          canvas.style.width = `min(100vw, calc(100vh * 640 / ${h}))`;
        }
        const img = new ImageData(f.buf.width, f.buf.height);
        img.data.set(attrBufferToRGBA(f.buf, f.screen === 'text' ? TEXT_PALETTE : GAME_PALETTE));
        ctx.putImageData(img, 0, 0);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const toggleFullscreen = (): void => {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void boxRef.current?.requestFullscreen();
    };

    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey) return; // leave browser shortcuts alone
      audio?.unlock(); // browsers start audio only after a gesture
      if (e.key.toLowerCase() === MUTE_KEY && !flow.acceptsText && flow.phase !== 'aim') {
        e.preventDefault();
        audio?.toggleMuted();
        return;
      }
      if (e.key === 'Enter' && e.altKey) {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if ((e.key === 'f' || e.key === 'F') && !flow.acceptsText) {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if (flow.key(e.key)) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    const box = boxRef.current!;
    box.addEventListener('dblclick', toggleFullscreen);
    const unlock = (): void => audio?.unlock();
    box.addEventListener('pointerdown', unlock);
    return () => {
      box.removeEventListener('pointerdown', unlock);
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      box.removeEventListener('dblclick', toggleFullscreen);
    };
  }, []);

  return (
    <div
      ref={boxRef}
      style={{ position: 'fixed', inset: 0, background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', cursor: 'none', userSelect: 'none' }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="QBasic Gorillas game screen"
        width={640}
        height={350}
        style={{ width: 'min(100vw, calc(100vh * 640 / 350))', aspectRatio: '640 / 350', imageRendering: 'pixelated', background: '#000' }}
      />
    </div>
  );
}
