// Build GORILLA_match.BAS (a scripted-MATCH oracle for QB64) from a COPY of the original GORILLA.BAS (never edits the original).
// Node port of tools/oracle/make-match-oracle.ps1; writes the same bytes. Usage: node tools/oracle/make-match-oracle.mjs [--source <GORILLA.BAS>] [--out-dir <dir>]
/* global process, console, URL */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { BasPatch, readTemplate } from '../lib/bas-patch.mjs';
import { findGorillaBas } from '../lib/locate.mjs';
import { evidenceDir, repoRoot } from '../lib/paths.mjs';
import { readLines } from '../lib/textio.mjs';

const TAIL = new URL('templates/match-tail.tpl', import.meta.url);

/** Patch the source lines (in place) and return the file bytes. */
export function patch(lines) {
  const p = new BasPatch(lines);
  p.expect(207, "DIM SHARED MachSpeed*");
  p.expect(211, "DEF FnRan*");
  p.expect(229, "Intro");
  p.expect(233, "GetInputs*");
  p.expect(277, "CGABanana:");
  p.expect(339, "MachSpeed = CalcDelay");
  p.expect(1203, "DO WHILE Char$ = \"\"");
  p.expect(1205, "Char$ = INKEY$");
  p.expect(1207, "LOOP");
  p.after(207, "DIM SHARED MachSpeed*", ["DIM SHARED ZmMatch AS STRING, ZmRound, ZmThrow, ZmPlayer, ZmNRounds, ZmNThrow, ZmNext, ZmBanEvery, ZmTop, ZmEv, ZmNEv, ZmMode, ZmPalDone", "DIM SHARED ZmSeed#(1 TO 20), ZmAng#(1 TO 400), ZmVel(1 TO 400), ZmGrav#, ZmRounds", "DIM SHARED ZmName1 AS STRING, ZmName2 AS STRING, ZmP1 AS STRING, ZmP2 AS STRING, ZmS1, ZmS2"]);
  p.replace(211, "DEF FnRan*", ["  ' DEF FnRan replaced by FUNCTION appended at end (QB64 lacks DEF FN)"]);
  p.replace(229, "Intro", ["  MaxCol = 80  ' Intro skipped; Intro SUB is what sets MaxCol (HUD LOCATE for Player2 needs it)", "  ON ERROR GOTO OracleErr"]);
  p.replace(233, "GetInputs*", ["  Name1$ = \"Player 1\": Name2$ = \"Player 2\"", "  gravity# = 9.8  ' GetInputs default; skipping GetInputs would leave gravity at 0", "  ZmLoad COMMAND$", "  IF ZmGrav# > 0 THEN gravity# = ZmGrav#  ' move file line \"gravity <n>\"", "  IF ZmName1 <> \"\" THEN Name1$ = LEFT$(ZmName1, 10)", "  IF ZmName2 <> \"\" THEN Name2$ = LEFT$(ZmName2, 10)", "  NumGames = ZmNRounds: IF ZmRounds > 0 THEN NumGames = ZmRounds"]);
  p.replace(339, "MachSpeed = CalcDelay", ["  MachSpeed = 1  ' CalcDelay skipped"]);
  p.replace(1203, "DO WHILE Char$ = \"\"", ["  Char$ = \"P\""]);
  p.replace(1205, "Char$ = INKEY$", ["  ' (key wait removed)"]);
  p.replace(1207, "LOOP", ["  ' (key wait removed)"]);
  p.removePlay();
  p.replace(2081, "s# = TIMER", ["  EXIT SUB  ' Rest skipped"]);
  p.after(555, "CIRCLE (x#, y#), c#, ExplosionColor", ["    ZmDump \"exp-e\" + ZmPad$(CINT(c# * 2), 2), CINT(c# * 2), 0, 0, 0"]);
  p.after(561, "CIRCLE (x#, y#), c#, BACKATTR", ["    ZmDump \"exp-c\" + ZmPad$(CINT(c# * 2), 2), CINT(c# * 2), 0, 0, 0"]);
  p.replace(619, "Angle# = GetNum#*", ["  ZmThrow = ZmThrow + 1: ZmPlayer = PlayerNum", "  IF ZmNext > ZmNThrow THEN ZmFinish \"moves exhausted\"", "  Angle# = ZmAng#(ZmNext)"]);
  p.replace(627, "Velocity = GetNum#*", ["  Velocity = ZmVel(ZmNext): ZmNext = ZmNext + 1"]);
  p.after(971, "LINE (GorillaX(PlayerHit)*", ["    ZmDump \"gx1-\" + ZmPad$(i, 2), i, 0, 0, 0"]);
  p.after(981, "CIRCLE (GorillaX(PlayerHit) + 3.5*", ["    ZmDump \"gx2-\" + ZmPad$(i, 2), i, 0, 0, 0"]);
  p.after(989, "CIRCLE (GorillaX(PlayerHit) + 3.5*", ["    ZmDump \"gx3-\" + ZmPad$(i, 2), i, 0, 0, 0"]);
  p.after(999, "ExplodeGorilla = PlayerHit", ["  ZmDump \"gx-end\", -1, 0, 0, 0"]);
  p.replace(1741, "RANDOMIZE (TIMER)", ["    ZmRound = i: ZmThrow = 0", "    ON ERROR GOTO OracleErr", "    RANDOMIZE ZmSeed#(i)"]);
  p.after(1747, "DoSun SUNHAPPY", ["    LOCATE 1, 1", "    PRINT Player1$", "    LOCATE 1, (MaxCol - 1 - LEN(Player2$))", "    PRINT Player2$", "    Center 23, LTRIM$(STR$(TotalWins(1))) + \">Score<\" + LTRIM$(STR$(TotalWins(2)))", "    ZmPlayer = 0", "    ZmDump \"~open\", -1, 0, 0, 0"]);
  p.after(1777, "IF SunHit THEN DoSun SUNHAPPY", ["      IF SunHit THEN ZmDump \"sun-reset\", -1, 0, 0, 0"]);
  p.replace(1785, "SLEEP 1", ["    ZmPlayer = 0", "    ZmDump \"~final\", -1, 0, 0, 0"]);
  p.after(1787, "NEXT i", ["  ZmPlayer = 0: ZmS1 = TotalWins(1): ZmS2 = TotalWins(2): ZmP1 = Player1$: ZmP2 = Player2$", "  ZmDump \"~gameover\", -1, 0, 0, 0", "  ZmFinish \"complete\""]);
  p.after(1867, "END IF", ["  ZmDump \"pose\", -1, 0, 0, 0"]);
  p.after(1881, "PUT (StartX, StartY), GorD&, PSET", ["  ZmDump \"armsdown\", -1, 0, 0, 0"]);
  p.replace(1999, "IF NOT SunHit THEN DoSun SUNSHOCK", ["        IF NOT SunHit THEN", "          DoSun SUNSHOCK", "          ZmDump \"sun-shock\", -1, 0, 0, 0", "        END IF"]);
  p.after(2025, "CALL DrawBan(x#, y#, rot, TRUE)", ["      IF (CLNG(t# * 10) MOD ZmBanEvery) = 0 THEN ZmDump \"ban-\" + ZmPad$(CLNG(t# * 10), 3), CLNG(t# * 10), x#, y#, rot"]);
  p.after(2041, "END IF", ["  IF ZmTop AND OnScreen AND y# <= 0 THEN IF (CLNG(t# * 10) MOD ZmBanEvery) = 0 THEN ZmDump \"top-\" + ZmPad$(CLNG(t# * 10), 3), CLNG(t# * 10), x#, y#, 0"]);
  p.after(2051, "LOOP", ["  ZmDump \"flightend\", -1, x#, y#, 0"]);
  p.after(2057, "CALL DoExplosion*", ["    ZmDump \"crater\", -1, 0, 0, 0"]);
  p.after(2285, "PUT (GorillaX(Player), GorillaY(Player)), GorL&, PSET", ["    ZmDump \"dance-\" + LTRIM$(STR$(CINT(i#))) + \"L\", -1, 0, 0, 0"]);
  p.after(2291, "PUT (GorillaX(Player), GorillaY(Player)), GorR&, PSET", ["    ZmDump \"dance-\" + LTRIM$(STR$(CINT(i#))) + \"R\", -1, 0, 0, 0"]);
  // error handler goes before CGABanana: (line 277, above all edits, so nothing shifts)
  p.insert(276, ["OracleErr:", "  OPEN \"oracle-match-error.err\" FOR OUTPUT AS #9", "  PRINT #9, \"error\"; ERR; \"line\"; _ERRORLINE", "  CLOSE #9", "  SYSTEM 1", ""]);
  return p.render(readTemplate(TAIL));
}

export function makeMatchOracle({ source, outDir, root = repoRoot() } = {}) {
  const src = findGorillaBas({ flag: source, root });
  const dir = outDir || path.join(evidenceDir(root), 'oracle');
  mkdirSync(dir, { recursive: true });
  const lines = readLines(src);
  const bytes = patch(lines);
  const file = path.join(dir, 'GORILLA_match.BAS');
  writeFileSync(file, bytes);
  return { file, bytes, lineCount: lines.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { source: { type: 'string' }, 'out-dir': { type: 'string' } } });
  try {
    const r = makeMatchOracle({ source: values.source, outDir: values['out-dir'] });
    console.log(`wrote ${path.basename(r.file)} (${r.lineCount} lines + tail)`);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
