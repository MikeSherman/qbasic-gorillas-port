/**
 * Plays a full-game script (e2e/games.ts) through the page's own Flow, headless, the way OriginalUi drives it:
 * keys go to Flow.key, time goes to Flow.advance in 16 ms steps, and after each step a dirty Flow is painted
 * (Flow.frame() as RGBA with the text or game palette, as OriginalUi paints it). Every round reads the fixed
 * clock through timerSeed, as the page does. The result is what the browser test expects on the canvas.
 *
 * Needs TZ=UTC: timerSeed reads local hours, and the browser context runs with timezoneId 'UTC'.
 */
import { createHash } from 'node:crypto';
import { Flow, type Frame } from '../src/ui/flow.ts';
import { timerSeed } from '../src/sim/game.ts';
import { attrBufferToRGBA } from '../src/render/scene.ts';
import { buildDefaultPalette, buildGamePalette } from '../src/ui/palettes.ts';
import type { RenderTarget } from '../src/sim/target.ts';
import { SCREEN_SLACK_MS, STEP_MS, type Segment, type Step } from './games.ts';

const TEXT_PALETTE = buildDefaultPalette();
const GAME_PALETTE = buildGamePalette();
/** a flight or an AI round longer than this (page time) is a bug in the script, not a long throw */
const MAX_SEGMENT_MS = 120_000;

/** sha256 hex of the RGBA OriginalUi puts on the canvas for this frame */
export function frameHash(f: Frame): string {
  return createHash('sha256')
    .update(attrBufferToRGBA(f.buf, f.screen === 'text' ? TEXT_PALETTE : GAME_PALETTE))
    .digest('hex');
}

export function playScript(steps: readonly Step[], target: RenderTarget): Segment[] {
  if (process.env.TZ !== 'UTC') throw new Error('run with TZ=UTC (the browser context uses timezoneId UTC)');
  let now: number | undefined;
  /** the last board frame Flow played, and how many rounds have ended in a hit */
  let shown = '';
  let hits = 0;
  const flow = new Flow({
    target,
    roundSeed: () => {
      if (now === undefined) throw new Error('a round started before the script set the clock');
      return timerSeed(new Date(now), target);
    },
    onFrame: ({ round, throwNo, name }) => {
      if (name === 'final') hits++;
      shown = name === 'open' || name === 'final' ? `r${round}-${name}` : `r${round}-t${throwNo}-${name}`;
    },
  });
  const phase = (): string => flow.phase; // not narrowed by the checks below (keys change it)
  let canvas: { name: string; hash: string } | undefined;
  /** one animation frame: advance, then paint if anything changed (OriginalUi's loop) */
  const step = (): { name: string; hash: string } => {
    flow.advance(STEP_MS);
    if (flow.dirty) {
      flow.dirty = false;
      // the phase, and on the game screen the last board frame Flow played (tools/oracle/FRAMES.md names)
      canvas = { name: flow.screen === 'game' && shown ? `${flow.phase} ${shown}` : flow.phase, hash: frameHash(flow.frame()) };
    }
    return canvas!;
  };
  /** steps until `done`, keeping each new picture; the picture of the step that made `done` true is kept too */
  const record = (done: (elapsed: number) => boolean): { name: string; hash: string }[] => {
    const out: { name: string; hash: string }[] = [];
    for (let t = 0; t < MAX_SEGMENT_MS; t += STEP_MS) {
      const p = step();
      if (out[out.length - 1]?.hash !== p.hash) out.push({ ...p });
      if (done(t + STEP_MS)) return out;
    }
    throw new Error(`segment longer than ${MAX_SEGMENT_MS} ms of page time`);
  };

  const segments: Segment[] = [];
  for (const s of steps) {
    switch (s.do) {
      case 'keys':
        for (const k of s.keys) flow.key(k);
        break;
      case 'clock':
        now = s.ms;
        break;
      case 'screen':
        segments.push({ label: s.label, kind: 'screen', pictures: record((t) => t >= s.ms + SCREEN_SLACK_MS) });
        break;
      case 'throw': {
        if (flow.phase !== 'aim') throw new Error(`${s.label}: the flow is in ${flow.phase}, not at the Angle prompt`);
        for (const k of [...String(s.angle), 'Enter', ...String(s.velocity), 'Enter']) flow.key(k);
        if (phase() !== 'fly') throw new Error(`${s.label}: the throw did not start`);
        const before = hits;
        // the flight and the hit's hold (SLEEP 1); the step that leaves them paints the next screen
        const pics = record(() => flow.phase !== 'fly' && flow.phase !== 'sleep');
        const next = pics.pop()!;
        const ended = hits > before ? (flow.matchOver ? 'match' : 'round') : undefined;
        if (ended !== s.ends) throw new Error(`${s.label}: the throw ends ${ended ?? 'nothing'}, the script says ${s.ends ?? 'nothing'}`);
        segments.push({ label: s.label, kind: 'throw', pictures: pics, next });
        break;
      }
      case 'ai': {
        if (flow.phase !== 'aim') throw new Error(`${s.label}: Tab did not start the AI match`);
        // the round's hit ends in the sleep phase (SLEEP 1), holding the final picture
        segments.push({ label: s.label, kind: 'ai', pictures: record(() => flow.phase === 'sleep') });
        break;
      }
    }
  }
  return segments;
}
