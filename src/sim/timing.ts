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
}

const DOTS = (n: number): number => 2 - 2 ** -n; // 1, 1.5, 1.75, ...

/** Duration of a PLAY string. Notes, N, P, L, T, dots and M modes follow QBasic; O, <, > and X are ignored (pitch only). */
export function parsePlay(music: string): PlayTiming {
  const s = music.toUpperCase().replace(/\s+/g, '');
  let tempo = 120;
  let len = 4;
  let seconds = 0;
  let background = false;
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
  const dur = (l: number, d: number): number => ((240 / tempo) / l) * d;
  while (i < s.length) {
    const c = s[i++]!;
    if (c >= 'A' && c <= 'G') {
      if (s[i] === '#' || s[i] === '+' || s[i] === '-') i++;
      const l = num() ?? len;
      if (l < 1 || l > 64) throw new RangeError(`PLAY: note length ${l}`);
      seconds += dur(l, dots());
    } else if (c === 'N') {
      const n = num();
      if (n === undefined || n > 84) throw new RangeError('PLAY: N');
      seconds += dur(len, dots()); // N0 is a rest of the current L
    } else if (c === 'P') {
      const l = num();
      if (l === undefined || l < 1 || l > 64) throw new RangeError('PLAY: P');
      seconds += dur(l, dots());
    } else if (c === 'L') {
      const l = num();
      if (l === undefined || l < 1 || l > 64) throw new RangeError('PLAY: L');
      len = l;
    } else if (c === 'T') {
      const t = num();
      if (t === undefined || t < 32 || t > 255) throw new RangeError('PLAY: T');
      tempo = t;
    } else if (c === 'M') {
      const m = s[i++];
      if (m === 'B') background = true;
      else if (m === 'F') background = false;
      else if (m !== 'N' && m !== 'L' && m !== 'S') throw new RangeError('PLAY: M');
    } else if (c === 'O') {
      if (num() === undefined) throw new RangeError('PLAY: O');
    } else if (c !== '<' && c !== '>') {
      throw new RangeError(`PLAY: ${c}`);
    }
  }
  return { seconds, background };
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

/** A Pace that adds every wait to `total` (read and reset by the caller). */
export class WaitAccumulator implements Pace {
  total = 0;
  rest(t: number): void {
    this.total += restSeconds(t);
  }
  play(music: string): void {
    this.total += playWaitSeconds(music);
  }
  take(): number {
    const t = this.total;
    this.total = 0;
    return t;
  }
}
