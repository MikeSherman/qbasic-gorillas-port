/**
 * 'qbasic' target gate: ratchet against the real-QBasic frames (DOSBox-X, pinned conf).
 * Not a 0 px gate: until PRs A (font, LINE), B (circles) and C (arcs) land the port's qbasic
 * target draws what qb64 draws, so QBasic differs on every frame. The gate only fails when
 * something gets WORSE; improving a number means lowering it here (and in dos-ratchet.json).
 * The hashes depend on the DOS capture being repeatable (checked by the QBasic probe chat).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame } from '../sim/game.ts';
import { hudTexts } from '../render/hud.ts';
import { rasterizeScene } from '../render/scene.ts';
import { parseMoveFile, runMatch } from './match-frames.ts';
import { hashesBanEvery } from './oracle-hashes.ts';
import { DOS_MATCHES, RATCHET_PATH, kindOf, residualAll, type KindCount } from './dos-ratchet.ts';
import { loadCrop, SCREEN_W, type LoadedCrop } from './dos-crops.ts';

describe('kindOf', () => {
  it('maps frame names to kinds', () => {
    expect(kindOf('r1-open')).toBe('open');
    expect(kindOf('r1-t2-ban-003')).toBe('ban');
    expect(kindOf('r1-t1-exp-e07')).toBe('exp-e');
    expect(kindOf('r2-t1-gx1-05')).toBe('gx1');
    expect(kindOf('r1-t3-dance-2L')).toBe('dance');
    expect(kindOf('r1-t1-gx-end')).toBe('gx-end');
  });
});

describe('qbasic ratchet (frame hashes vs real QBasic, per frame kind)', () => {
  it('no frame kind gets worse than the baseline', { timeout: 300_000 }, () => {
    const base = JSON.parse(readFileSync(RATCHET_PATH(), 'utf8')) as Record<string, KindCount>;
    const now = residualAll(DOS_MATCHES);
    for (const kind of new Set([...Object.keys(base), ...Object.keys(now)])) {
      const b = base[kind] ?? { frames: 0, differing: 0 };
      const n = now[kind] ?? { frames: 0, differing: 0 };
      // a new or vanished kind is a change in what is compared: regenerate the baseline deliberately
      expect({ kind, frames: n.frames }).toEqual({ kind, frames: b.frames });
      expect(n.differing, `${kind}: ${n.differing} differing frames, baseline ${b.differing}`).toBeLessThanOrEqual(b.differing);
    }
  });

  it('every dos fixture carries the pinned-capture header', () => {
    for (const m of DOS_MATCHES) {
      const text = readFileSync(`${process.cwd()}/src/demo/__fixtures__/dos-${m}.hashes`, 'utf8');
      expect(text).toMatch(/^# dos frame hashes .* qbasic 1\.1 .* dosbox-x 2026\.10\.01 conf docs\/dos\/dosbox-x\.pinned\.conf/);
      expect(hashesBanEvery(text, m)).toBeGreaterThan(0);
    }
  });
});

/** Differing pixels of the port frame inside a crop's box. */
function cropDiff(c: LoadedCrop, frame: Uint8Array): number {
  let d = 0;
  for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) if (frame[(c.y + j) * SCREEN_W + c.x + i] !== c.px[j * c.w + i]) d++;
  return d;
}

function flat(buf: { attrAt(x: number, y: number): number }): Uint8Array {
  const a = new Uint8Array(SCREEN_W * 350);
  for (let y = 0; y < 350; y++) for (let x = 0; x < SCREEN_W; x++) a[y * SCREEN_W + x] = buf.attrAt(x, y);
  return a;
}

// Differing pixels per crop (qbasic target vs the real-QBasic crop). PR 0: hud 94, score 102, sun 56, gorilla 42, ring 8.
// PR A (font + LINE): hud, score, score2 are 0; sun is the body circle only (rays are exact); circles and arcs come in PR B and C.
// Lower these as B and C land.
const CROP_BASELINE: Record<string, number> = { hud: 0, score: 0, score2: 0, sun: 16, sunshock: 16, sunreset: 16, gorilla: 42, ring: 8 };

describe('qbasic ratchet (RLE crops of the DOS frames, pixels)', () => {
  const portFrames = new Map<string, Uint8Array>();
  const portFrame = (match: string, frame: string): Uint8Array => {
    const key = `${match}/${frame}`;
    if (portFrames.has(key)) return portFrames.get(key)!;
    if (match === 'open_2024') {
      const game = createGame({ seed: 2024, target: 'qbasic' });
      portFrames.set(key, flat(rasterizeScene(game.cityscape, hudTexts(game, { player1Name: 'Player 1', player2Name: 'Player 2', current: 1 }), 'qbasic')));
    } else {
      const text = readFileSync(`${process.cwd()}/src/demo/__fixtures__/dos-${match}.hashes`, 'utf8');
      runMatch(parseMoveFile(readFileSync(`${process.cwd()}/tools/oracle/matches/${match}.txt`, 'utf8')), (name, attrs) => {
        portFrames.set(`${match}/${name}`, attrs);
      }, { banEvery: hashesBanEvery(text), target: 'qbasic' });
    }
    return portFrames.get(key)!;
  };
  for (const name of Object.keys(CROP_BASELINE)) {
    it(`${name}: not worse than baseline`, () => {
      const c = loadCrop(name);
      const d = cropDiff(c, portFrame(c.match, c.frame));
      expect(d, `${name}: ${d} px differ`).toBeLessThanOrEqual(CROP_BASELINE[name]!);
    });
  }
});