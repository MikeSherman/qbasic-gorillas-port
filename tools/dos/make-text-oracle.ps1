# Build GORILLA_TEXT.BAS: a copy of the original GORILLA.BAS patched to capture the TEXT screens (SCREEN 0) and the
# typed-input screens on REAL QBasic 1.1 under DOSBox-X. The real INPUT, LINE INPUT and GetNum code runs; keys are stuffed into the
# BIOS keyboard buffer (0040:001E) right before each input, and the screen is dumped after the input returns.
#   text screens   : video memory B800:0000 (4000 bytes, char+attribute) -> T<nnnn>.BIN, plus cursor row/col/shape in EVENTS.TXT
#   SCREEN 9 frames: four bit planes like make-dos-oracle.ps1 -> F<nnnn>.P0..P3 (the angle/velocity prompts mid-typing)
# SparklePause is cut to one pass: it dumps each of its 5 phases (a = 1..5) and exits, so the sparkle frames are fixed.
# Scenario (one run): intro sparkle x5; name1 "Alexander"+2 backspaces; name2 empty; points "abc", "999999999999", "3";
# gravity "x", "-5", empty; V/P choice; P1 angle 45 and velocity 67<BS>0 (dumps while typing); P2 angle 75 and velocity 70;
# GAME OVER (scores forced to 2:1) sparkle x5; play again prompt.
# -Scenario 2 (GORILLA_TEXT2.BAS): long name (cut to 10), 2 rounds, gravity 5, GetNum edge cases (400 rejected, 3.5.2a, backspaces past empty,
# empty Enter, 99.9, 360, 0).
# Usage: powershell -File tools\dos\make-text-oracle.ps1 [-Source <original GORILLA.BAS>] [-OutDir <dir>] [-Scenario 1|2]
# The original .BAS is NOT in the repo. Line numbers are 1-based lines of the original (verified by Expect).
param([string]$Source = '', [string]$OutDir = '', [int]$Scenario = 1)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if (-not $Source) { $Source = if ($env:GORILLA_BAS) { $env:GORILLA_BAS } else { Join-Path $root 'evidence\oracle\GORILLA.BAS' } }
if (-not $OutDir) { $OutDir = Join-Path $root 'evidence\dos\oracle' }
if (-not (Test-Path $Source)) { throw ('original GORILLA.BAS not found: ' + $Source) }
New-Item -ItemType Directory -Force $OutDir | Out-Null
$lines = [System.Collections.Generic.List[string]](Get-Content $Source)
$nl = "`r`n"
function Expect($n, $text) { if ($lines[$n - 1].Trim() -notlike $text) { throw ("line $n is '" + $lines[$n - 1].Trim() + "', expected '$text'") } }
function Replace($n, $text, $code) { Expect $n $text; $lines[$n - 1] = ($code -join $nl) }
function After($n, $text, $code) { Expect $n $text; $lines[$n - 1] = $lines[$n - 1] + $nl + ($code -join $nl) }

Expect 97 'DECLARE FUNCTION CalcDelay*'
Expect 207 'DIM SHARED MachSpeed*'
Expect 227 'GOSUB InitVars'
Expect 249 'a = 1'
Expect 257 'CLS'
Expect 277 'CGABanana:'

After 97 'DECLARE FUNCTION CalcDelay*' @(
  'DECLARE SUB ZtInit ()', 'DECLARE SUB ZtKeys (s$)', 'DECLARE SUB ZtFeed ()', 'DECLARE SUB ZtDump (kind$, g)',
  'DECLARE SUB ZtIdle (r$)', 'DECLARE SUB ZtFinish ()')
After 207 'DIM SHARED MachSpeed*' @(
  'DIM SHARED ZtQ(1 TO 12) AS STRING, ZtQi, ZtN, ZtGi, ZtDone, ZtTag AS STRING')
After 227 'GOSUB InitVars' @('  ZtInit', '  ON ERROR GOTO OracleErr')
Replace 339 'MachSpeed = CalcDelay' '  MachSpeed = 1  '' CalcDelay skipped'
# no sound
for ($i = 0; $i -lt $lines.Count; $i++) { if ($lines[$i].TrimStart() -match '^PLAY\s') { $lines[$i] = "  ' (PLAY removed)" } }
# Rest only paces
Replace 2081 's# = TIMER' '  EXIT SUB  '' Rest skipped'
# the intro and game-over sparkle: one pass, dump each phase
Replace 1393 'SparklePause' @('  ZtTag = "intro"', '  SparklePause')
Replace 1813 'SparklePause' @('  ZtTag = "gameover"', '  SparklePause')
After 2233 'NEXT b' '      ZtDump ZtTag + "-sp" + LTRIM$(STR$(a)), 0'
After 2235 'NEXT a' '    EXIT SUB  '' one pass only'
# GetInputs: real LINE INPUT / INPUT with stuffed keys
Replace 1025 'LINE INPUT "Name of Player 1*' @('  ZtFeed', $lines[1024], '  ZtDump "name1", 0')
Replace 1041 'LINE INPUT "Name of Player 2*' @('  ZtFeed', $lines[1040], '  ZtDump "name2", 0')
Replace 1061 'INPUT "Play to how many*' @('    ZtFeed', $lines[1060], '    ZtDump "points", 0')
Replace 1077 'INPUT "Gravity in*' @('    ZtFeed', $lines[1076], '    ZtDump "gravity", 0')
# GetNum idle point: the keys typed so far are on screen
Replace 1117 'Kbd$ = INKEY$' @('    Kbd$ = INKEY$', '    IF Kbd$ = "" THEN ZtIdle Result$')
# V/P choice
Replace 1203 'DO WHILE Char$ = ""' @('  ZtDump "choice", 0', '  ZtKeys "p"', '  DO WHILE Char$ = ""')
# play: fixed seed, force the end after P2's throw
Replace 1741 'RANDOMIZE (TIMER)' '    RANDOMIZE 2024'
Replace 1753 'J = 1 - J' @('      IF ZtDone THEN TotalWins(1) = 2: TotalWins(2) = 1: i = NumGames: EXIT DO', '      J = 1 - J')
# play again
After 249 'a = 1' @('ZtDump "again", 0', 'ZtKeys "n"')
After 257 'CLS' 'ZtFinish'

$handler = @('OracleErr:', '  OPEN "ERROR.TXT" FOR OUTPUT AS #9', '  PRINT #9, "error"; ERR; "erl"; ERL', '  CLOSE #9', '  SYSTEM', '')
for ($i = $handler.Count - 1; $i -ge 0; $i--) { $lines.Insert(276, [string]$handler[$i]) }

$initQ = if ($Scenario -eq 2) { @'
  ZtQ(1) = "Alexandria t" + CHR$(13)
  ZtQ(2) = "Bo" + CHR$(13)
  ZtQ(3) = "2" + CHR$(13)
  ZtQ(4) = "5" + CHR$(13)
'@ } else { @'
  ZtQ(1) = "Alexander" + CHR$(8) + CHR$(8) + CHR$(13)
  ZtQ(2) = CHR$(13)
  ZtQ(3) = "abc" + CHR$(13)
  ZtQ(4) = "999999999999" + CHR$(13)
  ZtQ(5) = "3" + CHR$(13)
  ZtQ(6) = "x" + CHR$(13)
  ZtQ(7) = "-5" + CHR$(13)
  ZtQ(8) = CHR$(13)

'@ }
$idle = if ($Scenario -eq 2) { @'
  SELECT CASE ZtGi
    CASE 1: ZtDump "p1-angle-empty", 1: ZtKeys "400"
    CASE 2: ZtDump "p1-angle-400", 1: ZtKeys CHR$(13)
    CASE 3: ZtDump "p1-angle-400-rejected", 1: ZtKeys "3.5.2a"
    CASE 4: ZtDump "p1-angle-3.52", 1: ZtKeys STRING$(5, 8)
    CASE 5: ZtDump "p1-angle-bs-empty", 1: ZtKeys CHR$(13)
    CASE 6: ZtDump "p1-vel-empty", 1: ZtKeys "99.9"
    CASE 7: ZtDump "p1-vel-99.9", 1: ZtKeys CHR$(13)
    CASE 8: ZtDump "p2-angle-empty", 1: ZtKeys "360"
    CASE 9: ZtDump "p2-angle-360", 1: ZtKeys CHR$(13)
    CASE 10: ZtDump "p2-vel-empty", 1: ZtKeys "0"
    CASE 11: ZtDump "p2-vel-0", 1: ZtKeys CHR$(13): ZtDone = -1
  END SELECT
'@ } else { @'
  SELECT CASE ZtGi
    CASE 1: ZtDump "p1-angle-empty", 1: ZtKeys "45"
    CASE 2: ZtDump "p1-angle-45", 1: ZtKeys CHR$(13)
    CASE 3: ZtDump "p1-vel-empty", 1: ZtKeys "67" + CHR$(8) + "0"
    CASE 4: ZtDump "p1-vel-60", 1: ZtKeys CHR$(13)
    CASE 5: ZtDump "p2-angle-empty", 1: ZtKeys "75"
    CASE 6: ZtDump "p2-angle-75", 1: ZtKeys CHR$(13)
    CASE 7: ZtDump "p2-vel-empty", 1: ZtKeys "70"
    CASE 8: ZtDump "p2-vel-70", 1: ZtKeys CHR$(13): ZtDone = -1
  END SELECT

'@ }
$tail = @'

SUB ZtInit
__INITQ__
  ZtQi = 0
  f = FREEFILE
  OPEN "EVENTS.TXT" FOR OUTPUT AS #f
  PRINT #f, "text oracle"
  CLOSE #f
END SUB

SUB ZtKeys (s$)
  DEF SEG = &H40
  n = LEN(s$)
  FOR q = 1 TO n
    c = ASC(MID$(s$, q, 1))
    POKE &H1E + 2 * (q - 1), c
    POKE &H1F + 2 * (q - 1), 57
  NEXT q
  POKE &H1A, &H1E: POKE &H1B, 0
  POKE &H1C, &H1E + 2 * n: POKE &H1D, 0
  DEF SEG
END SUB

SUB ZtFeed
  ZtQi = ZtQi + 1
  ZtKeys ZtQ(ZtQi)
END SUB

SUB ZtIdle (r$)
  ZtGi = ZtGi + 1
__IDLE__
END SUB

SUB ZtFinish
  f = FREEFILE
  OPEN "DONE.TXT" FOR OUTPUT AS #f
  PRINT #f, "ok"
  CLOSE #f
  SYSTEM
END SUB

SUB ZtDump (kind$, g)
  q$ = CHR$(34)
  ZtN = ZtN + 1
  n$ = LTRIM$(STR$(ZtN))
  n$ = STRING$(4 - LEN(n$), "0") + n$
  rw = CSRLIN: cl = POS(0)
  DEF SEG = &H40
  cs = PEEK(&H460) * 256 + PEEK(&H461)
  DEF SEG
  IF g THEN
    DEF SEG = &HA000
    FOR pl = 0 TO 3
      OUT &H3CE, 4: OUT &H3CF, pl
      BSAVE "F" + n$ + ".P" + CHR$(48 + pl), 0, 28000
    NEXT pl
    OUT &H3CE, 4: OUT &H3CF, 0
    DEF SEG
  ELSE
    DEF SEG = &HB800
    BSAVE "T" + n$ + ".BIN", 0, 4000
    DEF SEG
  END IF
  f = FREEFILE
  OPEN "EVENTS.TXT" FOR APPEND AS #f
  PRINT #f, "{" + q$ + "frame" + q$ + ":" + q$ + kind$ + q$ + "," + q$ + "file" + q$ + ":" + q$ + n$ + q$ + "," + q$ + "g" + q$ + ":" + LTRIM$(STR$(g)) + "," + q$ + "row" + q$ + ":" + LTRIM$(STR$(rw)) + "," + q$ + "col" + q$ + ":" + LTRIM$(STR$(cl)) + "," + q$ + "cursor" + q$ + ":" + LTRIM$(STR$(cs)) + "}"
  CLOSE #f
END SUB
'@
$tail = $tail.Replace('__INITQ__', $initQ).Replace('__IDLE__', $idle)
$out = Join-Path $OutDir $(if ($Scenario -eq 2) { 'GORILLA_TEXT2.BAS' } else { 'GORILLA_TEXT.BAS' })
Set-Content -Path $out -Value $lines -Encoding ASCII
Add-Content -Path $out -Value $tail -Encoding ASCII
Write-Output ("wrote GORILLA_TEXT.BAS ({0} lines + tail)" -f $lines.Count)


