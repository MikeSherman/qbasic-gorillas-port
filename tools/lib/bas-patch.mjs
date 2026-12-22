/* global Buffer */
// The patch engine of the four make-*-oracle builders. It does what their Expect / Replace / After functions did,
// and writes the bytes Windows PowerShell 5.1 wrote (Set-Content body, Add-Content tail):
//   body lines  : each followed by CRLF (a replaced line may hold CRLF inside it)
//   tail        : bytes untouched (the here-string keeps the line endings of the .ps1 file), then one CRLF
// Patterns are PowerShell `-like` patterns with `*` as the only wildcard, matched case-insensitively against the trimmed line.
import { readFileSync } from 'node:fs';

const CRLF = '\r\n';

function globToRegExp(pattern) {
  if (/[?[\]]/.test(pattern)) throw new Error(`pattern '${pattern}': only the * wildcard is supported`);
  const body = pattern
    .split('*')
    .map((part) => part.replace(/[.+^${}()|\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${body}$`, 'is');
}

export class BasPatch {
  /** @param {string[]} lines the original source lines (kept by reference) */
  constructor(lines) {
    this.lines = lines;
  }

  /** The current text of 1-based line n. */
  line(n) {
    return this.lines[n - 1];
  }

  /** Stop unless 1-based line n, trimmed, matches the pattern. The message is the one the .ps1 scripts gave. */
  expect(n, pattern) {
    const text = this.lines[n - 1];
    if (text === undefined) throw new Error(`line ${n} is missing, expected '${pattern}'`);
    if (!globToRegExp(pattern).test(text.trim())) throw new Error(`line ${n} is '${text.trim()}', expected '${pattern}'`);
  }

  /** Replace line n (after checking it) with the code lines. */
  replace(n, pattern, code) {
    this.expect(n, pattern);
    this.lines[n - 1] = code.join(CRLF);
  }

  /** Keep line n (after checking it) and add the code lines after it. */
  after(n, pattern, code) {
    this.expect(n, pattern);
    this.lines[n - 1] = this.lines[n - 1] + CRLF + code.join(CRLF);
  }

  /** Insert lines before 0-based index. */
  insert(index, code) {
    this.lines.splice(index, 0, ...code);
  }

  /** Every line that starts with PLAY becomes a comment (no sound anywhere). */
  removePlay() {
    for (let i = 0; i < this.lines.length; i++) {
      if (/^PLAY\s/i.test(this.lines[i].trimStart())) this.lines[i] = "  ' (PLAY removed)";
    }
  }

  /** The file bytes. `tail` is a Buffer or a latin1 string and is written untouched. */
  render(tail) {
    let out = this.lines.join(CRLF) + CRLF;
    if (tail !== undefined) out += (Buffer.isBuffer(tail) ? tail.toString('latin1') : tail) + CRLF;
    return Buffer.from(out, 'latin1');
  }
}

/** Read a template file as a latin1 string, so its line endings survive byte for byte. */
export function readTemplate(url) {
  return readFileSync(url).toString('latin1');
}
