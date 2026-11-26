/**
 * Pure port of GORILLA.BAS `FUNCTION GetNum# (Row, Col)` (source lines 1097-1175).
 *
 * The original polls INKEY$ in a loop. Here one call of {@link getNumKey} is one
 * loop pass that receives a key: `(state, key) -> { state, echo, beep, done, value }`.
 * `key` is the INKEY$ string: one character, a multi-character extended key, or ""
 * for "no key waiting". No sound is produced; `beep` is only a flag.
 *
 * `echo` is the string the original has on screen at (Row, Col) after the key is
 * handled: while typing `Result$ + "_" + 4 spaces` (line 1113, printed at the top of
 * each pass), at the end `Result$ + " "` (line 1169).
 */
import { cint } from './qb-math.ts';

export interface GetNumState {
  /** Result$ */
  readonly result: string;
  /** Done */
  readonly done: boolean;
}

export interface GetNumStep {
  readonly state: GetNumState;
  readonly echo: string;
  readonly beep: boolean;
  readonly done: boolean;
  /** VAL(Result$); meaningful once done, but always reported. */
  readonly value: number;
}

/** QBasic VAL on the strings GetNum# can build (digits and at most one "."). */
export function val(s: string): number {
  const n = parseFloat(s);
  return Number.isNaN(n) ? 0 : n;
}

function echoOf(state: GetNumState): string {
  return state.done ? state.result + ' ' : state.result + '_' + '    ';
}

/** Lines 1099-1113: Result$ = "", Done = FALSE, then the first PRINT. */
export function getNumStart(): GetNumStep {
  const state: GetNumState = { result: '', done: false };
  return { state, echo: echoOf(state), beep: false, done: false, value: 0 };
}

/** One DO-loop pass (lines 1107-1163) that has read `key` (line 1117). */
export function getNumKey(state: GetNumState, key: string): GetNumStep {
  let { result, done } = state;
  let beep = false;
  if (!done) {
    if (key.length === 1 && key >= '0' && key <= '9') {
      result += key; // 1121-1123
    } else if (key === '.') {
      if (!result.includes('.')) result += key; // 1125-1131
    } else if (key === '\r') {
      if (val(result) > 360) result = ''; // 1133-1137
      else done = true; // 1141
    } else if (key === '\b') {
      if (result.length > 0) result = result.slice(0, -1); // 1145-1151
    } else if (key.length > 0) {
      beep = true; // 1153-1157
    }
  }
  const next: GetNumState = { result, done };
  return { state: next, echo: echoOf(next), beep, done, value: val(result) };
}

/**
 * Line 1103: the keyboard buffer is drained before any key is read, so keys that
 * were queued before the prompt appeared are discarded. Feed `buffered` (dropped)
 * and then `typed` (processed in order, stopping once done).
 */
export function runGetNum(buffered: readonly string[], typed: readonly string[]): GetNumStep {
  void buffered; // shortcut: flush is modelled as discarding; kept as a parameter to document it
  let step = getNumStart();
  for (const k of typed) {
    if (step.done) break;
    step = getNumKey(step.state, k);
  }
  return step;
}

/** `Angle# = GetNum#`: DOUBLE, decimals kept (source line 619). */
export function toAngle(value: number): number {
  return value;
}

/** `Velocity = GetNum#`: INTEGER variable, so the double is CINT-rounded (line 627). */
export function toVelocity(value: number): number {
  return cint(value);
}
