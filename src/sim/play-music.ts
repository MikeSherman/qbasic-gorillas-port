/**
 * PLAY string parser: turns a QBasic music-macro string into note events.
 *
 * Follows QB64's `sub_play` (qb64/internal/c/parts/audio/out/audio.cpp, V2.1):
 *  - note A-G with one `#`/`+`/`-`, an optional length 0-64 (0 = the current L) and dots (each adds
 *    half of the previous addition: 1.5x, 1.75x); N0-84, P1-64 (rest), L1-64, O0-6, `<` `>` (clamped
 *    to 0-6), T (outside 32-255 becomes 120, not an error), V0-100, MN/ML/MS/MB/MF.
 *  - length of a quarter-note-based unit: 60 / T * 4 / L seconds. The sounding part is
 *    `length * (1 - pause)` with pause MN = 1/8, ML = 0, MS = 1/4; the rest of the length is silence.
 *  - frequency = 440 * 2^(n/12) with n = semitone + (O - 2) * 12 - 9 (C = 0 ... B = 11), and for
 *    N: n = number - 33. This is QB64's formula as written: its octave numbering may sit one octave
 *    off real DOS QBasic (unverified, no DOS reference here), so a sound player that wants DOS pitch
 *    should halve or double `frequency` in one place.
 *  - state (octave, tempo, L, pause, MB/MF, volume) carries from one PLAY statement to the next in
 *    QB64 (C statics). Pass the same PlayState to successive calls to get that; omit it for a fresh one.
 *  - blocking: at the end of the statement the notes are sent foreground (the program waits for
 *    them) unless MB is active; an MB in the middle sends everything before it foreground and only
 *    what follows it in the background. `PlayEvent.foreground` encodes that per event.
 *
 * shortcut: N0 is a rest (QBasic documents it so; QB64 would play a ~60 Hz note), the polyphony
 * comma and `X`/`=` variable forms are rejected with RangeError (GORILLA.BAS uses none of them).
 */

export interface PlayState {
  octave: number;
  /** quarter notes per minute */
  tempo: number;
  /** default note length denominator (L) */
  length: number;
  /** silent fraction of each note: MN 1/8, ML 0, MS 1/4 */
  pause: number;
  /** MB active */
  background: boolean;
  /** V, 0-100 */
  volume: number;
}

export function createPlayState(): PlayState {
  return { octave: 4, tempo: 120, length: 4, pause: 1 / 8, background: false, volume: 50 };
}

export interface PlayEvent {
  kind: 'note' | 'rest';
  /** Hz; 0 for a rest */
  frequency: number;
  /** full length in seconds, the silent tail included */
  seconds: number;
  /** sounding length in seconds (MN 7/8, ML full, MS 3/4 of `seconds`); 0 for a rest */
  soundSeconds: number;
  /** 0-1 (V / 100) */
  volume: number;
  /** the program waits for this event (see header); false for MB (background) */
  foreground: boolean;
  /**
   * Entries this event takes in real QBasic's background-music queue (target 'qbasic' only, src/sim/timing.ts):
   * a rest 0, a note 1, a note with its own length (`B9`, `E-9`) 2. Fitted to the QBasic probe timings, see timing.ts.
   */
  queueSlots: number;
}

const SEMITONE: Record<string, number> = { A: 9, B: 11, C: 0, D: 2, E: 4, F: 5, G: 7 };

/** Parse one PLAY statement. Mutates `state` on success only. Throws RangeError where QB64 raises error 5. */
export function parsePlayEvents(music: string, state: PlayState = createPlayState()): PlayEvent[] {
  const s = music.toUpperCase().replace(/ /g, '');
  const st: PlayState = { ...state };
  const events: PlayEvent[] = [];
  let boundary = 0; // events before this index were sent foreground by an MB
  let i = 0;
  const bad = (why: string): never => {
    throw new RangeError(`PLAY: ${why} at ${i} in "${music}"`);
  };
  const num = (): number | undefined => {
    const m = /^\d+/.exec(s.slice(i));
    if (!m) return undefined;
    i += m[0].length;
    return Number(m[0]);
  };
  const need = (): number => num() ?? bad('number expected');
  const dots = (): number => {
    let add = 1;
    let f = 1;
    while (s[i] === '.') {
      i++;
      add /= 2;
      f += add;
    }
    return f;
  };
  const unit = (denominator: number): number => (60 / st.tempo) * (4 / denominator);
  const push = (kind: 'note' | 'rest', frequency: number, seconds: number, ownLength = false): void => {
    events.push({
      kind,
      frequency,
      seconds,
      soundSeconds: kind === 'note' ? seconds * (1 - st.pause) : 0,
      volume: st.volume / 100,
      foreground: true,
      queueSlots: kind === 'rest' ? 0 : ownLength ? 2 : 1,
    });
  };

  while (i < s.length) {
    const c = s[i++]!;
    const base = SEMITONE[c];
    if (base !== undefined) {
      let n = base + (st.octave - 2) * 12 - 9;
      const a = s[i];
      if (a === '-') {
        n--;
        i++;
      } else if (a === '+' || a === '#') {
        n++;
        i++;
      }
      const l = num();
      if (l !== undefined && l > 64) bad('note length');
      const len = unit(l ? l : st.length) * dots();
      push('note', 440 * 2 ** (n / 12), len, l !== undefined);
    } else if (c === 'N') {
      const k = need();
      if (k > 84) bad('N');
      const len = unit(st.length) * dots();
      if (k === 0) push('rest', 0, len);
      else push('note', 440 * 2 ** ((k - 33) / 12), len);
    } else if (c === 'P') {
      const l = need();
      if (l < 1 || l > 64) bad('P');
      push('rest', 0, unit(l) * dots());
    } else if (c === 'L') {
      const l = need();
      if (l < 1 || l > 64) bad('L');
      st.length = l;
    } else if (c === 'T') {
      const t = need();
      st.tempo = t < 32 || t > 255 ? 120 : t;
    } else if (c === 'O') {
      const o = need();
      if (o > 6) bad('O');
      st.octave = o;
    } else if (c === 'V') {
      const v = need();
      if (v > 100) bad('V');
      st.volume = v;
    } else if (c === '<') {
      st.octave = Math.max(0, st.octave - 1);
    } else if (c === '>') {
      st.octave = Math.min(6, st.octave + 1);
    } else if (c === 'M') {
      const m = s[i++];
      if (m === 'L') st.pause = 0;
      else if (m === 'N') st.pause = 1 / 8;
      else if (m === 'S') st.pause = 1 / 4;
      else if (m === 'B') {
        if (!st.background) boundary = events.length;
        st.background = true;
      } else if (m === 'F') st.background = false;
      else bad('M');
    } else {
      bad(`unsupported "${c}"`);
    }
  }
  // a stray number or dot (e.g. "L4." or "T") would have thrown above; dots after non-notes land in the default branch
  const foregroundUpTo = st.background ? boundary : events.length;
  events.forEach((e, k) => {
    e.foreground = k < foregroundUpTo;
  });
  Object.assign(state, st);
  return events;
}
