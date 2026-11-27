import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import type { DenseAttrBuffer } from '../sim/collision.ts';
import { createGame } from '../sim/game.ts';
import { parseTarget, targetSuffix } from '../sim/target.ts';
import { doShot, type GorillaBox } from '../sim/play-shot.ts';
import { aimingPlayer } from '../sim/player.ts';
import { hudTexts } from './hud.ts';
import { gorillaMask } from './gorilla-sprite.ts';
import { LiveMatch } from './live-match.ts';
import { rasterizeScene } from './scene.ts';
import { TARGET_RULES, rule } from './target.ts';

function digest(buf: DenseAttrBuffer): string {
  const a = new Uint8Array(640 * 350);
  for (let y = 0; y < 350; y++) for (let x = 0; x < 640; x++) a[y * 640 + x] = buf.attrAt(x, y);
  return createHash('sha256').update(a).digest('hex');
}

const names = { player1Name: 'Player 1', player2Name: 'Player 2', current: 1 as const };

describe('render target plumbing (PR 0: qbasic == qb64)', () => {
  it('both targets rasterize the same scene identically', () => {
    for (const seed of [2024, 7, 42]) {
      const g = createGame({ seed });
      const hud = hudTexts(g, names);
      const a = rasterizeScene(g.cityscape, hud, 'qb64');
      const b = rasterizeScene(g.cityscape, hud, 'qbasic');
      for (let y = 0; y < 350; y++) for (let x = 0; x < 640; x++) expect(b.attrAt(x, y)).toBe(a.attrAt(x, y));
    }
  });

  it('a shot (explosion, gorilla hit, dance) plays identically on both targets', () => {
    const g = createGame({ seed: 2024 });
    const c = g.cityscape;
    const gorillas: [GorillaBox, GorillaBox] = [
      { x: c.leftGorilla.x - 14, y: c.leftGorilla.y - 30 },
      { x: c.rightGorilla.x - 14, y: c.rightGorilla.y - 30 },
    ];
    for (const [angle, velocity] of [[45, 60], [60, 85], [30, 95]] as const) {
      const frames = (t: 'qb64' | 'qbasic'): string[] => {
        const buf = rasterizeScene(c, hudTexts(g, names), t);
        const out: string[] = [];
        doShot(buf, { player: 1, angle, velocity, wind: g.wind, gorillas, target: t }, () => out.push(digest(buf)));
        return out;
      };
      expect(frames('qbasic')).toEqual(frames('qb64'));
    }
  });

  it('masks are cached per target and never shared', () => {
    expect(gorillaMask('down', 'qbasic')).toEqual(gorillaMask('down', 'qb64'));
    expect(gorillaMask('down', 'qbasic')).not.toBe(gorillaMask('down', 'qb64'));
    expect(gorillaMask('down', 'qb64')).toBe(gorillaMask('down'));
  });

  it('the target is part of the replay key: GameConfig carries it, LiveMatch and the AI read it', () => {
    expect(createGame({ seed: 1 }).config.target).toBe('qb64');
    expect(createGame({ seed: 1, target: 'qbasic' }).config.target).toBe('qbasic');
    const m = new LiveMatch(2024, { target: 'qbasic' });
    expect(m.view().config.target).toBe('qbasic');
    expect(new LiveMatch(2024).view().config.target).toBe('qb64');
    const move = aimingPlayer().decide(m.view());
    expect(move).toEqual(aimingPlayer().decide(new LiveMatch(2024).view()));
  });

  it('unknown targets are rejected, names keep qb64 unchanged', () => {
    expect(parseTarget('qbasic')).toBe('qbasic');
    expect(() => parseTarget('gwbasic')).toThrow(/unknown target/);
    expect(targetSuffix('qb64')).toBe('');
    expect(targetSuffix('qbasic')).toBe('-qbasic');
    expect(() => rule('nope' as 'qb64', 'line')).toThrow(/unknown render target/);
    expect(TARGET_RULES.qbasic).toEqual(TARGET_RULES.qb64);
  });
});

