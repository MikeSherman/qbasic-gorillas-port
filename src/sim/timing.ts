/**
 * Original pacing model (GORILLA.BAS Rest and PLAY waits), pure and machine-free.
 *
 * Sources (GORILLA.BAS): SPEEDCONST = 500 (123); MachSpeed = CalcDelay (339, loop
 * count in 0.5 s, machine dependent); SUB Rest (2079-2089) busy-waits until
 * `TIMER - s# > MachSpeed * t# / SPEEDCONST`. DOS TIMER advances only on the BIOS
 * PIT tick (65536 / 1193182 s, about 18.2 Hz), so a Rest waits a whole number of
 * ticks and the strict `>` rounds an exact multiple up by one.
 *
 * Model: MachSpeed = SPEEDCONST (so Rest t waits t seconds before quantising).
 * The x1.3 at line 437 sits in the CGA branch, not SCREEN 9, so it is not applied.
 * PLAY without MB (foreground) blocks for the music's length even though we are
 * silent; PLAY with MB returns at once (target 'qb64'; under 'qbasic' it blocks once
 * QBasic's background queue is full, see PlayQueue). No audio is produced here.
 */

import { createPlayState, parsePlayEvents, type PlayState as PlayMusicState } from './play-music.ts';
import { DEFAULT_TARGET, type RenderTarget } from './target.ts';

export const SPEEDCONST = 500;
/** Assumed CalcDelay result. The one machine-dependent knob of the original. */
export const MACH_SPEED = SPEEDCONST;
/** BIOS PIT tick, seconds (about 18.2065 Hz). */
export const TICK_SECONDS = 65536 / 1193182;
/** Playback speed multiplier for the live game: 1 = the original's pace, 2 = twice as fast. */
export const PLAYBACK_SPEED = 1;
/** The "fast" alternative from the ports survey: a 20 ms banana step (gorillapy, BrowserGORILLAS). Assign it to PLAYBACK_SPEED; it scales every wait. */
export const FAST_PLAYBACK_SPEED = TICK_SECONDS / 0.02;

/** SLEEP 1 after each finished round (source 1785), seconds. */
export const ROUND_END_SLEEP = 1;

/** SUB Rest (t#): seconds actually spent waiting under the model. */
export function restSeconds(t: number, machSpeed = MACH_SPEED): number {
  const limit = (machSpeed * t) / SPEEDCONST;
  // smallest n with n * tick > limit; the epsilon keeps an exact multiple (float noise) rounding up once
  let n = Math.floor(limit / TICK_SECONDS + 1e-9) + 1;
  if (n < 1) n = 1;
  return n * TICK_SECONDS;
}

export interface PlayTiming {
  /** total length of the notes in seconds */
  seconds: number;
  /** MB was the last mode set: the statement returns at once */
  background: boolean;
  /** every note and rest in order, for the audio layer (src/audio); never read by the wait schedule */
  events: PlayEvent[];
}

/** One note or rest: freq 0 is a rest; sounds for fullSeconds * (1 - pause), then is silent. */
export interface PlayEvent {
  freq: number;
  fullSeconds: number;
  soundSeconds: number;
  /** entries in QBasic's background queue (0 rest, 1 note, 2 note with its own length); read only by PlayQueue */
  queueSlots: number;
}

/**
 * PLAY mode that survives between statements (QB64 audio.cpp sub_play keeps t, l, o, pause, mb, v in statics;
 * QBasic does the same). parsePlay without a state starts from the defaults every call, which is what the wait
 * schedule uses; the audio layer passes one state for the whole run. The grammar lives in play-music.ts.
 */
export type PlayState = PlayMusicState;
export const newPlayState = createPlayState;

/** Duration of a PLAY string plus its note events (parsed by play-music.ts, QB64 sub_play). */
export function parsePlay(music: string, state: PlayState = newPlayState()): PlayTiming {
  const raw = parsePlayEvents(music, state);
  const events = raw.map((e) => ({ freq: e.frequency, fullSeconds: e.seconds, soundSeconds: e.soundSeconds, queueSlots: e.queueSlots }));
  return { seconds: events.reduce((s, e) => s + e.fullSeconds, 0), background: state.background, events };
}

/** Seconds a PLAY statement blocks the program: its length when foreground, else 0. */
export function playWaitSeconds(music: string): number {
  const p = parsePlay(music);
  return p.background ? 0 : p.seconds;
}

/** The two waits the shot code reports; both return the seconds the original would block. */
export interface Pace {
  rest(t: number): void;
  play(music: string): void;
}

/** One PLAY statement as the audio layer needs it, with when it started inside the current wait bucket. */
export interface TimedPlay {
  /** seconds after the bucket started (the previous take()) */
  at: number;
  events: PlayEvent[];
  background: boolean;
}

/**
 * Entries real QBasic's background-music queue holds besides the note that is sounding (target 'qbasic').
 * Probe tools/dos/probes/playq.bas (evidence/compare/qbasic-arc-rule.md section 5): a background PLAY of up to
 * 18 plain notes returns at once, each further note blocks for one note length. So 1 sounding + 17 waiting.
 */
export const QBASIC_PLAY_QUEUE = 17;

/**
 * Real QBasic's MB (background) PLAY queue on a monotonic clock (target 'qbasic' only).
 * A note leaves the queue when it starts sounding. A background PLAY appends its events one by one;
 * when the next event's slots would overflow the queue, the program waits until enough notes have started.
 * Slots per event (PlayEvent.queueSlots): rest 0, note 1, note with its own length 2. The probe proves the
 * capacity for plain notes; the 0 and 2 are fitted to the GorillaIntro timings (play.bas), see the test.
 * Foreground (MF) PLAY is not changed: it waits its own length, as the qb64 schedule does.
 * shortcut: MF does not wait for background notes still queued; real QBasic does (measured 1.648 s vs 0.328 s
 * after the intro tunes). Upgrade together with the dance timing if that ever matters in game.
 */
export class PlayQueue {
  /** seconds since the queue was created */
  clock = 0;
  /** when the last queued event ends */
  private tail = 0;
  /** start time and slots of every queued note not yet started */
  private queued: { start: number; slots: number }[] = [];

  advance(seconds: number): void {
    this.clock += seconds;
  }

  private used(): number {
    this.queued = this.queued.filter((q) => q.start > this.clock);
    return this.queued.reduce((s, q) => s + q.slots, 0);
  }

  /** Queue a background PLAY; returns the seconds the program blocks (0 while the notes fit). */
  playBackground(events: readonly PlayEvent[]): number {
    const t0 = this.clock;
    for (const e of events) {
      while (e.queueSlots > 0 && this.used() + e.queueSlots > QBASIC_PLAY_QUEUE) this.clock = this.queued[0]!.start;
      const start = Math.max(this.tail, this.clock);
      this.tail = start + e.fullSeconds;
      if (e.queueSlots > 0) this.queued.push({ start, slots: e.queueSlots });
    }
    return this.clock - t0;
  }

  /** A foreground PLAY: the notes follow the queue; the program wait is the caller's (own length). */
  playForeground(events: readonly PlayEvent[]): void {
    let start = Math.max(this.tail, this.clock);
    for (const e of events) start += e.fullSeconds;
    this.tail = start;
  }
}

/**
 * A Pace that adds every wait to `total` (read and reset by the caller) and records each PLAY call.
 * Pass one PlayState per match to carry T/L/O/M between statements like the original; without it
 * every statement starts from the defaults. Target 'qbasic' adds QBasic's background-queue blocking
 * (PlayQueue); 'qb64' (default) keeps MB at 0 s, exactly as before.
 */
export class WaitAccumulator implements Pace {
  total = 0;
  plays: TimedPlay[] = [];
  private readonly queue: PlayQueue | null;
  constructor(
    private readonly state?: PlayState,
    target: RenderTarget = DEFAULT_TARGET,
  ) {
    this.queue = target === 'qbasic' ? new PlayQueue() : null;
  }
  private wait(seconds: number): void {
    this.total += seconds;
    this.queue?.advance(seconds);
  }
  rest(t: number): void {
    this.wait(restSeconds(t));
  }
  play(music: string): void {
    const p = parsePlay(music, this.state);
    this.plays.push({ at: this.total, events: p.events, background: p.background });
    if (this.queue) {
      if (p.background) this.total += this.queue.playBackground(p.events);
      else {
        this.queue.playForeground(p.events);
        this.wait(p.seconds);
      }
      return;
    }
    if (!p.background) this.total += p.seconds;
  }
  /** Time that passed outside the waits this Pace reports (e.g. a UI waiting for keys); drains the qbasic queue, never adds to `total`. */
  elapse(seconds: number): void {
    this.queue?.advance(seconds);
  }
  take(): number {
    const t = this.total;
    this.total = 0;
    return t;
  }
  /** The PLAY calls since the last takePlays(); offsets are relative to the same bucket start as take(). */
  takePlays(): TimedPlay[] {
    const p = this.plays;
    this.plays = [];
    return p;
  }
}