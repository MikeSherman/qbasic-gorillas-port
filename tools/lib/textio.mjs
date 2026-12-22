/* global Buffer */
// Text helpers with the byte behaviour of the PowerShell 5.1 calls they replace.
import { readFileSync, writeFileSync } from 'node:fs';

/** Like `Get-Content`: split on CRLF, LF or CR; a final line break adds no empty line. Throws on a byte above 0x7F. */
export function readLines(file) {
  const buf = readFileSync(file);
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] > 0x7f) throw new Error(`${file}: byte 0x${buf[i].toString(16)} at offset ${i} is not ASCII`);
  }
  const lines = buf.toString('latin1').split(/\r\n|\n|\r/);
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/** Every line break becomes CRLF. */
export function toCrlf(text) {
  return text.replace(/\r?\n/g, '\r\n');
}

/** Write bytes exactly: a latin1 string or a Buffer, no BOM, no line-ending change. */
export function writeAscii(file, data) {
  writeFileSync(file, typeof data === 'string' ? Buffer.from(data, 'latin1') : data);
}

/** The name in the first `match <name>` line of a move file, or undefined. */
export function moveFileName(text) {
  return /^\s*match\s+(\S+)/m.exec(text)?.[1];
}
