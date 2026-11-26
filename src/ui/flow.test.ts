import { describe, expect, it } from 'vitest';
import { DenseAttrBuffer } from '../sim/collision.ts';
import { LiveMatch } from '../render/live-match.ts';
import { stampText } from '../render/hud.ts';
import { aimingPlayer } from '../sim/player.ts';
import { Flow, drawGameOver, drawIntro } from './flow.ts';
import { TextConsole } from './console.ts';
import { getNumKey, qbVal } from './get-num-local.ts';

/** column (1-based) where `text` starts on a console row, -1 if absent */
function colOf(con: TextConsole, row: number, text: string): number {
  return con.lineAt(row).indexOf(text) + 1;
}

function type(f: Flow, s: string): void {
  for (const ch of s) f.key(ch === '\n' ? 'Enter' : ch);
}

function runUntil(f: Flow, phase: string, stepMs = 50, capMs = 600000): void {
  for (let t = 0; t < capMs && f.phase !== phase; t += stepMs) f.advance(stepMs);
  expect(f.phase).toBe(phase);
}

describe('VAL and GetNum# keys', () => {
  it('VAL reads the leading number', () => {
    expect(qbVal('45abc')).toBe(45);
    expect(qbVal(' 2.5')).toBe(2.5);
    expect(qbVal('.5')).toBe(0.5);
    expect(qbVal('x')).toBe(0);
    expect(qbVal('1d2')).toBe(100);
  });

  it('accepts digits and one dot, backspaces, rejects > 360 on Enter', () => {
    let t = '';
    for (const k of ['4', '5', '.', '.', '5']) t = getNumKey(t, k).text;
    expect(t).toBe('45.5');
    expect(getNumKey(t, 'Backspace').text).toBe('45.');
    expect(getNumKey('', 'Backspace').text).toBe('');
    expect(getNumKey('a', 'x')).toEqual({ text: 'a', done: false });
    expect(getNumKey('361', 'Enter')).toEqual({ text: '', done: false });
    expect(getNumKey('360', 'Enter')).toEqual({ text: '360', done: true });
  });
});

describe('text screens sit where the source LOCATE/PRINTs put them', () => {
  it('Intro (1371-1387): Center rows with Col = 40 - (LEN/2 + .5), CINT', () => {
    const c = new TextConsole();
    drawIntro(c);
    expect(colOf(c, 4, 'Q B a s i c')).toBe(24); // 30 chars: 24.5 -> 24 (round half even)
    expect(colOf(c, 6, 'Copyright')).toBe(22); // 35 chars: 22
    expect(colOf(c, 24, 'Press any key')).toBe(27); // 25 chars
    expect(c.colorAt(4, 24)).toBe(15);
    expect(c.colorAt(6, 22)).toBe(7);
  });

  it('GAME OVER (1803-1811): names at column 30, scores after TAB(50) with PRINT spacing', () => {
    const c = new TextConsole();
    drawGameOver(c, ['Ann', 'Bob'], [2, 10]);
    expect(colOf(c, 8, 'GAME OVER!')).toBe(34);
    expect(colOf(c, 10, 'Score:')).toBe(36);
    expect(c.lineAt(11).slice(29, 33)).toBe('Ann ');
    expect(c.lineAt(11).slice(49, 52)).toBe(' 2 ');
    expect(c.lineAt(12).slice(49, 53)).toBe(' 10 ');
    expect(colOf(c, 24, 'Press any key')).toBe(27);
  });
});

describe('GetInputs -> GorillaIntro choice', () => {
  it('types names, re-asks invalid points and gravity, then shows the V/P menu', () => {
    const f = new Flow({ seed: () => 2024 });
    expect(f.phase).toBe('intro');
    f.key('x');
    expect(f.phase).toBe('name1');
    expect(colOf(f.text, 8, "Name of Player 1 (Default = 'Player 1'): ")).toBe(15);
    type(f, 'Anna\n');
    expect(f.phase).toBe('name2');
    type(f, 'Bo');
    f.key('Backspace');
    type(f, 'ob\n');
    expect(f.text.lineAt(8)).toContain("'Player 1'): Anna");
    expect(f.text.lineAt(10)).toContain("'Player 2'): Bob");
    expect(f.phase).toBe('points');
    type(f, '123\n'); // 3 chars: rejected, asked again
    expect(f.phase).toBe('points');
    expect(f.text.lineAt(12).slice(57)).toBe(' '.repeat(23)); // the 25 spaces from column 56 are cleared
    type(f, '5\n');
    expect(f.phase).toBe('gravity');
    type(f, '0\n'); // not > 0: asked again
    expect(f.phase).toBe('gravity');
    type(f, '\n'); // default 9.8
    expect(f.phase).toBe('choice');
    expect(colOf(f.text, 16, '--------------')).toBe(34);
    expect(colOf(f.text, 18, 'V = View Intro')).toBe(34);
    expect(colOf(f.text, 19, 'P = Play Game')).toBe(34);
    expect(colOf(f.text, 21, 'Your Choice?')).toBe(35);
  });

  it('F is not a shortcut while text is typed, and the screen kinds switch', () => {
    const f = new Flow({ seed: () => 2024 });
    expect(f.acceptsText).toBe(false);
    f.key('x');
    expect(f.acceptsText).toBe(true);
    expect(f.screen).toBe('text');
  });
});

describe('in-canvas play to GAME OVER and back', () => {
  it('typed angle/velocity drive LiveMatch; GAME OVER, then y returns to GetInputs, n to the intro', () => {
    const seed = 2024;
    const f = new Flow({ seed: () => seed });
    type(f, 'x\n\n1\n\n'); // intro, default names, 1 round, default gravity
    expect(f.phase).toBe('choice');
    f.key('p');
    expect(f.phase).toBe('aim');
    expect(f.screen).toBe('game');

    // the same match in parallel, to get moves that hit
    const twin = new LiveMatch(seed, { rounds: 1 });
    const ai = aimingPlayer();
    for (let i = 0; i < 30 && f.phase !== 'sleep' && !twin.over; i++) {
      const mv = ai.decide(twin.view());
      type(f, `${mv.angleDeg}\n${Math.round(mv.velocity)}\n`);
      expect(f.phase).toBe('fly');
      twin.throwShot(mv.angleDeg, Math.round(mv.velocity));
      if (!twin.over) runUntil(f, 'aim');
    }
    expect(twin.over).toBe(true);
    runUntil(f, 'gameover');
    expect(f.text.lineAt(8)).toContain('GAME OVER!');
    expect(f.text.lineAt(11).slice(29, 38)).toBe('Player 1 ');
    f.key('x');
    expect(f.phase).toBe('again');
    expect(colOf(f.text, 11, 'Would you like to play again?')).toBe(24);
    expect(f.text.colorAt(11, 24)).toBe(5);
    f.key('y');
    expect(f.phase).toBe('name1');
    f.key('Enter');
    f.key('Enter');
    f.key('Enter');
    f.key('Enter');
    f.key('x');
    f.key('p');
    expect(f.phase).toBe('aim');
  }, 120000);

  it('echoes the typed prompt in the canvas at column 1 (player 1) with the original text', () => {
    const f = new Flow({ seed: () => 2024 });
    type(f, 'x\n\n1\n\np');
    type(f, '4');
    const expected = new DenseAttrBuffer(640, 350);
    stampText(expected, 2, 1, 'Angle:');
    stampText(expected, 2, 8, '4_    ');
    const got = f.frame().buf;
    for (let y = 14; y < 28; y++) for (let x = 0; x < 8 * 14; x++) expect(got.attrAt(x, y)).toBe(expected.attrAt(x, y));
  });

  it('a View Intro run ends in the game', () => {
    const f = new Flow({ seed: () => 2024 });
    type(f, 'x\n\n1\n\nv');
    expect(f.phase).toBe('view');
    runUntil(f, 'aim', 10);
  });
});

describe('AI vs AI (Tab at the intro)', () => {
  it('plays the match without keys and returns to the intro afterwards', () => {
    const f = new Flow({ seed: () => 2024 });
    f.key('Tab');
    expect(f.phase).toBe('aim');
    runUntil(f, 'gameover');
    f.key('x');
    expect(f.phase).toBe('intro');
  }, 240000);
});
