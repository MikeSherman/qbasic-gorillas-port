/**
 * Live match driver: plays each throw through the faithful shot layer
 * (src/sim/play-shot.ts doShot) exactly as `npm run match-frames` does, but
 * records the buffer writes instead of snapshotting every frame, so the canvas
 * can replay a throw at its own pace.
 *
 * A throw returns a Playback: the buffer before the throw, the write journal and
 * one marker per named hook (FRAMES.md names). Applying the journal up to marker i
 * to a copy of `start` reproduces the attribute frame match-frames writes for that
 * name. Turn order (J), the RNG carry-over and the score line follow runMatch.
 *
 * shortcut: the live round seed is derived from the base seed (nextRoundSeed), the
 * original re-seeds from TIMER; pass `roundSeed` to pin seeds (the equality test does).
 */

import { DenseAttrBuffer } from '../sim/collision.ts';
import { DEFAULT_CONFIG, nextRoundSeed, startRound, type GameConfig, type GameState, type PlayerId } from '../sim/game.ts';
import { doShot, type GorillaBox } from '../sim/play-shot.ts';
import { toIntegerVelocity } from '../sim/qb-math.ts';
import { newPlayState, PLAYBACK_SPEED, ROUND_END_SLEEP, WaitAccumulator, type PlayState, type TimedPlay } from '../sim/timing.ts';
import { INITIAL_STATE } from '../sim/rng.ts';
import { centerCol, hudTexts, stampHud, stampText, type HudText } from './hud.ts';
import { rasterizeScene } from './scene.ts';
import { DEFAULT_TARGET, type RenderTarget } from '../sim/target.ts';

/**
 * When each frame appears, in seconds from the start of the throw (waits divided by `speed`),
 * and when the throw ends. Pure: playback speed changes these times, never the frames.
 */
export function frameTimes(pb: Playback, speed = PLAYBACK_SPEED): { at: number[]; end: number } {
  let t = 0;
  const at = pb.frames.map((f) => (t += f.waitBefore / speed));
  return { at, end: t + pb.tailWait / speed };
}

/** When each PLAY statement of a throw starts, in seconds from the start of the throw. Pure; does not touch frames or waits. */
export function playTimes(pb: Playback, speed = PLAYBACK_SPEED): { start: number; call: TimedPlay }[] {
  const out: { start: number; call: TimedPlay }[] = [];
  let bucket = 0;
  for (const f of pb.frames) {
    for (const call of f.plays) out.push({ start: bucket + call.at / speed, call });
    bucket += f.waitBefore / speed;
  }
  for (const call of pb.tailPlays) out.push({ start: bucket + call.at / speed, call });
  return out;
}

/** A DenseAttrBuffer that logs every write as (index, old, new). */
export class JournalBuffer extends DenseAttrBuffer {
  /** flat triples: pixel index, old attribute, new attribute */
  journal: number[] = [];

  override setAttr(x: number, y: number, attr: number): void {
    const xi = Math.trunc(x);
    const yi = Math.trunc(y);
    if (xi < 0 || yi < 0 || xi >= this.width || yi >= this.height) return;
    this.journal.push(yi * this.width + xi, this.attrAt(xi, yi), attr);
    super.setAttr(xi, yi, attr);
  }

  /** Undo every write after journal length `to` (default: all) and drop them. */
  rewind(to = 0): void {
    for (let i = this.journal.length - 3; i >= to; i -= 3) {
      const idx = this.journal[i]!;
      super.setAttr(idx % this.width, Math.trunc(idx / this.width), this.journal[i + 1]!);
    }
    this.journal.length = to;
  }
}

export function copyBuffer<T extends DenseAttrBuffer>(src: DenseAttrBuffer, dst: T): T {
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) dst.setAttr(x, y, src.attrAt(x, y));
  return dst;
}

/** Apply journal entries [from, to) (flat-array offsets) to `dst`. */
export function applyJournal(dst: DenseAttrBuffer, journal: readonly number[], from: number, to: number): void {
  for (let i = from; i < to; i += 3) {
    const idx = journal[i]!;
    dst.setAttr(idx % dst.width, Math.trunc(idx / dst.width), journal[i + 2]!);
  }
}

export interface PlaybackFrame {
  /** FRAMES.md kind, e.g. `ban-012`, `exp-e03`, `dance-2L`; the last frame of a hit is `final` */
  name: string;
  /** journal length (flat offset) at this frame */
  upto: number;
  /** seconds the original waits (Rest/PLAY, src/sim/timing.ts) between the previous frame and this one */
  waitBefore: number;
  /** PLAY statements that started inside this frame's wait; `at` counts from the end of the previous frame's wait */
  plays: readonly TimedPlay[];
}

export interface Playback {
  round: number;
  throwNo: number;
  player: PlayerId;
  /** buffer as it was when the throw started (score line already printed) */
  start: DenseAttrBuffer;
  journal: readonly number[];
  frames: readonly PlaybackFrame[];
  /** seconds to hold the last frame (the original's trailing Rest or SLEEP 1 at round end, source 1785) */
  tailWait: number;
  /** PLAY statements that started inside the tail wait (offsets from the end of the last frame's wait) */
  tailPlays: readonly TimedPlay[];
  hit: boolean;
  /** the player who scored (0 on a miss) */
  winner: 0 | PlayerId;
}

export interface LiveOptions {
  rounds?: number;
  roundSeed?: (round: number) => number;
  /** player names (HUD); default Player 1 / Player 2 */
  names?: readonly [string, string];
  /** GetInputs gravity as typed (a double); unset = the empty prompt, the default plotShot picks per target (SINGLE 9.8 on qbasic) */
  gravity?: number;
  /** raster target, fixed for the whole match (buffer and sprites are built with it); default qbasic */
  target?: RenderTarget;
  /** PLAY state shared with the screens before the match (Intro, GorillaIntro), so T/L/O/M carry over like the original */
  playState?: PlayState;
}

export class LiveMatch {
  scores: { 1: number; 2: number } = { 1: 0, 2: 0 };
  round = 0;
  over = false;
  buf: JournalBuffer = new JournalBuffer(640, 350);
  /** PLAY mode (T, L, O, M) kept across throws like the original's PLAY state */
  private readonly playState: PlayState;
  private game!: GameState;
  private gorillas!: [GorillaBox, GorillaBox];
  private rngState = INITIAL_STATE;
  private j = 1; // J: carries across rounds
  private throwNo = 0;
  private readonly rounds: number;
  readonly target: RenderTarget;
  private readonly roundSeed: (round: number) => number;
  /** names, rounds, gravity and the seed source as the GameConfig every round's state carries */
  private readonly config: GameConfig;
  private readonly gravity: number | undefined;

  constructor(seed: number, opts: LiveOptions = {}) {
    this.playState = opts.playState ?? newPlayState();
    this.rounds = opts.rounds ?? 3;
    this.target = opts.target ?? DEFAULT_TARGET;
    this.roundSeed = opts.roundSeed ?? ((r) => (r === 1 ? seed : nextRoundSeed(seed, r)));
    this.gravity = opts.gravity;
    this.config = {
      ...DEFAULT_CONFIG,
      seed: this.roundSeed(1),
      rounds: this.rounds,
      player1Name: opts.names?.[0] ?? DEFAULT_CONFIG.player1Name,
      player2Name: opts.names?.[1] ?? DEFAULT_CONFIG.player2Name,
      gravity: opts.gravity ?? DEFAULT_CONFIG.gravity,
      roundSeed: this.roundSeed,
      target: this.target,
    };
    this.openRound();
  }

  private get hudNames(): { player1Name: string; player2Name: string } {
    return { player1Name: this.config.player1Name, player2Name: this.config.player2Name };
  }

  /** Who throws next. */
  get current(): PlayerId {
    return (2 - this.j) as PlayerId;
  }

  /** The state a Player (AI) observes. */
  view(): GameState {
    return { ...this.game, scores: { ...this.scores }, round: this.round, over: this.over, current: this.current };
  }

  get wind(): number {
    return this.game.wind;
  }

  private openRound(): void {
    this.round++;
    this.throwNo = 0;
    this.game = startRound(this.config, this.rngState, this.round, this.scores);
    this.rngState = this.game.rngState;
    const c = this.game.cityscape;
    this.gorillas = [
      { x: c.leftGorilla.x - 14, y: c.leftGorilla.y - 30 },
      { x: c.rightGorilla.x - 14, y: c.rightGorilla.y - 30 },
    ];
    const texts = hudTexts({ ...this.game, scores: { ...this.scores } }, { ...this.hudNames, current: 1 });
    this.buf = copyBuffer(rasterizeScene(this.game.cityscape, texts, this.target), new JournalBuffer(640, 350));
    this.buf.journal.length = 0;
  }

  /** The board while a player is typing: a copy of the buffer with the Angle/Velocity prompt. */
  idleFrame(angle: number, velocity: number): DenseAttrBuffer {
    const out = copyBuffer(this.buf, new DenseAttrBuffer(640, 350));
    const t: HudText[] = hudTexts(this.view(), { ...this.hudNames, current: this.current, angle, velocity });
    stampHud(out, t.filter((x) => x.row === 2 || x.row === 3), this.target);
    return out;
  }

  /** Play one throw (angle as entered; velocity as typed, rounded to the INTEGER like QB64). Advances turn, scores and, on a hit, the round. */
  throwShot(angle: number, velocity: number): Playback {
    if (this.over) throw new Error('match is over');
    velocity = toIntegerVelocity(velocity);
    this.j = 1 - this.j;
    const player = (this.j + 1) as PlayerId;
    this.throwNo++;
    const score = `${this.scores[1]}>Score<${this.scores[2]}`;
    stampText(this.buf, 23, centerCol(score), score, undefined, undefined, this.target); // PlayGame re-prints the score line every throw
    const start = copyBuffer(this.buf, new DenseAttrBuffer(640, 350));
    const buf = this.buf;
    buf.journal = []; // the previous playback keeps its own array
    const frames: PlaybackFrame[] = [];
    // shortcut: a fresh queue per throw; in-game background tunes (4 and 7 notes) never fill QBasic's queue
    const pace = new WaitAccumulator(this.playState, this.target);
    const out = doShot(
      buf,
      { player, angle, velocity, wind: this.game.wind, gorillas: this.gorillas, pace, ...(this.gravity === undefined ? {} : { gravity: this.gravity }), target: this.target, fastTop: true },
      (kind) => frames.push({ name: kind, upto: buf.journal.length, waitBefore: pace.take(), plays: pace.takePlays() }),
    );
    const tailPlays = pace.takePlays();
    const tailWait = pace.take();
    const pb: Playback = {
      round: this.round,
      throwNo: this.throwNo,
      player,
      start,
      journal: buf.journal,
      frames,
      tailWait,
      tailPlays,
      hit: out.hit,
      winner: out.winner,
    };
    if (out.hit) {
      frames.push({ name: 'final', upto: buf.journal.length, waitBefore: tailWait, plays: tailPlays });
      pb.tailPlays = [];
      pb.tailWait = ROUND_END_SLEEP; // SLEEP 1 after every finished round, source 1785
      this.scores[out.winner as PlayerId]++;
      if (this.round >= this.rounds) this.over = true;
      else this.openRound();
    }
    return pb;
  }
}
