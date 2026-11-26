# Build GORILLA_oracle.BAS from a COPY of the original (never edits the original).
# Usage: powershell -File tools\oracle\make-oracle.ps1 [-Source <original GORILLA.BAS>] [-OutDir <dir>]
# The original .BAS is NOT in the repo: see tools\oracle\README.md. Edits (1-based line numbers in GORILLA.BAS, verified):
#   229 Intro, 233 GetInputs -> skipped / hardcoded names
#   235 GorillaIntro        -> KEPT (it calls SetScreen = the PALETTE remap, and builds GorD&/GorL&/GorR& sprites)
#   1203-1207 GorillaIntro key wait -> Char$ = "P" (play, no intro animation)
#   1741 RANDOMIZE (TIMER)  -> RANDOMIZE VAL(seed from COMMAND$)
#   after 1747 DoSun        -> HUD (as the game prints it), dump attr + palette, SYSTEM
# Command line of the exe:  <seed> [nohud]
param([string]$Source = '', [string]$OutDir = '')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if (-not $Source) { $Source = if ($env:GORILLA_BAS) { $env:GORILLA_BAS } else { Join-Path $root 'evidence\oracle\GORILLA.BAS' } }
if (-not $OutDir) { $OutDir = Join-Path $root 'evidence\oracle' }
if (-not (Test-Path $Source)) { throw ('original GORILLA.BAS not found: ' + $Source + ' (pass -Source or set GORILLA_BAS; see tools\oracle\README.md)') }
New-Item -ItemType Directory -Force $OutDir | Out-Null
$src = $Source
$lines = [System.Collections.Generic.List[string]](Get-Content $src)

function Expect($n, $text) {
  if ($lines[$n - 1].Trim() -notlike $text) { throw ("line $n is '" + $lines[$n - 1].Trim() + "', expected '$text'") }
}
Expect 211 'DEF FnRan*'
Expect 229 'Intro'
Expect 233 'GetInputs*'
Expect 1203 'DO WHILE Char$ = ""'
Expect 1205 'Char$ = INKEY$'
Expect 1207 'LOOP'
Expect 1741 'RANDOMIZE (TIMER)'
Expect 1747 'DoSun SUNHAPPY'

$lines[211 - 1] = "  ' DEF FnRan replaced by FUNCTION appended at end (QB64 lacks DEF FN)"
$lines[229 - 1] = "  MaxCol = 80  ' Intro skipped; Intro SUB is what sets MaxCol (HUD LOCATE for Player2 needs it)`r`n  ON ERROR GOTO OracleErr"
$handler = @(
  'OracleErr:',
  '  e$ = LTRIM$(COMMAND$): esp = INSTR(e$, " "): IF esp THEN e$ = LEFT$(e$, esp - 1)',
  '  OPEN "oracle-" + e$ + ".err" FOR OUTPUT AS #9',
  '  PRINT #9, "error"; ERR; "line"; _ERRORLINE',
  '  CLOSE #9',
  '  SYSTEM 1',
  ''
)

$lines[233 - 1] = '  Name1$ = "Player 1": Name2$ = "Player 2": NumGames = 3'
$lines[1203 - 1] = '  Char$ = "P"'
$lines[1205 - 1] = "  ' (key wait removed)"
$lines[1207 - 1] = "  ' (key wait removed)"
# SetScreen (inside GorillaIntro) runs ON ERROR GOTO 0, which disarms the line-229 handler; re-arm it here, inside PlayGame.
$lines[1741 - 1] = '    ON ERROR GOTO OracleErr' + "`r`n" + '    seed$ = LTRIM$(RTRIM$(COMMAND$)): opt$ = "": sp = INSTR(seed$, " "): IF sp THEN opt$ = MID$(seed$, sp + 1): seed$ = LEFT$(seed$, sp - 1)' + "`r`n" + '    RANDOMIZE VAL(seed$)'

$inject = @(
  '    IF INSTR(opt$, "nohud") = 0 THEN',
  '      LOCATE 1, 1',
  '      PRINT Player1$',
  '      LOCATE 1, (MaxCol - 1 - LEN(Player2$))',
  '      PRINT Player2$',
  '      Center 23, LTRIM$(STR$(TotalWins(1))) + ">Score<" + LTRIM$(STR$(TotalWins(2)))',
  '    END IF',
  '    fo& = FREEFILE',
  '    OPEN "oracle-" + seed$ + ".attr" FOR OUTPUT AS #fo&: CLOSE #fo&',
  '    OPEN "oracle-" + seed$ + ".attr" FOR BINARY AS #fo&',
  '    FOR py& = 0 TO 349',
  '      r$ = ""',
  '      FOR px& = 0 TO 639',
  '        r$ = r$ + CHR$(POINT(px&, py&))',
  '      NEXT px&',
  '      PUT #fo&, , r$',
  '    NEXT py&',
  '    CLOSE #fo&',
  '    OPEN "oracle-" + seed$ + ".pal" FOR OUTPUT AS #fo&: CLOSE #fo&',
  '    OPEN "oracle-" + seed$ + ".pal" FOR BINARY AS #fo&',
  '    p$ = ""',
  '    FOR pc& = 0 TO 15',
  '      cv& = _PALETTECOLOR(pc&)',
  '      p$ = p$ + CHR$(_RED32(cv&)) + CHR$(_GREEN32(cv&)) + CHR$(_BLUE32(cv&))',
  '    NEXT pc&',
  '    PUT #fo&, , p$',
  '    CLOSE #fo&',
  '    OPEN "oracle-" + seed$ + ".json" FOR OUTPUT AS #fo&',
  '    q$ = CHR$(34)',
  '    PRINT #fo&, "{" + q$ + "seed" + q$ + ":" + seed$ + "," + q$ + "wind" + q$ + ":" + LTRIM$(STR$(Wind)) + "," + q$ + "lastBuilding" + q$ + ":" + LTRIM$(STR$(LastBuilding)) + "," + q$ + "gorillas" + q$ + ":[[" + LTRIM$(STR$(GorillaX(1))) + "," + LTRIM$(STR$(GorillaY(1))) + "],[" + LTRIM$(STR$(GorillaX(2))) + "," + LTRIM$(STR$(GorillaY(2))) + "]]," + q$ + "buildingsTopLeft" + q$ + ":[";',
  '    FOR bi& = 1 TO LastBuilding + 1',
  '      PRINT #fo&, "[" + LTRIM$(STR$(BCoor(bi&).XCoor)) + "," + LTRIM$(STR$(BCoor(bi&).YCoor)) + "]" + MID$(",", 1, -(bi& <= LastBuilding));',
  '    NEXT bi&',
  '    PRINT #fo&, "]}"',
  '    CLOSE #fo&',
  '    SYSTEM'
)
for ($i = $inject.Count - 1; $i -ge 0; $i--) { $lines.Insert(1747, [string]$inject[$i]) }
# Error handler goes last (shifts later line numbers); sits after END, before CGABanana: (line 277, above all edits)
for ($i = $handler.Count - 1; $i -ge 0; $i--) { $lines.Insert(276, [string]$handler[$i]) }

Set-Content -Path (Join-Path $OutDir 'GORILLA_oracle.BAS') -Value $lines -Encoding ASCII
Add-Content -Path (Join-Path $OutDir 'GORILLA_oracle.BAS') -Value @('', 'FUNCTION FnRan (x)', '  FnRan = INT(RND(1) * x) + 1', 'END FUNCTION', '')
Write-Output ("wrote GORILLA_oracle.BAS ({0} lines)" -f $lines.Count)


