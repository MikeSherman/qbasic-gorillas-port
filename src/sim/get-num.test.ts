import { describe, it, expect } from 'vitest';
import { getNumKey, getNumStart, runGetNum, toAngle, toVelocity, val } from './get-num.ts';

/** Feed keys one by one, return every step. */
function feed(keys: string[]) {
  let step = getNumStart();
  const steps = [step];
  for (const k of keys) {
    step = getNumKey(step.state, k);
    steps.push(step);
  }
  return steps;
}
const last = (keys: string[]) => feed(keys).at(-1)!;

describe('GetNum# (GORILLA.BAS 1097-1175)', () => {
  it('starts empty and prints Result$ + "_" + 4 spaces (1099, 1113)', () => {
    const s = getNumStart();
    expect(s.echo).toBe('_    ');
    expect(s.done).toBe(false);
    expect(s.beep).toBe(false);
  });

  it('CASE "0" TO "9" appends the digit (1121-1123)', () => {
    const s = last(['4', '5']);
    expect(s.state.result).toBe('45');
    expect(s.echo).toBe('45_    ');
    expect(s.beep).toBe(false);
  });

  it('CASE "." appends once, a second "." is ignored without beep (1125-1131)', () => {
    const s = last(['1', '.', '5', '.']);
    expect(s.state.result).toBe('1.5');
    expect(s.beep).toBe(false);
    expect(last(['.']).state.result).toBe('.');
  });

  it('CASE CHR$(8) removes the last char (1145-1149), also a "."', () => {
    expect(last(['1', '.', '\b']).state.result).toBe('1');
    // after removing the ".", another "." is allowed again
    expect(last(['1', '.', '\b', '.']).state.result).toBe('1.');
  });

  it('CASE CHR$(8) on empty is a no-op without beep (1147 IF LEN > 0)', () => {
    const s = last(['\b']);
    expect(s.state.result).toBe('');
    expect(s.beep).toBe(false);
    expect(s.done).toBe(false);
  });

  it('CASE CHR$(13) with VAL <= 360 finishes; echo is Result$ + " " (1141, 1169)', () => {
    const s = last(['3', '6', '0', '\r']);
    expect(s.done).toBe(true);
    expect(s.value).toBe(360);
    expect(s.echo).toBe('360 ');
  });

  it('CASE CHR$(13) with VAL > 360 clears the entry and keeps going (1135-1137)', () => {
    const s = last(['3', '6', '1', '\r']);
    expect(s.done).toBe(false);
    expect(s.state.result).toBe('');
    expect(s.echo).toBe('_    ');
    expect(last(['3', '6', '0', '.', '5', '\r']).state.result).toBe('');
  });

  it('Enter on empty finishes with VAL("") = 0 (1135, 1173)', () => {
    const s = last(['\r']);
    expect(s.done).toBe(true);
    expect(s.value).toBe(0);
    expect(s.echo).toBe(' ');
  });

  it('CASE ELSE beeps only when a key was read (1153-1157)', () => {
    expect(last(['a']).beep).toBe(true);
    expect(last(['-']).beep).toBe(true);
    expect(last(['\x1b']).beep).toBe(true);
    expect(last(['\0H']).beep).toBe(true); // extended key = 2 chars
    expect(last(['a']).state.result).toBe('');
    expect(last(['']).beep).toBe(false); // INKEY$ = "" -> no BEEP
    expect(last(['']).state.result).toBe('');
  });

  it('beep is per key, not sticky', () => {
    const steps = feed(['a', '1']);
    expect(steps[1]!.beep).toBe(true);
    expect(steps[2]!.beep).toBe(false);
  });

  it('keys after Done are ignored (loop has exited, 1163)', () => {
    const s = last(['1', '\r', '2', 'a']);
    expect(s.state.result).toBe('1');
    expect(s.beep).toBe(false);
    expect(s.echo).toBe('1 ');
  });

  it('value is VAL(Result$): "." is 0, "5." is 5, ".5" is 0.5 (1173)', () => {
    expect(val('')).toBe(0);
    expect(val('.')).toBe(0);
    expect(val('5.')).toBe(5);
    expect(val('.5')).toBe(0.5);
    expect(last(['.', '5', '\r']).value).toBe(0.5);
  });

  it('flushes keys buffered before the prompt (1103)', () => {
    const s = runGetNum(['9', '9', '\r'], ['4', '5', '\r']);
    expect(s.value).toBe(45);
    expect(s.done).toBe(true);
  });

  it('runGetNum without Enter is not done', () => {
    expect(runGetNum([], ['7']).done).toBe(false);
  });

  it('angle keeps decimals, velocity is CINT banker-rounded (619, 627)', () => {
    expect(toAngle(last(['4', '5', '.', '5', '\r']).value)).toBe(45.5);
    expect(toVelocity(val('2.5'))).toBe(2);
    expect(toVelocity(val('3.5'))).toBe(4);
    expect(toVelocity(val('0.5'))).toBe(0);
    expect(toVelocity(val('99.4'))).toBe(99);
  });
});
