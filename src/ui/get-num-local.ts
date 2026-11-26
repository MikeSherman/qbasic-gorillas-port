/**
 * QB VAL() and one GetNum# keystroke (GORILLA.BAS 1097-1175).
 *
 * shortcut: local stand-in for the pure reducer being written as src/sim/get-num.ts on main;
 * replace this file with calls to that one once it lands.
 */

/** VAL(s$): the leading number, 0 if none. */
export function qbVal(s: string): number {
  const m = /^\s*[+-]?(\d+\.?\d*|\.\d+)([eEdD][+-]?\d+)?/.exec(s);
  return m ? Number(m[0].replace(/[dD]/, 'e')) : 0;
}

export interface GetNumResult {
  text: string;
  done: boolean;
}

/** One INKEY$ key (browser KeyboardEvent.key spelling) applied to the typed text. */
export function getNumKey(text: string, key: string): GetNumResult {
  if (key.length === 1 && key >= '0' && key <= '9') return { text: text + key, done: false };
  if (key === '.') return { text: text.includes('.') ? text : text + '.', done: false };
  if (key === 'Enter') return qbVal(text) > 360 ? { text: '', done: false } : { text, done: true };
  if (key === 'Backspace') return { text: text.slice(0, -1), done: false };
  return { text, done: false }; // BEEP (sound is out of scope)
}
