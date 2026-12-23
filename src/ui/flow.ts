/**
 * The original's whole program flow as one headless state machine (GORILLA.BAS main program,
 * lines 227-271): Intro -> GetInputs -> GorillaIntro -> PlayGame -> GAME OVER -> "play again?".
 *
 * The DOM only feeds it keys (`key`) and time (`advance`) and paints `frame()`. Text screens are
 * SCREEN 0 (80x25; qbasic target: EGA 8x14 font, 640x350; qb64: 8x16 font, 640x400); the game is SCREEN 9 (640x350, 8x14 font).
 */

import { DenseAttrBuffer } from '../sim/collision.ts';
import { DEFAULT_CONFIG, finalScores, normalizeName, parseRounds, timerSeed } from '../sim/game.ts';
import { putGorilla } from '../sim/play-shot.ts';
import { aimingPlayer } from '../sim/player.ts';
import { applyJournal, copyBuffer, frameTimes, LiveMatch, playTimes, type Playback } from '../render/live-match.ts';
import { newPlayState, WaitAccumulator } from '../sim/timing.ts';
import type { PlayCall } from '../audio/types.ts';
import { centerCol, hudTexts, P2_PROMPT_COL, stampHud, stampText } from '../render/hud.ts';
import type { ArmPose } from '../render/gorilla-sprite.ts';
import { TextConsole } from './console.ts';
import { DEFAULT_TARGET, type RenderTarget } from '../sim/target.ts';
import { getNumKey, getNumStart, runGetNum, toAngle, toVelocity, type GetNumStep } from '../sim/get-num.ts';
import { qbVal } from './qb-val.ts';
import {
  AI_ECHO_MS,
  CURSOR_BLINK_MS,
  SPARKLE_STEP_MS,
  VIEW_DANCE_MS,
  VIEW_HOLD_MS,
  VIEW_POSE_MS,
} from './timing.ts';

export type Phase =
  | 'intro'
  | 'name1'
  | 'name2'
  | 'points'
  | 'gravity'
  | 'choice'
  | 'view'
  | 'aim'
  | 'fly'
  | 'sleep'
  | 'gameover'
  | 'again';

export type ScreenKind = 'text' | 'game';

export interface Frame {
  screen: ScreenKind;
  buf: DenseAttrBuffer;
}

export interface FlowOptions {
  /**
   * Injectable seed for tests and tools: a reproducible match (round seeds derived by nextRoundSeed).
   * Without it the real game seeds every round from the clock (timerSeed), like RANDOMIZE (TIMER).
   */
  seed?: () => number;
  /** Receives every PLAY statement the flow reaches, `delay` seconds from now. Unset in tests and tools, so they stay silent. */
  sound?: (call: PlayCall, delay: number) => void;
  /**
   * Render target (default qbasic). 'qbasic' draws the game with QBasic's font and LINE and the text screens
   * with the EGA 8x14 font (80x25 in 640x350, as QBasic's own SCREEN 0 on EGA); qb64 keeps the 8x16 font (640x400).
   */
  target?: RenderTarget;
  /** Pins every round's seed (tools: a scripted match). Without it the clock seeds each round. */
  roundSeed?: (round: number) => number;
  /**
   * Called with every board frame of a round, named as tools/oracle/FRAMES.md names them: `open` (the board
   * before the Angle prompt) and each throw's frames as they appear. Used by `npm run ui-frames`.
   */
  onFrame?: (frame: { round: number; throwNo: number; name: string }, buf: DenseAttrBuffer) => void;
}

/** GorillaIntro's four pose tunes (1289, 1299, 1309, 1319) and its dance tune (1331, 1339). */
const VIEW_TUNES = [
  't120o1l16b9n0baan0bn0bn0baaan0b9n0baan0b',
  'o2l16e-9n0e-d-d-n0e-n0e-n0e-d-d-d-n0e-9n0e-d-d-n0e-',
  'o2l16g-9n0g-een0g-n0g-n0g-eeen0g-9n0g-een0g-',
  'o2l16b9n0baan0g-n0g-n0g-eeen0o1b9n0baan0b',
];
const VIEW_DANCE_TUNE = 'T160O0L32EFGEFDC';
/** Intro, before SparklePause (1391). */
const INTRO_TUNE = 'MBT160O1L8CDEDCDL4ECC';

const SPARKLE = '*    '.repeat(17); // a$ in SparklePause (2187)
/** Longest typed angle/velocity we echo; the original is unbounded (it would wrap past column 80). */
const MAX_NUM_CHARS = 15;
const OBJECTS = { left: { x: 265, y: 175 }, right: { x: 325, y: 175 } }; // PUT (x-13, y), (x+47, y) with x=278, y=175

interface ViewStep {
  ms: number;
  left: ArmPose;
  right: ArmPose;
}

const VIEW_STEPS: ViewStep[] = [
  { ms: VIEW_HOLD_MS, left: 'down', right: 'down' },
  { ms: VIEW_POSE_MS, left: 'left-up', right: 'right-up' },
  { ms: VIEW_POSE_MS, left: 'right-up', right: 'left-up' },
  { ms: VIEW_POSE_MS, left: 'left-up', right: 'right-up' },
  { ms: VIEW_POSE_MS, left: 'right-up', right: 'left-up' },
  ...Array.from({ length: 4 }, (): ViewStep[] => [
    { ms: VIEW_DANCE_MS, left: 'left-up', right: 'right-up' },
    { ms: VIEW_DANCE_MS, left: 'right-up', right: 'left-up' },
  ]).flat(),
];

/** INKEY$ returns something for these; modifier presses and browser function keys are not game input. */
export function isGameKey(key: string): boolean {
  if (key.length === 1) return true;
  return ['Enter', 'Backspace', 'Tab', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Delete', 'Insert', 'Home', 'End', 'PageUp', 'PageDown'].includes(key);
}

function center(con: TextConsole, row: number, text: string): void {
  con.locate(row, centerCol(text));
  con.print(text);
}

export function sparkleStep(con: TextConsole, a: number): void {
  con.color = 4;
  con.locate(1, 1);
  con.print(SPARKLE.substr(a - 1, 80));
  con.locate(22, 1);
  con.print(SPARKLE.substr(6 - a - 1, 80));
  for (let b = 2; b <= 21; b++) {
    const star = (a + b) % 5 === 1 ? '*' : ' ';
    con.locate(b, 80);
    con.print(star);
    con.locate(23 - b, 1);
    con.print(star);
  }
}

export function drawIntro(con: TextConsole): void {
  con.color = 15;
  con.cls();
  center(con, 4, 'Q B a s i c    G O R I L L A S');
  con.color = 7;
  center(con, 6, 'Copyright (C) IBM Corporation 1991');
  center(con, 8, 'Your mission is to hit your opponent with the exploding');
  center(con, 9, 'banana by varying the angle and power of your throw, taking');
  center(con, 10, 'into account wind speed, gravity, and the city skyline.');
  center(con, 11, 'The wind speed is shown by a directional arrow at the bottom');
  center(con, 12, 'of the playing field, its length relative to its strength.');
  center(con, 24, 'Press any key to continue');
}

export function drawGameOver(con: TextConsole, names: readonly [string, string], scores: readonly [number, number]): void {
  con.color = 7;
  con.cls();
  center(con, 8, 'GAME OVER!');
  center(con, 10, 'Score:');
  for (const i of [0, 1] as const) {
    con.locate(11 + i, 30);
    con.print(names[i]);
    con.locate(11 + i, 50); // TAB(50)
    con.print(` ${scores[i]} `); // PRINT of a number: sign space, digits, trailing space
  }
  center(con, 24, 'Press any key to continue');
}

export function drawPlayAgain(con: TextConsole): void {
  con.color = 7;
  con.cls();
  con.locate(11, 24);
  con.color = 5;
  con.print('Would you like to play again?');
  con.color = 7;
}

interface Aim {
  stage: 'angle' | 'velocity';
  angle: GetNumStep;
  vel: GetNumStep;
}

interface Fly {
  pb: Playback;
  disp: DenseAttrBuffer;
  starts: number[];
  total: number;
  elapsed: number;
  shown: number;
  at: number;
}

export class Flow {
  phase: Phase = 'intro';
  /** set whenever `frame()` would return something new */
  dirty = true;
  private readonly target: RenderTarget;
  private readonly con: TextConsole;
  /** the intro's PLAY schedule (target-dependent queue); the match has its own per throw */
  private readonly pace: WaitAccumulator;
  /** seconds the queue clock is ahead of the flow's clock (blocks already counted) */
  private paceAhead = 0;
  private readonly seed: (() => number) | undefined;
  private readonly sound: FlowOptions['sound'];
  private readonly roundSeed: FlowOptions['roundSeed'];
  private readonly onFrame: FlowOptions['onFrame'];
  /** the program's one PLAY state (QB64 keeps it in statics, audio.cpp 898-905) */
  private readonly playState = newPlayState();
  private names: [string, string] = [DEFAULT_CONFIG.player1Name, DEFAULT_CONFIG.player2Name];
  private numGames = DEFAULT_CONFIG.rounds;
  /** typed gravity (VAL, a double); undefined = the prompt left empty, so plotShot's per-target default applies (#259) */
  private gravity: number | undefined;
  private ai = false;
  private match: LiveMatch | null = null;
  // text phases
  private line = '';
  private lineStart = 0;
  private sparkleA = 0;
  private sparkleMs = 0;
  private blinkMs = 0;
  private cursorOn = true;
  // game phases
  private view: { buf: DenseAttrBuffer; step: number; left: number } | null = null;
  private aim: Aim = { stage: 'angle', angle: getNumStart(), vel: getNumStart() };
  private aiState: { stage: 'think' | 'show'; ms: number; angle: number; velocity: number } | null = null;
  private fly: Fly | null = null;
  private sleepMs = 0;

  constructor(opts: FlowOptions = {}) {
    this.target = opts.target ?? DEFAULT_TARGET;
    this.con = new TextConsole(this.target);
    this.pace = new WaitAccumulator(this.playState, this.target);
    this.seed = opts.seed;
    this.sound = opts.sound;
    this.roundSeed = opts.roundSeed;
    this.onFrame = opts.onFrame;
    this.enterIntro();
  }

  /**
   * One PLAY statement: always parsed into the shared state (so T/L/O/M carry over like the original), sounded when a sink is set.
   * Returns the seconds the program blocks on it under the target's schedule (qb64: MB 0 s; qbasic: MB blocks once QBasic's queue is full).
   */
  private playTune(music: string): number {
    this.pace.play(music);
    const call = this.pace.takePlays()[0]!;
    this.sound?.({ events: call.events, background: call.background }, 0);
    const block = this.pace.take();
    this.paceAhead += block; // the queue clock has already counted this block
    return block;
  }

  /** True while the keyboard types text (F and Alt+Enter must then not be eaten as shortcuts: F is a letter). */
  get acceptsText(): boolean {
    return this.phase === 'name1' || this.phase === 'name2' || this.phase === 'points' || this.phase === 'gravity';
  }

  /** True once the last round's hit has been played (tools use it to name the GAME OVER board). */
  get matchOver(): boolean {
    return this.match?.over ?? false;
  }

  get screen(): ScreenKind {
    return this.phase === 'view' || this.phase === 'aim' || this.phase === 'fly' || this.phase === 'sleep' ? 'game' : 'text';
  }

  /** The current picture. */
  frame(): Frame {
    switch (this.phase) {
      case 'view':
        return { screen: 'game', buf: this.view!.buf };
      case 'fly':
      case 'sleep':
        return { screen: 'game', buf: this.fly!.disp };
      case 'aim':
        return { screen: 'game', buf: this.aimFrame() };
      default:
        return { screen: 'text', buf: this.con.render(this.acceptsText && this.cursorOn) };
    }
  }

  /** The text console, for tests. */
  get text(): TextConsole {
    return this.con;
  }

  // ---- keys -------------------------------------------------------------------------------

  /** Feed one KeyboardEvent.key. Returns true when the game used it (the page should not). */
  key(key: string): boolean {
    if (!isGameKey(key)) return false;
    this.dirty = true;
    switch (this.phase) {
      case 'intro':
        if (key === 'Tab') this.startAiMatch(); // keyboard-only AI vs AI
        else this.startInputs();
        return true;
      case 'name1':
      case 'name2':
      case 'points':
      case 'gravity':
        this.lineKey(key);
        return true;
      case 'choice':
        if (key.toUpperCase() === 'V') this.startView();
        else this.startPlay();
        return true;
      case 'aim':
        if (!this.ai) this.aimKey(key);
        return true;
      case 'gameover':
        if (this.ai) this.enterIntro();
        else this.enterPlayAgain();
        return true;
      case 'again':
        if (key === 'y') this.startInputs(); // INKEY$ = "y" / "n": lower case only (GORILLA.BAS 253-255)
        else if (key === 'n') this.enterIntro(); // the original ENDs here
        return true;
      default:
        return true; // view / fly / sleep ignore keys (the buffer is flushed by GetNum#)
    }
  }

  // ---- time -------------------------------------------------------------------------------

  advance(ms: number): void {
    // real time drains the qbasic music queue; time it already counted while a PLAY blocked is not counted twice
    const counted = Math.min(this.paceAhead, ms / 1000);
    this.paceAhead -= counted;
    this.pace.elapse(ms / 1000 - counted);
    switch (this.phase) {
      case 'intro':
      case 'gameover':
        this.sparkleMs += ms;
        while (this.sparkleMs >= SPARKLE_STEP_MS) {
          this.sparkleMs -= SPARKLE_STEP_MS;
          this.sparkleA = (this.sparkleA % 5) + 1;
          sparkleStep(this.con, this.sparkleA);
          this.dirty = true;
        }
        break;
      case 'name1':
      case 'name2':
      case 'points':
      case 'gravity':
        this.blinkMs += ms;
        while (this.blinkMs >= CURSOR_BLINK_MS) {
          this.blinkMs -= CURSOR_BLINK_MS;
          this.cursorOn = !this.cursorOn;
          this.dirty = true;
        }
        break;
      case 'view':
        this.advanceView(ms);
        break;
      case 'aim':
        if (this.aiState) this.advanceAi(ms);
        break;
      case 'fly':
        this.advanceFly(ms);
        break;
      case 'sleep':
        this.sleepMs -= ms;
        if (this.sleepMs <= 0) this.afterRound();
        break;
      default:
        break;
    }
  }

  // ---- text screens -----------------------------------------------------------------------

  private enterIntro(): void {
    this.ai = false;
    this.match = null;
    this.phase = 'intro';
    drawIntro(this.con);
    this.playTune(INTRO_TUNE); // 1391, then SparklePause
    this.sparkleA = 0;
    this.sparkleMs = 0;
    this.dirty = true;
  }

  private startInputs(): void {
    this.con.color = 7;
    this.con.cls();
    this.beginLine('name1', 8, 15, "Name of Player 1 (Default = 'Player 1'): ");
  }

  private beginLine(phase: Phase, row: number, col: number, prompt: string): void {
    this.phase = phase;
    this.con.locate(row, col);
    this.con.print(prompt);
    this.line = '';
    this.lineStart = this.con.linear;
    this.cursorOn = true;
    this.blinkMs = 0;
    this.dirty = true;
  }

  private lineKey(key: string): void {
    if (key === 'Enter') {
      this.con.newline();
      this.lineDone();
    } else if (key === 'Backspace') {
      if (this.line.length === 0) return;
      this.line = this.line.slice(0, -1);
      this.con.setLinear(this.lineStart + this.line.length);
      this.con.print(' ');
      this.con.setLinear(this.lineStart + this.line.length);
    } else if (key.length === 1 && key >= ' ' && key <= '~' && this.line.length < 200) {
      // shortcut: ASCII 32..126 only (the port's fonts), LINE INPUT also takes the upper 128
      this.line += key;
      this.con.print(key);
    }
  }

  private lineDone(): void {
    const s = this.line;
    switch (this.phase) {
      case 'name1':
        this.names[0] = normalizeName(s, DEFAULT_CONFIG.player1Name);
        this.beginLine('name2', 10, 15, "Name of Player 2 (Default = 'Player 2'): ");
        break;
      case 'name2':
        this.names[1] = normalizeName(s, DEFAULT_CONFIG.player2Name);
        this.askPoints();
        break;
      case 'points': {
        const n = parseRounds(s); // GetInputs 1055-1067; undefined = the original asks again
        if (n !== undefined) {
          this.numGames = n;
          this.askGravity();
        } else this.askPoints();
        break;
      }
      case 'gravity': {
        const g = qbVal(s);
        if (g > 0 || s.length === 0) {
          this.gravity = g === 0 ? undefined : g;
          this.enterChoice();
        } else this.askGravity();
        break;
      }
      default:
        break;
    }
  }

  private askPoints(): void {
    this.con.locate(12, 56);
    this.con.print(' '.repeat(25));
    this.beginLine('points', 12, 13, 'Play to how many total points (Default = 3)? ');
  }

  private askGravity(): void {
    this.con.locate(14, 53);
    this.con.print(' '.repeat(28));
    this.beginLine('gravity', 14, 17, 'Gravity in Meters/Sec (Earth = 9.8)? ');
  }

  private enterChoice(): void {
    this.phase = 'choice';
    this.con.locate(16, 34);
    this.con.print('--------------');
    this.con.locate(18, 34);
    this.con.print('V = View Intro');
    this.con.locate(19, 34);
    this.con.print('P = Play Game');
    this.con.locate(21, 35);
    this.con.print('Your Choice?');
    this.dirty = true;
  }

  private enterGameOver(): void {
    const m = this.match!;
    this.phase = 'gameover';
    const fin = finalScores(m.view().config, m.scores);
    drawGameOver(this.con, fin.names, fin.scores);
    this.sparkleA = 0;
    this.sparkleMs = 0;
    this.dirty = true;
  }

  private enterPlayAgain(): void {
    this.phase = 'again';
    drawPlayAgain(this.con);
    this.dirty = true;
  }

  // ---- GorillaIntro view ------------------------------------------------------------------

  private startView(): void {
    const buf = new DenseAttrBuffer(640, 350);
    const lines: [number, string][] = [
      [2, 'Q B A S I C   G O R I L L A S'],
      [5, '             STARRING:               '],
      [7, `${this.names[0]} AND ${this.names[1]}`],
    ];
    for (const [row, t] of lines) stampText(buf, row, centerCol(t), t, undefined, undefined, this.target);
    this.view = { buf, step: 0, left: 0 };
    this.showViewStep();
    this.phase = 'view';
  }

  private showViewStep(): void {
    const v = this.view!;
    const s = VIEW_STEPS[v.step]!;
    putGorilla(v.buf, OBJECTS.left, s.left, this.target);
    putGorilla(v.buf, OBJECTS.right, s.right, this.target);
    // PUT, PUT, PLAY, Rest (1285-1341); step 0 is the Rest 1 hold with no tune
    // under qbasic the PLAY itself blocks once the music queue is full, before the Rest starts
    const block = v.step >= 1 ? this.playTune(VIEW_TUNES[v.step - 1] ?? VIEW_DANCE_TUNE) : 0;
    v.left = s.ms + block * 1000;
    this.dirty = true;
  }

  private advanceView(ms: number): void {
    const v = this.view!;
    v.left -= ms;
    while (v.left <= 0) {
      const carry = v.left;
      v.step++;
      if (v.step >= VIEW_STEPS.length) {
        this.view = null;
        this.startPlay();
        return;
      }
      this.showViewStep();
      v.left += carry;
    }
  }

  // ---- PlayGame ---------------------------------------------------------------------------

  private startAiMatch(): void {
    this.ai = true;
    this.names = [DEFAULT_CONFIG.player1Name, DEFAULT_CONFIG.player2Name];
    this.numGames = DEFAULT_CONFIG.rounds;
    this.gravity = undefined;
    this.startPlay();
  }

  private startPlay(): void {
    const game = { rounds: this.numGames, names: this.names, ...(this.gravity === undefined ? {} : { gravity: this.gravity }), playState: this.playState, target: this.target };
    // real game: RANDOMIZE (TIMER) every round, TIMER as the target reads it; an injected seed gives a reproducible match
    this.match = this.roundSeed
      ? new LiveMatch(0, { ...game, roundSeed: this.roundSeed })
      : this.seed
      ? new LiveMatch(this.seed(), game)
      : new LiveMatch(0, { ...game, roundSeed: () => timerSeed(new Date(), this.target) });
    this.enterAim(true);
  }

  private enterAim(open = false): void {
    this.phase = 'aim';
    if (open) this.onFrame?.({ round: this.match!.round, throwNo: 0, name: 'open' }, this.aimFrame(false));
    this.aim = { stage: 'angle', angle: getNumStart(), vel: getNumStart() };
    this.aiState = this.ai ? { stage: 'think', ms: 0, angle: 0, velocity: 0 } : null;
    this.dirty = true;
  }

  private locateCol(): number {
    return this.match!.current === 1 ? 1 : P2_PROMPT_COL; // DoShot 595-611 (Mode 9)
  }

  private aimFrame(prompt = true): DenseAttrBuffer {
    const m = this.match!;
    const b = copyBuffer(m.buf, new DenseAttrBuffer(640, 350));
    // PlayGame prints the names and the score line at the top of every turn (1755-1763)
    const hud = hudTexts(m.view(), { player1Name: this.names[0], player2Name: this.names[1], current: m.current });
    stampHud(b, hud.filter((t) => t.row === 1 || t.row === 23), this.target);
    if (!prompt) return b;
    const lc = this.locateCol();
    const a = this.aim;
    const t = this.target;
    stampText(b, 2, lc, 'Angle:', undefined, undefined, t);
    stampText(b, 2, lc + 7, a.angle.echo, undefined, undefined, t);
    if (a.stage === 'velocity') {
      stampText(b, 3, lc, 'Velocity:', undefined, undefined, t);
      stampText(b, 3, lc + 10, a.vel.echo, undefined, undefined, t);
    }
    return b;
  }

  private aimKey(key: string): void {
    const a = this.aim;
    const cur = a.stage === 'angle' ? a.angle : a.vel;
    if (key.length === 1 && cur.state.result.length >= MAX_NUM_CHARS) return;
    // getNumKey speaks INKEY$: CR for Enter, BS for Backspace; other named keys beep (ignored)
    const k = key === 'Enter' ? '\r' : key === 'Backspace' ? '\b' : key.length === 1 ? key : '\0';
    const r = getNumKey(cur.state, k);
    if (a.stage === 'angle') a.angle = r;
    else a.vel = r;
    if (!r.done) return;
    if (a.stage === 'angle') a.stage = 'velocity';
    else {
      const v = toVelocity(a.vel.value);
      if (v > 32767) {
        // unreachable guard: GetNum# clears any value above 360 on Enter, so v is 0..360 here (as in the original)
        a.vel = getNumStart();
        this.dirty = true;
        return;
      }
      this.startFly(toAngle(a.angle.value), v);
    }
  }

  private advanceAi(ms: number): void {
    const st = this.aiState!;
    if (st.stage === 'think') {
      // one frame has been painted with the empty prompt; the search blocks for a moment
      const mv = aimingPlayer().decide(this.match!.view());
      st.angle = mv.angleDeg;
      st.velocity = Math.round(mv.velocity);
      this.aim.angle = runGetNum([], [...String(st.angle), '\r']);
      this.aim.vel = runGetNum([], [...String(st.velocity), '\r']);
      this.aim.stage = 'velocity';
      st.stage = 'show';
      st.ms = AI_ECHO_MS;
      this.dirty = true;
    } else {
      st.ms -= ms;
      if (st.ms <= 0) {
        this.aiState = null;
        this.startFly(st.angle, st.velocity);
      }
    }
  }

  private startFly(angle: number, velocity: number): void {
    const pb = this.match!.throwShot(angle, velocity);
    // the original's Rest/PLAY schedule (src/sim/timing.ts); a hit's SLEEP 1 is the sleep phase below
    const times = frameTimes(pb);
    if (this.sound) for (const p of playTimes(pb)) this.sound(p.call, p.start); // throw, explosions, dance at their wait times
    const starts = times.at.map((s) => s * 1000);
    const total = pb.hit ? (starts[starts.length - 1] ?? 0) : times.end * 1000;
    this.fly = { pb, disp: copyBuffer(pb.start, new DenseAttrBuffer(640, 350)), starts, total, elapsed: 0, shown: -1, at: 0 };
    this.phase = 'fly';
    this.dirty = true;
    this.advanceFly(0);
  }

  private advanceFly(ms: number): void {
    const f = this.fly!;
    f.elapsed += ms;
    const n = f.pb.frames.length;
    while (f.shown + 1 < n && f.starts[f.shown + 1]! <= f.elapsed) {
      f.shown++;
      const upto = f.pb.frames[f.shown]!.upto;
      applyJournal(f.disp, f.pb.journal, f.at, upto);
      f.at = upto;
      this.onFrame?.({ round: f.pb.round, throwNo: f.pb.throwNo, name: f.pb.frames[f.shown]!.name }, f.disp);
      this.dirty = true;
    }
    if (f.shown === n - 1 && f.elapsed >= f.total) {
      if (f.pb.hit) {
        this.phase = 'sleep';
        this.sleepMs = f.pb.tailWait * 1000; // SLEEP 1, 1785
      } else this.enterAim();
    }
  }

  private afterRound(): void {
    if (this.match!.over) this.enterGameOver();
    else this.enterAim(true);
  }
}
