// Build GORILLA_TEXT.BAS / GORILLA_TEXT2.BAS: a copy of the original patched to capture the TEXT screens and typed-input screens on real QBasic.
// Node version of the former make-text-oracle.ps1 (removed); wrote the same bytes. Usage: node tools/dos/make-text-oracle.mjs [--source <GORILLA.BAS>] [--out-dir <dir>]
/* global process, console, URL */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { BasPatch, readTemplate } from '../lib/bas-patch.mjs';
import { findGorillaBas } from '../lib/locate.mjs';
import { evidenceDir, repoRoot } from '../lib/paths.mjs';
import { readLines } from '../lib/textio.mjs';

const TAIL = new URL('templates/text-tail.tpl', import.meta.url);

/** Patch the source lines (in place) and return the file bytes. */
export function patch(lines, scenario = 1) {
  const p = new BasPatch(lines);
  p.expect(97, "DECLARE FUNCTION CalcDelay*");
  p.expect(207, "DIM SHARED MachSpeed*");
  p.expect(227, "GOSUB InitVars");
  p.expect(249, "a = 1");
  p.expect(257, "CLS");
  p.expect(277, "CGABanana:");
  p.after(97, "DECLARE FUNCTION CalcDelay*", ["DECLARE SUB ZtInit ()", "DECLARE SUB ZtKeys (s$)", "DECLARE SUB ZtFeed ()", "DECLARE SUB ZtDump (kind$, g)", "DECLARE SUB ZtIdle (r$)", "DECLARE SUB ZtFinish ()"]);
  p.after(207, "DIM SHARED MachSpeed*", ["DIM SHARED ZtQ(1 TO 12) AS STRING, ZtQi, ZtN, ZtGi, ZtDone, ZtTag AS STRING"]);
  p.after(227, "GOSUB InitVars", ["  ZtInit", "  ON ERROR GOTO OracleErr"]);
  p.replace(339, "MachSpeed = CalcDelay", ["  MachSpeed = 1  ' CalcDelay skipped"]);
  p.removePlay();
  p.replace(2081, "s# = TIMER", ["  EXIT SUB  ' Rest skipped"]);
  p.replace(1393, "SparklePause", ["  ZtTag = \"intro\"", "  SparklePause"]);
  p.replace(1813, "SparklePause", ["  ZtTag = \"gameover\"", "  SparklePause"]);
  p.after(2233, "NEXT b", ["      ZtDump ZtTag + \"-sp\" + LTRIM$(STR$(a)), 0"]);
  p.after(2235, "NEXT a", ["    EXIT SUB  ' one pass only"]);
  p.replace(1025, "LINE INPUT \"Name of Player 1*", ["  ZtFeed", p.line(1025), "  ZtDump \"name1\", 0"]);
  p.replace(1041, "LINE INPUT \"Name of Player 2*", ["  ZtFeed", p.line(1041), "  ZtDump \"name2\", 0"]);
  p.replace(1061, "INPUT \"Play to how many*", ["    ZtFeed", p.line(1061), "    ZtDump \"points\", 0"]);
  p.replace(1077, "INPUT \"Gravity in*", ["    ZtFeed", p.line(1077), "    ZtDump \"gravity\", 0"]);
  p.replace(1117, "Kbd$ = INKEY$", ["    Kbd$ = INKEY$", "    IF Kbd$ = \"\" THEN ZtIdle Result$"]);
  p.replace(1203, "DO WHILE Char$ = \"\"", ["  ZtDump \"choice\", 0", "  ZtKeys \"p\"", "  DO WHILE Char$ = \"\""]);
  p.replace(1741, "RANDOMIZE (TIMER)", ["    RANDOMIZE 2024"]);
  p.replace(1753, "J = 1 - J", ["      IF ZtDone THEN TotalWins(1) = 2: TotalWins(2) = 1: i = NumGames: EXIT DO", "      J = 1 - J"]);
  p.after(249, "a = 1", ["ZtDump \"again\", 0", "ZtKeys \"n\""]);
  p.after(257, "CLS", ["ZtFinish"]);
  // error handler goes before CGABanana: (line 277, above all edits, so nothing shifts)
  p.insert(276, ["OracleErr:", "  OPEN \"ERROR.TXT\" FOR OUTPUT AS #9", "  PRINT #9, \"error\"; ERR; \"erl\"; ERL", "  CLOSE #9", "  SYSTEM", ""]);
  const sub = (name) => readTemplate(new URL(`templates/${name}${scenario === 2 ? 2 : 1}.tpl`, import.meta.url));
  const tail = readTemplate(TAIL).replace('__INITQ__', () => sub('text-initq')).replace('__IDLE__', () => sub('text-idle'));
  return p.render(tail);
}

export function makeTextOracle({ source, outDir, scenario = 1, root = repoRoot() } = {}) {
  const src = findGorillaBas({ flag: source, root });
  const dir = outDir || path.join(evidenceDir(root), 'dos/oracle');
  mkdirSync(dir, { recursive: true });
  const lines = readLines(src);
  const bytes = patch(lines, scenario);
  const file = path.join(dir, scenario === 2 ? 'GORILLA_TEXT2.BAS' : 'GORILLA_TEXT.BAS');
  writeFileSync(file, bytes);
  return { file, bytes, lineCount: lines.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { source: { type: 'string' }, 'out-dir': { type: 'string' }, scenario: { type: 'string', default: '1' } } });
  try {
    const r = makeTextOracle({ source: values.source, outDir: values['out-dir'], scenario: Number(values.scenario) });
    console.log(`wrote ${path.basename(r.file)} (${r.lineCount} lines + tail)`);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
