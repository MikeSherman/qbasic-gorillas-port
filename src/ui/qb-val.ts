/** QB VAL(s$) for the INPUT prompts: the leading number, 0 if none. */
export function qbVal(s: string): number {
  const m = /^\s*[+-]?(\d+\.?\d*|\.\d+)([eEdD][+-]?\d+)?/.exec(s);
  return m ? Number(m[0].replace(/[dD]/, 'e')) : 0;
}
