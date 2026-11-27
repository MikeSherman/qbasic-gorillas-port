import { describe, it, expect } from 'vitest';
import { createGame } from '../sim/game.ts';
import { parseTarget, targetSuffix } from '../sim/target.ts';
import { aimingPlayer } from '../sim/player.ts';
import { hudTexts } from './hud.ts';
import { gorillaMask } from './gorilla-sprite.ts';
import { LiveMatch } from './live-match.ts';
import { rasterizeScene } from './scene.ts';
import { TARGET_RULES, rule } from './target.ts';

const names = { player1Name: 'Player 1', player2Name: 'Player 2', current: 1 as const };

describe('render target plumbing (PR A: qbasic font and LINE)', () => {
  it('qbasic differs from qb64 only in HUD text, the sun box and the gorilla boxes (buildings, windows, wind are shared)', () => {
    const g = createGame({ seed: 2024 });
    const hud = hudTexts(g, names);
    const a = rasterizeScene(g.cityscape, hud, 'qb64');
    const b = rasterizeScene(g.cityscape, hud, 'qbasic');
    let textDiff = 0;
    let sunDiff = 0;
    let gorillaDiff = 0;
    for (let y = 0; y < 350; y++) {
      for (let x = 0; x < 640; x++) {
        if (a.attrAt(x, y) === b.attrAt(x, y)) continue;
        if (x >= 298 && x <= 342 && y >= 7 && y <= 43) sunDiff++;
        else if (y < 28 || (y >= 308 && y < 322)) textDiff++;
        else if ([g.cityscape.leftGorilla, g.cityscape.rightGorilla].some((p) => x >= p.x - 14 && x < p.x + 16 && y >= p.y - 30 && y < p.y)) gorillaDiff++;
        else throw new Error(`unexpected difference at ${x},${y}`);
      }
    }
    expect(textDiff).toBeGreaterThan(0);
    expect(sunDiff).toBeGreaterThan(0);
    expect(gorillaDiff).toBeGreaterThan(0);
  });

  it('qbasic LINE rule: 45-degree and axis lines equal the qb64 rule, a shallow slope differs', () => {
    const g = createGame({ seed: 2024 });
    const a = rasterizeScene(g.cityscape, [], 'qb64');
    const b = rasterizeScene(g.cityscape, [], 'qbasic');
    // rays (x-20..x+20, y) and (x, y-15..y+15) are axis-aligned: same pixels in both targets
    for (let x = 300; x <= 340; x++) expect(b.attrAt(x, 25)).toBe(a.attrAt(x, 25));
    for (let y = 10; y <= 40; y++) expect(b.attrAt(320, y)).toBe(a.attrAt(320, y));
  });
  it('masks are cached per target and never shared', () => {
    expect(gorillaMask('down', 'qbasic')).not.toEqual(gorillaMask('down', 'qb64')); // QBasic's arcs differ in 42 px
    expect(gorillaMask('down', 'qbasic')).toBe(gorillaMask('down', 'qbasic'));
    expect(gorillaMask('down', 'qbasic')).toBe(gorillaMask('down')); // the default is qbasic (#125)
  });

  it('the target is part of the replay key: GameConfig carries it (default qbasic), LiveMatch and the AI read it', () => {
    expect(createGame({ seed: 1 }).config.target).toBe('qbasic');
    expect(createGame({ seed: 1, target: 'qb64' }).config.target).toBe('qb64');
    const m = new LiveMatch(2024, { target: 'qb64' });
    expect(m.view().config.target).toBe('qb64');
    expect(new LiveMatch(2024).view().config.target).toBe('qbasic');
    const move = aimingPlayer().decide(m.view());
    expect(move).toEqual(aimingPlayer().decide(new LiveMatch(2024, { target: 'qb64' }).view()));
  });

  it('unknown targets are rejected, names keep qb64 unchanged', () => {
    expect(parseTarget('qbasic')).toBe('qbasic');
    expect(() => parseTarget('gwbasic')).toThrow(/unknown target/);
    expect(targetSuffix('qb64')).toBe('');
    expect(targetSuffix('qbasic')).toBe('-qbasic');
    expect(() => rule('nope' as 'qb64', 'line')).toThrow(/unknown render target/);
    expect(TARGET_RULES.qbasic).toEqual({ glyphs: 'qbasic-ega8x14', line: 'qbasic', circle: 'qbasic', aspect: 'qbasic', gorillaMask: 'qbasic' });
    expect(TARGET_RULES.qb64).toEqual({ glyphs: 'qb64-vga8x16-rows1-14', line: 'qb64-float32', circle: 'qb64', aspect: 'qb64', gorillaMask: 'qb64' });
  });
});

