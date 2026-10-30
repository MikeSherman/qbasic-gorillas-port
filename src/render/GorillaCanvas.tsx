import { useEffect, useRef, useState, useCallback } from 'react';
import { createGame, step, type GameState, type Move } from '../sim/game.ts';
import { rasterizeScene, attrBufferToRGBA } from './scene.ts';
import { buildGorillaPalette } from './ega-palette.ts';
import { createAccumulator, stepsForElapsed } from './loop.ts';
import { hudTexts, cellToPixel, TEXT_COLS, type HudText } from './hud.ts';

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

/** Draw the HUD text elements (names, angle/velocity, score) over the scene. */
function drawHud(
  ctx: CanvasRenderingContext2D,
  g: GameState,
  angle: number,
  velocity: number,
): void {
  const texts: HudText[] = hudTexts(g, {
    player1Name: 'Player 1',
    player2Name: 'Player 2',
    current: g.current,
    angle,
    velocity,
  });
  ctx.save();
  ctx.font = '12px monospace';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffffff';
  const chW = g.config.width / TEXT_COLS;
  for (const t of texts) {
    const px = cellToPixel(t.row, t.col, g.config.width, g.config.height);
    if (t.align === 'center') {
      ctx.textAlign = 'center';
      ctx.fillText(t.text, g.config.width / 2, px.y);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(t.text, t.col === 1 ? 2 : px.x - chW, px.y);
    }
  }
  ctx.restore();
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
    const buf = rasterizeScene(g.cityscape);
    const rgba = attrBufferToRGBA(buf, PALETTE);
    const img = toImageData(rgba, buf.width, buf.height);
    ctx.putImageData(img, 0, 0);
    drawHud(ctx, g, angle, velocity);
  }, [angle, velocity]);

  useEffect(() => {
    drawBackdrop(game);
  }, [game, drawBackdrop]);

  const fire = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const buf = rasterizeScene(game.cityscape);
    const move: Move = { angleDeg: angle, velocity };
    const result = step(game, move, buf);
    setStatus(`throwing (player ${game.current})`);

    // Animate the banana along result.path at the fixed cadence.
    const path = result.path;
    let acc = createAccumulator();
    let idx = 0;
    let last = performance.now();

    // repaint backdrop first
    const rgba = attrBufferToRGBA(buf, PALETTE);
    ctx.putImageData(toImageData(rgba, buf.width, buf.height), 0, 0);

    const frame = (now: number) => {
      const elapsed = (now - last) / 1000;
      last = now;
      const { steps, acc: next } = stepsForElapsed(acc, elapsed);
      acc = next;
      idx = Math.min(path.length, idx + steps);

      // redraw backdrop + banana trail up to idx
      ctx.putImageData(toImageData(attrBufferToRGBA(buf, PALETTE), buf.width, buf.height), 0, 0);
      ctx.fillStyle = '#ffff00';
      for (let i = 0; i < idx; i++) {
        const p = path[i]!;
        ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 2, 4, 4);
      }

      if (idx < path.length) {
        requestAnimationFrame(frame);
      } else {
        setStatus(`outcome: ${result.outcome.type}  |  P1 ${result.state.scores[1]} - P2 ${result.state.scores[2]}`);
        setGame(result.state);
      }
    };
    requestAnimationFrame(frame);
  }, [game, angle, velocity]);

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
        <span>seed {seed} · wind {game.wind} · {status}</span>
      </div>
    </div>
  );
}



