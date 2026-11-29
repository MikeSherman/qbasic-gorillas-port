import { describe, expect, it, vi } from 'vitest';
import { DenseAttrBuffer } from '../sim/collision.ts';
import { LiveMatch } from '../render/live-match.ts';
import { stampText } from '../render/hud.ts';
import { aimingPlayer } from '../sim/player.ts';
import { timerSeed } from '../sim/game.ts';
import { Flow, drawGameOver, drawIntro } from './flow.ts';
import { TextConsole } from './console.ts';
import { qbVal } from './qb-val.ts';
import { newPlayState, WaitAccumulator } from '../sim/timing.ts';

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

describe('VAL for INPUT', () => {
  it('VAL reads the leading number', () => {
    expect(qbVal('45abc')).toBe(45);
    expect(qbVal(' 2.5')).toBe(2.5);
    expect(qbVal('.5')).toBe(0.5);
    expect(qbVal('x')).toBe(0);
    expect(qbVal('1d2')).toBe(100);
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
    for (const k of ['Y', 'N', 'q', 'Enter']) f.key(k); // the original's INKEY$ = "y" / "n" ignores upper case and everything else
    expect(f.phase).toBe('again');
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

describe('wired to the sim APIs (names, rounds, gravity, game-over data, timer seed)', () => {
  const matchOf = (f: Flow): LiveMatch => (f as unknown as { match: LiveMatch }).match;

  it('names, rounds and gravity typed at the prompts land in the game config and the HUD', () => {
    const f = new Flow({ seed: () => 2024 });
    type(f, 'xAlexandria the Great\n\n2\n5\np');
    const cfg = matchOf(f).view().config;
    expect([cfg.player1Name, cfg.player2Name, cfg.rounds, cfg.gravity]).toEqual(['Alexandria', 'Player 2', 2, 5]);
    const expected = new DenseAttrBuffer(640, 350);
    stampText(expected, 1, 1, 'Alexandria'); // LOCATE 1, 1: PRINT Player1$
    const got = f.frame().buf;
    for (let y = 0; y < 14; y++) for (let x = 0; x < 8 * 10; x++) expect(got.attrAt(x, y), `${x},${y}`).toBe(expected.attrAt(x, y));
  });

  it('non-default gravity changes the flight and the AI sees it', () => {
    const at = (gravity: number): { x: number; y: number } => {
      const m = new LiveMatch(2024, { gravity });
      const pb = m.throwShot(45, 50);
      return pb.frames.length > 0 ? { x: m.view().config.gravity, y: pb.frames.length } : { x: 0, y: 0 };
    };
    expect(at(5).x).toBe(5);
    expect(at(5).y).not.toBe(at(20).y); // different flight length
  });

  it('the typed number of rounds is played and GAME OVER shows the real names and scores', () => {
    const f = new Flow({ seed: () => 2024 });
    type(f, 'xAlexandria the Great\nZed\n2\n\np');
    expect(matchOf(f).view().config.rounds).toBe(2);
    for (let i = 0; i < 20 && f.phase === 'aim'; i++) {
      type(f, '45\n0\n'); // velocity 0 drops the banana at the thrower: self-hit, the opponent scores
      const busy = (): boolean => f.phase === 'fly' || f.phase === 'sleep';
      for (let t = 0; t < 600000 && busy(); t += 50) f.advance(50);
    }
    expect(f.phase).toBe('gameover');
    const m = matchOf(f);
    expect(m.round).toBe(2); // exactly the typed number of rounds
    expect(m.scores[1] + m.scores[2]).toBe(2);
    expect(f.text.lineAt(11).slice(29, 41)).toBe('Alexandria  ');
    expect(f.text.lineAt(12).slice(29, 33)).toBe('Zed ');
    expect(f.text.lineAt(11).slice(49, 52)).toBe(` ${m.scores[1]} `);
    expect(f.text.lineAt(12).slice(49, 52)).toBe(` ${m.scores[2]} `);
  }, 120000);

  it('typed decimal velocity is rounded half to even like QB64 (56.5 plays as 56, 55.5 as 56); 99999 is cleared and asked again (GetNum# 360 rule)', () => {
    const play = (vel: string): string => {
      const f = new Flow({ seed: () => 2024 });
      type(f, 'x\n\n1\n\np');
      type(f, `45\n${vel}\n`);
      for (let t = 0; t < 600000 && (f.phase === 'fly' || f.phase === 'sleep'); t += 50) f.advance(50);
      return JSON.stringify([...matchOf(f).buf.journal]);
    };
    expect(play('56.5')).toBe(play('56'));
    expect(play('55.5')).toBe(play('56'));
    expect(play('56.5')).not.toBe(play('57'));
    const f = new Flow({ seed: () => 2024 });
    type(f, 'x\n\n1\n\np');
    type(f, '45\n99999\n');
    expect(f.phase).toBe('aim'); // no throw, no crash
    expect(matchOf(f).view().scores).toEqual({ 1: 0, 2: 0 });
  });

  it('GetNum# range: an angle or velocity above 360 is cleared and asked again (GORILLA.BAS 1133-1137), 360 is accepted', () => {
    const play = (keys: string): string => {
      const f = new Flow({ seed: () => 2024 });
      type(f, 'x\n\n1\n\np');
      type(f, keys);
      for (let t = 0; t < 600000 && (f.phase === 'fly' || f.phase === 'sleep'); t += 50) f.advance(50);
      return JSON.stringify([...matchOf(f).buf.journal]);
    };
    expect(play('361\n45\n56\n')).toBe(play('45\n56\n'));
    expect(play('45\n361\n56\n')).toBe(play('45\n56\n'));
    expect(play('999\n45\n1000\n56\n')).toBe(play('45\n56\n'));
    const f = new Flow({ seed: () => 2024 });
    type(f, 'x\n\n1\n\np');
    type(f, '361\n');
    expect(f.phase).toBe('aim'); // still waiting for an angle
    expect(matchOf(f).view().scores).toEqual({ 1: 0, 2: 0 });
    expect(play('360\n56\n')).not.toBe(play('45\n56\n')); // 360 itself is a valid angle
  }, 120000);

  it('the timer seed is a QB64 TIMER value: a 1/18.2 s tick stored as a SINGLE', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 0, 1, 2, 57, 9, 66));
      const f = new Flow({ target: 'qb64' });
      type(f, 'x\n\n1\n\np');
      const lm = new LiveMatch(0, { rounds: 1, target: 'qb64', roundSeed: () => timerSeed(new Date(), 'qb64') });
      expect(JSON.stringify(matchOf(f).view().cityscape)).toBe(JSON.stringify(lm.view().cityscape));
      expect(Math.fround(timerSeed(new Date(), 'qb64'))).toBe(timerSeed(new Date(), 'qb64'));
      expect(timerSeed(new Date(), 'qb64')).toBe(10629.06640625); // the value the oracle's t_timer_seed match uses
    } finally {
      vi.useRealTimers();
    }
  });

  it('under qbasic the timer seed is the DOS time in hundredths (issue #139)', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 0, 1, 2, 57, 9, 66));
      const f = new Flow({ target: 'qbasic' });
      type(f, 'x\n\n1\n\np');
      const lm = new LiveMatch(0, { rounds: 1, target: 'qbasic', roundSeed: () => timerSeed(new Date(), 'qbasic') });
      expect(JSON.stringify(matchOf(f).view().cityscape)).toBe(JSON.stringify(lm.view().cityscape));
      expect(timerSeed(new Date(), 'qbasic')).toBe(Math.fround(10629.05));
    } finally {
      vi.useRealTimers();
    }
  });

  it('the real game seeds from the clock (timerSeed); an injected seed stays reproducible', () => {
    const level = (f: Flow): string => JSON.stringify(matchOf(f).view().cityscape);
    const start = (opts?: ConstructorParameters<typeof Flow>[0]): Flow => {
      const f = new Flow(opts);
      type(f, 'x\n\n1\n\np');
      return f;
    };
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 0, 1, 1, 2, 3, 500));
      const a = level(start());
      const a2 = level(start());
      vi.setSystemTime(new Date(2026, 0, 1, 1, 2, 4, 500));
      const b = level(start());
      expect(a2).toBe(a); // same clock, same level
      expect(b).not.toBe(a); // another second, another level
      const s1 = level(start({ seed: () => 2024 }));
      vi.setSystemTime(new Date(2026, 0, 1, 9, 9, 9));
      expect(level(start({ seed: () => 2024 }))).toBe(s1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('sound sink (PLAY 1391, 1289-1339, then the game tunes)', () => {
  it('Intro, GorillaIntro and a throw reach the sink in source order; state carries T160 into the game', () => {
    const calls: { n: number; bg: boolean; delay: number }[] = [];
    const f = new Flow({ seed: () => 2024, sound: (c, delay) => calls.push({ n: c.events.length, bg: c.background, delay }) });
    expect(calls).toEqual([{ n: 9, bg: true, delay: 0 }]); // MBT160O1L8CDEDCDL4ECC
    type(f, 'x\n\n\n\n'); // default names, points and gravity
    f.key('v');
    runUntil(f, 'aim');
    // 4 pose tunes then 8 dance tunes, all background: MB from 1391 persists (audio.cpp:904 static mb)
    expect(calls.slice(1).map((c) => c.bg)).toEqual(Array(12).fill(true));
    expect(calls[5]!.n).toBe(7);
    type(f, '45\n55\n');
    const thr = calls[13]!;
    expect(thr).toMatchObject({ n: 4, bg: true, delay: 0 }); // throw sound, 1873
  }, 60000);

  it('without a sink the flow is unchanged (same frames)', () => {
    const run = (sound?: () => void): string => {
      const f = new Flow({ seed: () => 7, ...(sound ? { sound } : {}) });
      type(f, 'x\n\n\n\np');
      type(f, '45\n55\n');
      runUntil(f, 'aim');
      const b = f.frame().buf;
      let s = '';
      for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) s += b.attrAt(x, y).toString(16);
      return s;
    };
    expect(run(() => {})).toBe(run());
  }, 60000);
});

describe('render target (qb64 | qbasic) in the UI', () => {
  it('qb64 text screens are 640x400 (8x16), qbasic text screens are 640x350 with the EGA 8x14 font', () => {
    const a = new TextConsole('qb64');
    const b = new TextConsole('qbasic');
    for (const c of [a, b]) {
      c.locate(1, 1);
      c.print('Player 1');
    }
    expect(a.render().height).toBe(400);
    expect(b.render().height).toBe(350);
    expect(new TextConsole().render().height).toBe(350); // default target is qbasic (#125)
    // the 'P' of the qbasic screen is QBasic's glyph, not QB64's
    const rows = (con: TextConsole, h: number): string => {
      const buf = con.render();
      let s = '';
      for (let y = 0; y < h; y++) for (let x = 0; x < 8; x++) s += buf.attrAt(x, y) ? '1' : '0';
      return s;
    };
    expect(rows(b, 14)).not.toBe(rows(a, 14).slice(0, 14 * 8));
  });

  it('a Flow with target qbasic opens on a 640x350 text screen and plays the game with that target', () => {
    const f = new Flow({ seed: () => 2024, target: 'qbasic' });
    expect(f.frame().buf.height).toBe(350);
    expect(new Flow({ seed: () => 2024 }).frame().buf.height).toBe(350); // default qbasic
    expect(new Flow({ seed: () => 2024, target: 'qb64' }).frame().buf.height).toBe(400);
  });
});

describe('View Intro follows the target schedule', () => {
  /** milliseconds from pressing V until the game screen, stepping 5 ms */
  const viewMs = (target: 'qb64' | 'qbasic', keyGapMs: number): number => {
    const f = new Flow({ seed: () => 2024, target });
    type(f, 'x\n\n\n\n');
    f.advance(keyGapMs); // time at the prompts drains QBasic's queue (1391 is still sounding without it)
    f.key('v');
    let t = 0;
    while (f.phase === 'view' && t < 120000) {
      f.advance(5);
      t += 5;
    }
    expect(f.phase).toBe('aim');
    return t;
  };
  it('qb64: only the Rests (1 + 4 x 0.3 + 8 x 0.1 = 3.0 s); qbasic adds the PLAY blocks QBasic measured (about 13 s)', () => {
    const q = viewMs('qb64', 5000);
    expect(Math.abs(q - 3000)).toBeLessThanOrEqual(10);
    expect(viewMs('qb64', 0)).toBe(q);
    const b = viewMs('qbasic', 5000);
    // the same schedule straight from src/sim/timing.ts: 1391, the prompts, then PLAY + Rest per pose (1285-1341)
    const pace = new WaitAccumulator(newPlayState(), 'qbasic');
    pace.play('MBT160O1L8CDEDCDL4ECC');
    pace.elapse(5);
    let blocks = 0;
    const tunes = ['t120o1l16b9n0baan0bn0bn0baaan0b9n0baan0b', 'o2l16e-9n0e-d-d-n0e-n0e-n0e-d-d-d-n0e-9n0e-d-d-n0e-', 'o2l16g-9n0g-een0g-n0g-n0g-eeen0g-9n0g-een0g-', 'o2l16b9n0baan0g-n0g-n0g-eeen0o1b9n0baan0b'];
    const steps: [string, number][] = [...tunes.map((t): [string, number] => [t, 0.3]), ...Array<[string, number]>(8).fill(['T160O0L32EFGEFDC', 0.1])];
    for (const [t, rest] of steps) {
      pace.play(t);
      blocks += pace.take();
      pace.elapse(rest);
    }
    expect(blocks).toBeGreaterThan(10); // the intro is about 4x longer than under qb64
    expect(Math.abs(b - q - blocks * 1000)).toBeLessThanOrEqual(15); // 5 ms steps

  });
});
