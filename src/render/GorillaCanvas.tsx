import { useEffect, useRef, useState, useCallback } from 'react';
import { createGame, step, type GameState, type Move } from '../sim/game.ts';
import { rasterizeScene, attrBufferToRGBA } from './scene.ts';
import { buildGorillaPalette } from './ega-palette.ts';
import { createAccumulator, stepsForElapsed } from './loop.ts';
import { hudTexts, stampHud, type HudText } from './hud.ts';
import { explosionFrames } from './explosion.ts';
import { aimingPlayer } from '../sim/player.ts';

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

/** HUD text elements (names, angle/velocity, score); drawn with the original's 8x14 glyphs by stampHud. */
function hudFor(g: GameState, angle: number, velocity: number): HudText[] {
  return hudTexts(g, {
    player1Name: 'Player 1',
    player2Name: 'Player 2',
    current: g.current,
    angle,
    velocity,
  });
}

interface Props {
  seed: number;
}

/**
 * Canvas renderer. Rasterises the deterministic scene for `seed`, blits it as
 * an ImageData backdrop, then animates a banana throw along the sim path using
 * the fixed-timestep accumulator. Pure sim + palette modules do the real work;
 * this component only owns the canvas and the rAF loop.
 */
export function GorillaCanvas({ seed }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<GameState>(() => createGame({ seed }));
  const [angle, setAngle] = useState(45);
  const [velocity, setVelocity] = useState(55);
  const [status, setStatus] = useState('ready');

  // reset when seed changes
  useEffect(() => {
    setGame(createGame({ seed }));
    setStatus('ready');
  }, [seed]);

  const drawBackdrop = useCallback((g: GameState) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const buf = rasterizeScene(g.cityscape, hudFor(g, angle, velocity));
    const rgba = attrBufferToRGBA(buf, PALETTE);
    const img = toImageData(rgba, buf.width, buf.height);
    ctx.putImageData(img, 0, 0);
  }, [angle, velocity]);

  useEffect(() => {
    drawBackdrop(game);
  }, [game, drawBackdrop]);

  const animateThrow = useCallback((state: GameState, move: Move, onDone: (next: GameState) => void) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const buf = rasterizeScene(state.cityscape);
    const result = step(state, move, buf);
    // HUD goes in after the throw is resolved so its text pixels never take part in collision
    stampHud(buf, hudFor(state, move.angleDeg, move.velocity));
    setStatus(`throwing (player ${state.current})`);

    const path = result.path;
    let acc = createAccumulator();
    let idx = 0;
    let last = performance.now();

    const paint = (uptoIdx: number) => {
      ctx.putImageData(toImageData(attrBufferToRGBA(buf, PALETTE), buf.width, buf.height), 0, 0);
      ctx.fillStyle = '#ffff00';
      for (let i = 0; i < uptoIdx; i++) {
        const p = path[i]!;
        ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 2, 4, 4);
      }
    };

    const playExplosion = (ex: number, ey: number, done: () => void) => {
      const frames = explosionFrames(state.config.height, 1);
      let fi = 0;
      const efr = () => {
        paint(path.length);
        const f = frames[fi]!;
        ctx.strokeStyle = f.expanding ? '#ffaa00' : '#000000';
        ctx.beginPath();
        ctx.arc(ex, ey, Math.max(0.5, f.radius), 0, Math.PI * 2);
        ctx.stroke();
        fi++;
        if (fi < frames.length) setTimeout(() => requestAnimationFrame(efr), 24);
        else done();
      };
      requestAnimationFrame(efr);
    };

    const frame = (now: number) => {
      const elapsed = (now - last) / 1000;
      last = now;
      const { steps, acc: next } = stepsForElapsed(acc, elapsed);
      acc = next;
      idx = Math.min(path.length, idx + steps);
      paint(idx);
      if (idx < path.length) {
        requestAnimationFrame(frame);
      } else {
        const last2 = path[path.length - 1];
        const finish = () => {
          setStatus(`${result.outcome.type}  |  P1 ${result.state.scores[1]} - P2 ${result.state.scores[2]}`);
          onDone(result.state);
        };
        if (result.outcome.type === 'hit' && last2) {
          // carve the crater into a fresh buffer reference for the next scene draw
          playExplosion(last2.x, last2.y, finish);
        } else finish();
      }
    };
    requestAnimationFrame(frame);
  }, []);

  const fire = useCallback(() => {
    animateThrow(game, { angleDeg: angle, velocity }, setGame);
  }, [game, angle, velocity, animateThrow]);

  const watchAI = useCallback(() => {
    const ai = aimingPlayer();
    const playNext = (state: GameState) => {
      if (state.over) {
        setStatus(`GAME OVER — P1 ${state.scores[1]} - P2 ${state.scores[2]}`);
        setGame(state);
        return;
      }
      const move = ai.decide(state);
      animateThrow(state, move, (next) => setTimeout(() => playNext(next), 400));
    };
    playNext(game);
  }, [game, animateThrow]);

  return (
    <div style={{ fontFamily: 'monospace', color: '#ddd' }}>
      <canvas
        ref={canvasRef}
        width={game.config.width}
        height={game.config.height}
        style={{ width: '100%', imageRendering: 'pixelated', border: '1px solid #444', background: '#000' }}
      />
      <div style={{ marginTop: 8, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <label>
          angle{' '}
          <input type="number" value={angle} min={0} max={360} onChange={(e) => setAngle(Number(e.target.value))} style={{ width: 64 }} />
        </label>
        <label>
          velocity{' '}
          <input type="number" value={velocity} min={0} max={200} onChange={(e) => setVelocity(Number(e.target.value))} style={{ width: 64 }} />
        </label>
        <button onClick={fire}>Fire</button>
        <button onClick={watchAI}>Watch AI vs AI</button>
        <span>seed {seed} · wind {game.wind} · {status}</span>
      </div>
    </div>
  );
}



