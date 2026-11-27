import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { DenseAttrBuffer } from '../sim/collision.ts';
import { attrBufferToRGBA } from './scene.ts';
import { buildGorillaPalette } from './ega-palette.ts';
import { applyJournal, copyBuffer, frameTimes, LiveMatch, playTimes, type Playback } from './live-match.ts';
import { createAudioPlayer, MUTE_KEY } from '../audio/player.ts';
import { aimingPlayer } from '../sim/player.ts';
import { clampGetNum, GETNUM_MAX } from '../sim/qb-math.ts';

const PALETTE = buildGorillaPalette();

/**
 * Build an ImageData from an RGBA byte array without hitting the
 * Uint8ClampedArray<ArrayBufferLike> vs ArrayBuffer type mismatch: allocate by
 * dimensions (DOM-owned buffer) then copy the bytes in.
 */
function toImageData(rgba: Uint8ClampedArray, w: number, h: number): ImageData {
  const img = new ImageData(w, h);
  img.data.set(rgba);
  return img;
}

interface Props {
  seed: number;
}

/**
 * Canvas renderer. Every throw is played through the faithful shot layer
 * (LiveMatch -> doShot, the same code `npm run match-frames` runs); the canvas
 * replays the recorded frames on the original's wait schedule, so the banana is drawn
 * and erased each step like the original, with no trail.
 */
export function GorillaCanvas({ seed }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const match = useMemo(() => new LiveMatch(seed), [seed]);
  const [, setTick] = useState(0);
  const [angle, setAngle] = useState(45);
  const [velocity, setVelocity] = useState(55);
  const [status, setStatus] = useState('ready');
  const [busy, setBusy] = useState(false);
  const run = useRef(0); // bumped on seed change so a stale animation stops
  const audio = useMemo(() => createAudioPlayer(), []); // null without Web Audio, so tools and tests stay silent
  const [muted, setMuted] = useState(false);

  // Browsers only start audio after a gesture: unlock on the first key or click; M toggles mute.
  useEffect(() => {
    if (!audio) return;
    const onKey = (e: { key: string; target: unknown }) => {
      audio.unlock();
      const typing = (e.target as { tagName?: string } | null)?.tagName === 'INPUT';
      if (e.key.toLowerCase() === MUTE_KEY && !typing) setMuted(audio.toggleMuted());
    };
    const unlock = () => audio.unlock();
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', unlock);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', unlock);
    };
  }, [audio]);

  const paint = useCallback((buf: DenseAttrBuffer) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(toImageData(attrBufferToRGBA(buf, PALETTE), buf.width, buf.height), 0, 0);
  }, []);

  useEffect(() => {
    run.current++;
    setBusy(false);
    setStatus('ready');
  }, [seed]);

  useEffect(() => {
    if (!busy) paint(match.idleFrame(angle, velocity));
  }, [match, busy, angle, velocity, paint]);

  /** Replay one throw on the original's Rest/PLAY schedule (src/sim/timing.ts); resolves after its trailing wait. */
  const play = useCallback(
    (pb: Playback) =>
      new Promise<void>((resolve) => {
        const id = run.current;
        const disp = copyBuffer(pb.start, new DenseAttrBuffer(640, 350));
        const { at: due, end } = frameTimes(pb);
        audio?.unlock();
        for (const p of playTimes(pb)) audio?.play(p.call, p.start); // sound at the same times as the waits; never alters a frame
        let next = 0; // index of the next frame to show
        let applied = 0; // journal offset applied so far
        const t0 = performance.now();
        const tick = (now: number) => {
          if (id !== run.current) return resolve();
          const el = (now - t0) / 1000;
          let to = next;
          while (to < pb.frames.length && due[to]! <= el) to++;
          if (to > next) {
            const upto = pb.frames[to - 1]!.upto; // a late display skips frames, never changes the end state
            applyJournal(disp, pb.journal, applied, upto);
            applied = upto;
            next = to;
            paint(disp);
          }
          if (next < pb.frames.length || el < end) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      }),
    [paint, audio],
  );

  const throwOnce = useCallback(
    async (a: number, v: number): Promise<void> => {
      const who = match.current;
      setStatus(`throwing (player ${who})`);
      const pb = match.throwShot(a, v);
      await play(pb);
      setStatus(
        pb.hit
          ? `player ${pb.winner} scores  |  P1 ${match.scores[1]} - P2 ${match.scores[2]}${match.over ? '  GAME OVER' : ''}`
          : `miss  |  P1 ${match.scores[1]} - P2 ${match.scores[2]}`,
      );
      setTick((n) => n + 1);
    },
    [match, play],
  );

  const fire = useCallback(async () => {
    if (busy || match.over) return;
    const id = run.current;
    setBusy(true);
    await throwOnce(angle, velocity);
    if (id === run.current) setBusy(false);
  }, [busy, match, angle, velocity, throwOnce]);

  const watchAI = useCallback(async () => {
    if (busy) return;
    const id = run.current;
    setBusy(true);
    const ai = aimingPlayer();
    while (!match.over && id === run.current) {
      await new Promise((r) => setTimeout(r, 0)); // let the browser paint before the search blocks
      const mv = ai.decide(match.view());
      setAngle(mv.angleDeg);
      setVelocity(mv.velocity);
      await throwOnce(mv.angleDeg, mv.velocity);
      await new Promise((r) => setTimeout(r, 400));
    }
    if (id === run.current) setBusy(false);
  }, [busy, match, throwOnce]);

  return (
    <div style={{ fontFamily: 'monospace', color: '#ddd' }}>
      <canvas
        ref={canvasRef}
        width={640}
        height={350}
        style={{ width: '100%', imageRendering: 'pixelated', border: '1px solid #444', background: '#000' }}
      />
      <div style={{ marginTop: 8, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <label>
          angle{' '}
          <input type="number" value={angle} min={0} max={GETNUM_MAX} step={1} onChange={(e) => setAngle(clampGetNum(Number(e.target.value)))} style={{ width: 64 }} />
        </label>
        <label>
          velocity{' '}
          <input type="number" value={velocity} min={0} max={GETNUM_MAX} step={0.5} onChange={(e) => setVelocity(clampGetNum(Number(e.target.value)))} style={{ width: 64 }} />
        </label>
        <button onClick={fire} disabled={busy || match.over}>Fire</button>
        <button onClick={watchAI} disabled={busy || match.over}>Watch AI vs AI</button>
        <span>seed {seed} | round {match.round} | wind {match.wind} | {status}{audio ? ` | sound ${muted ? 'off' : 'on'} (M)` : ''}</span>
      </div>
    </div>
  );
}
