// Build GORILLA_oracle.BAS (the opening-frame oracle for QB64) from a COPY of the original GORILLA.BAS (never edits the original).
// Node port of the former make-oracle.ps1; writes the same bytes. Usage: node tools/oracle/make-oracle.mjs [--source <GORILLA.BAS>] [--out-dir <dir>]
// Edits (1-based line numbers in GORILLA.BAS, checked by expect):
//   229 Intro, 233 GetInputs -> skipped / hardcoded names
//   235 GorillaIntro        -> KEPT (it calls SetScreen = the PALETTE remap, and builds the gorilla sprites)
//   1203-1207 GorillaIntro key wait -> Char$ = "P" (play, no intro animation)
//   1741 RANDOMIZE (TIMER)  -> RANDOMIZE VAL(seed from COMMAND$)
//   after 1747 DoSun        -> HUD (as the game prints it), dump attr + palette, SYSTEM
// Command line of the exe:  <seed> [nohud]
/* global process, console */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { BasPatch } from '../lib/bas-patch.mjs';
import { findGorillaBas } from '../lib/locate.mjs';
import { evidenceDir, repoRoot } from '../lib/paths.mjs';
import { readLines } from '../lib/textio.mjs';

const HANDLER = [
  "OracleErr:",
  "  e$ = LTRIM$(COMMAND$): esp = INSTR(e$, \" \"): IF esp THEN e$ = LEFT$(e$, esp - 1)",
  "  OPEN \"oracle-\" + e$ + \".err\" FOR OUTPUT AS #9",
  "  PRINT #9, \"error\"; ERR; \"line\"; _ERRORLINE",
  "  CLOSE #9",
  "  SYSTEM 1",
  "",
];

const INJECT = [
  "    IF INSTR(opt$, \"nohud\") = 0 THEN",
  "      LOCATE 1, 1",
  "      PRINT Player1$",
  "      LOCATE 1, (MaxCol - 1 - LEN(Player2$))",
  "      PRINT Player2$",
  "      Center 23, LTRIM$(STR$(TotalWins(1))) + \">Score<\" + LTRIM$(STR$(TotalWins(2)))",
  "    END IF",
  "    fo& = FREEFILE",
  "    OPEN \"oracle-\" + seed$ + \".attr\" FOR OUTPUT AS #fo&: CLOSE #fo&",
  "    OPEN \"oracle-\" + seed$ + \".attr\" FOR BINARY AS #fo&",
  "    FOR py& = 0 TO 349",
  "      r$ = \"\"",
  "      FOR px& = 0 TO 639",
  "        r$ = r$ + CHR$(POINT(px&, py&))",
  "      NEXT px&",
  "      PUT #fo&, , r$",
  "    NEXT py&",
  "    CLOSE #fo&",
  "    OPEN \"oracle-\" + seed$ + \".pal\" FOR OUTPUT AS #fo&: CLOSE #fo&",
  "    OPEN \"oracle-\" + seed$ + \".pal\" FOR BINARY AS #fo&",
  "    p$ = \"\"",
  "    FOR pc& = 0 TO 15",
  "      cv& = _PALETTECOLOR(pc&)",
  "      p$ = p$ + CHR$(_RED32(cv&)) + CHR$(_GREEN32(cv&)) + CHR$(_BLUE32(cv&))",
  "    NEXT pc&",
  "    PUT #fo&, , p$",
  "    CLOSE #fo&",
  "    OPEN \"oracle-\" + seed$ + \".json\" FOR OUTPUT AS #fo&",
  "    q$ = CHR$(34)",
  "    PRINT #fo&, \"{\" + q$ + \"seed\" + q$ + \":\" + seed$ + \",\" + q$ + \"wind\" + q$ + \":\" + LTRIM$(STR$(Wind)) + \",\" + q$ + \"lastBuilding\" + q$ + \":\" + LTRIM$(STR$(LastBuilding)) + \",\" + q$ + \"gorillas\" + q$ + \":[[\" + LTRIM$(STR$(GorillaX(1))) + \",\" + LTRIM$(STR$(GorillaY(1))) + \"],[\" + LTRIM$(STR$(GorillaX(2))) + \",\" + LTRIM$(STR$(GorillaY(2))) + \"]],\" + q$ + \"buildingsTopLeft\" + q$ + \":[\";",
  "    FOR bi& = 1 TO LastBuilding + 1",
  "      PRINT #fo&, \"[\" + LTRIM$(STR$(BCoor(bi&).XCoor)) + \",\" + LTRIM$(STR$(BCoor(bi&).YCoor)) + \"]\" + MID$(\",\", 1, -(bi& <= LastBuilding));",
  "    NEXT bi&",
  "    PRINT #fo&, \"]}\"",
  "    CLOSE #fo&",
  "    SYSTEM",
];

const TAIL = ['', 'FUNCTION FnRan (x)', '  FnRan = INT(RND(1) * x) + 1', 'END FUNCTION', ''];

/** Patch the source lines (in place) and return the file bytes and the line count before the tail. */
export function patch(lines) {
  const p = new BasPatch(lines);
  p.expect(211, 'DEF FnRan*');
  p.expect(229, 'Intro');
  p.expect(233, 'GetInputs*');
  p.expect(1203, 'DO WHILE Char$ = ""');
  p.expect(1205, 'Char$ = INKEY$');
  p.expect(1207, 'LOOP');
  p.expect(1741, 'RANDOMIZE (TIMER)');
  p.expect(1747, 'DoSun SUNHAPPY');

  lines[211 - 1] = "  ' DEF FnRan replaced by FUNCTION appended at end (QB64 lacks DEF FN)";
  lines[229 - 1] = "  MaxCol = 80  ' Intro skipped; Intro SUB is what sets MaxCol (HUD LOCATE for Player2 needs it)\r\n  ON ERROR GOTO OracleErr";
  lines[233 - 1] = '  Name1$ = "Player 1": Name2$ = "Player 2": NumGames = 3';
  lines[1203 - 1] = '  Char$ = "P"';
  lines[1205 - 1] = "  ' (key wait removed)";
  lines[1207 - 1] = "  ' (key wait removed)";
  // SetScreen (inside GorillaIntro) runs ON ERROR GOTO 0, which disarms the line-229 handler; re-arm it here, inside PlayGame.
  lines[1741 - 1] = [
    '    ON ERROR GOTO OracleErr',
    '    seed$ = LTRIM$(RTRIM$(COMMAND$)): opt$ = "": sp = INSTR(seed$, " "): IF sp THEN opt$ = MID$(seed$, sp + 1): seed$ = LEFT$(seed$, sp - 1)',
    '    RANDOMIZE VAL(seed$)',
  ].join('\r\n');

  p.insert(1747, INJECT);
  // the error handler goes last (shifts later line numbers); it sits after END, before CGABanana: (line 277, above all edits)
  p.insert(276, HANDLER);
  const count = lines.length;
  // the tail is an array in the old .ps1, so the whole file ends up plain CRLF
  lines.push(...TAIL);
  return { bytes: p.render(), count };
}

export function makeOracle({ source, outDir, root = repoRoot() } = {}) {
  const src = findGorillaBas({ flag: source, root });
  const dir = outDir || path.join(evidenceDir(root), 'oracle');
  mkdirSync(dir, { recursive: true });
  const { bytes, count } = patch(readLines(src));
  const file = path.join(dir, 'GORILLA_oracle.BAS');
  writeFileSync(file, bytes);
  return { file, bytes, lineCount: count };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { source: { type: 'string' }, 'out-dir': { type: 'string' } } });
  try {
    const r = makeOracle({ source: values.source, outDir: values['out-dir'] });
    console.log(`wrote ${path.basename(r.file)} (${r.lineCount} lines)`);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
