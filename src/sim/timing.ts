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
 * silent; PLAY with MB returns at once. No audio is produced here.
 */

export const SPEEDCONST = 500;
/** Assumed CalcDelay result. The one machine-dependent knob of the original. */
export const MACH_SPEED = SPEEDCONST;
/** BIOS PIT tick, seconds (about 18.2065 Hz). */
export const TICK_SECONDS = 65536 / 1193182;
/** Playback speed multiplier for the live game: 1 = the original's pace, 2 = twice as fast. */
export const PLAYBACK_SPEED = 1;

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
}

/**
 * PLAY mode that survives between statements (QB64 audio.cpp sub_play keeps t, l, o, pause, mb in statics, 898-905;
 * QBasic does the same). parsePlay without a state starts from the defaults every call, which is what the wait
 * schedule uses; the audio layer passes one state for the whole run.
 */
export interface PlayState {
  tempo: number;
  len: number;
  octave: number;
  /** silent fraction of each note: ML 0, MN 1/8, MS 1/4 (audio.cpp:1195-1203) */
  pause: number;
  background: boolean;
}

export const newPlayState = (): PlayState => ({ tempo: 120, len: 4, octave: 4, pause: 1 / 8, background: false });

const DOTS = (n: number): number => 2 - 2 ** -n; // 1, 1.5, 1.75, ...
const SEMITONE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Duration of a PLAY string plus its note events. Notes, N, P, L, T, O, <, >, dots and M modes follow QBasic; X is not supported. */
export function parsePlay(music: string, state: PlayState = newPlayState()): PlayTiming {
  const s = music.toUpperCase().replace(/\s+/g, '');
  let seconds = 0;
  const events: PlayEvent[] = [];
  let i = 0;
  const num = (): number | undefined => {
    const m = /^\d+/.exec(s.slice(i));
    if (!m) return undefined;
    i += m[0].length;
    return Number(m[0]);
  };
  const dots = (): number => {
    let d = 0;
    while (s[i] === '.') {
      d++;
      i++;
    }
    return DOTS(d);
  };
  const dur = (l: number, d: number): number => ((240 / state.tempo) / l) * d;
  const push = (freq: number, full: number): void => {
    events.push({ freq, fullSeconds: full, soundSeconds: freq === 0 ? 0 : full * (1 - state.pause) });
    seconds += full;
  };
  while (i < s.length) {
    const c = s[i++]!;
    if (c >= 'A' && c <= 'G') {
      let semi = SEMITONE[c]!;
      if (s[i] === '#' || s[i] === '+') { semi++; i++; } else if (s[i] === '-') { semi--; i++; }
      const l = num() ?? state.len;
      if (l < 1 || l > 64) throw new RangeError(`PLAY: note length ${l}`);
      // audio.cpp:1341-1343: n = semitone + (o - 2) * 12 - 9, f = 440 * 2^(n/12)
      push(440 * 2 ** ((semi + (state.octave - 2) * 12 - 9) / 12), dur(l, dots()));
    } else if (c === 'N') {
      const n = num();
      if (n === undefined || n > 84) throw new RangeError('PLAY: N');
      // shortcut: N0 is a rest as in QBasic (QB64 would sound ~65 Hz, audio.cpp:1245); N1..84 use QBasic numbering (N1 = C0), unused by the source.
      push(n === 0 ? 0 : 440 * 2 ** ((n - 34) / 12), dur(state.len, dots()));
    } else if (c === 'P') {
      const l = num();
      if (l === undefined || l < 1 || l > 64) throw new RangeError('PLAY: P');
      push(0, dur(l, dots()));
    } else if (c === 'L') {
      const l = num();
      if (l === undefined || l < 1 || l > 64) throw new RangeError('PLAY: L');
      state.len = l;
    } else if (c === 'T') {
      const t = num();
      if (t === undefined || t < 32 || t > 255) throw new RangeError('PLAY: T');
      state.tempo = t;
    } else if (c === 'M') {
      const m = s[i++];
      if (m === 'B') state.background = true;
      else if (m === 'F') state.background = false;
      else if (m === 'N') state.pause = 1 / 8;
      else if (m === 'L') state.pause = 0;
      else if (m === 'S') state.pause = 1 / 4;
      else throw new RangeError('PLAY: M');
    } else if (c === 'O') {
      const o = num();
      if (o === undefined) throw new RangeError('PLAY: O');
      state.octave = o;
    } else if (c === '<') {
      state.octave = Math.max(0, state.octave - 1);
    } else if (c === '>') {
      state.octave = Math.min(6, state.octave + 1);
    } else {
      throw new RangeError(`PLAY: ${c}`);
    }
  }
  return { seconds, background: state.background, events };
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
 * A Pace that adds every wait to `total` (read and reset by the caller) and records each PLAY call.
 * Pass one PlayState per match to carry T/L/O/M between statements like the original; without it
 * every statement starts from the defaults.
 */
export class WaitAccumulator implements Pace {
  total = 0;
  plays: TimedPlay[] = [];
  constructor(private readonly state?: PlayState) {}
  rest(t: number): void {
    this.total += restSeconds(t);
  }
  play(music: string): void {
    const p = parsePlay(music, this.state);
    this.plays.push({ at: this.total, events: p.events, background: p.background });
    if (!p.background) this.total += p.seconds;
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