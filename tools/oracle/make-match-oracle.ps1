# Build GORILLA_match.BAS (a scripted-MATCH oracle) from a COPY of the original GORILLA.BAS (never edits the original).
# Usage: powershell -File tools\oracle\make-match-oracle.ps1 [-Source <original GORILLA.BAS>] [-OutDir <dir>]
# The original .BAS is NOT in the repo: see tools\oracle\README.md. Line numbers are 1-based lines of the original (verified by Expect).
# Edits are in-place replacements, so every original line number stays valid.
#   GetInputs, Intro      -> skipped (names fixed, gravity# = 9.8 as GetInputs defaults it); ZmLoad reads the move file named on the command line
#   GetNum# (619, 627)    -> next scripted angle / integer velocity
#   RANDOMIZE (TIMER)     -> RANDOMIZE <seed of this round> (explicit per-round seeds)
#   every PLAY            -> removed;  Rest -> EXIT SUB;  CalcDelay -> skipped;  SLEEP 1 -> final-frame hook
#   hooks (see FRAMES.md) -> ZmDump writes oracle-<match>-<frame>.attr and one events.json entry
# Command line of the exe:  <movefile> [banevery=K] [top] [nocheck]
param([string]$Source = '', [string]$OutDir = '')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if (-not $Source) { $Source = if ($env:GORILLA_BAS) { $env:GORILLA_BAS } else { Join-Path $root 'evidence\oracle\GORILLA.BAS' } }
if (-not $OutDir) { $OutDir = Join-Path $root 'evidence\oracle' }
if (-not (Test-Path $Source)) { throw ('original GORILLA.BAS not found: ' + $Source + ' (pass -Source or set GORILLA_BAS; see tools\oracle\README.md)') }
New-Item -ItemType Directory -Force $OutDir | Out-Null
$lines = [System.Collections.Generic.List[string]](Get-Content $Source)
$nl = "`r`n"

function Expect($n, $text) {
  if ($lines[$n - 1].Trim() -notlike $text) { throw ("line $n is '" + $lines[$n - 1].Trim() + "', expected '$text'") }
}
# Replace line n (after checking it), or keep it and append code after it.
function Replace($n, $text, $code) { Expect $n $text; $lines[$n - 1] = ($code -join $nl) }
function After($n, $text, $code) { Expect $n $text; $lines[$n - 1] = $lines[$n - 1] + $nl + ($code -join $nl) }

Expect 207 'DIM SHARED MachSpeed*'
Expect 211 'DEF FnRan*'
Expect 229 'Intro'
Expect 233 'GetInputs*'
Expect 277 'CGABanana:'
Expect 339 'MachSpeed = CalcDelay'
Expect 1203 'DO WHILE Char$ = ""'
Expect 1205 'Char$ = INKEY$'
Expect 1207 'LOOP'

After 207 'DIM SHARED MachSpeed*' @(
  'DIM SHARED ZmMatch AS STRING, ZmRound, ZmThrow, ZmPlayer, ZmNRounds, ZmNThrow, ZmNext, ZmBanEvery, ZmTop, ZmEv, ZmNEv, ZmMode, ZmPalDone',
  'DIM SHARED ZmSeed#(1 TO 20), ZmAng#(1 TO 400), ZmVel(1 TO 400), ZmGrav#, ZmRounds',
  'DIM SHARED ZmName1 AS STRING, ZmName2 AS STRING, ZmP1 AS STRING, ZmP2 AS STRING, ZmS1, ZmS2')
Replace 211 'DEF FnRan*' "  ' DEF FnRan replaced by FUNCTION appended at end (QB64 lacks DEF FN)"
Replace 229 'Intro' @('  MaxCol = 80  '' Intro skipped; Intro SUB is what sets MaxCol (HUD LOCATE for Player2 needs it)', '  ON ERROR GOTO OracleErr')
Replace 233 'GetInputs*' @('  Name1$ = "Player 1": Name2$ = "Player 2"', '  gravity# = 9.8  '' GetInputs default; skipping GetInputs would leave gravity at 0',
  '  ZmLoad COMMAND$', '  IF ZmGrav# > 0 THEN gravity# = ZmGrav#  '' move file line "gravity <n>"', '  IF ZmName1 <> "" THEN Name1$ = LEFT$(ZmName1, 10)', '  IF ZmName2 <> "" THEN Name2$ = LEFT$(ZmName2, 10)', '  NumGames = ZmNRounds: IF ZmRounds > 0 THEN NumGames = ZmRounds')
Replace 339 'MachSpeed = CalcDelay' '  MachSpeed = 1  '' CalcDelay skipped'
Replace 1203 'DO WHILE Char$ = ""' '  Char$ = "P"'
Replace 1205 'Char$ = INKEY$' "  ' (key wait removed)"
Replace 1207 'LOOP' "  ' (key wait removed)"

# no sound anywhere (QB64 would queue notes / open an audio device)
for ($i = 0; $i -lt $lines.Count; $i++) {
  if ($lines[$i].TrimStart() -match '^PLAY\s') { $lines[$i] = "  ' (PLAY removed)" }
}
# Rest only paces; the physics step is fixed, so skipping it changes no frame
Replace 2081 's# = TIMER' '  EXIT SUB  '' Rest skipped'

# frame hooks
After 555 'CIRCLE (x#, y#), c#, ExplosionColor' '    ZmDump "exp-e" + ZmPad$(CINT(c# * 2), 2), CINT(c# * 2), 0, 0, 0'
After 561 'CIRCLE (x#, y#), c#, BACKATTR' '    ZmDump "exp-c" + ZmPad$(CINT(c# * 2), 2), CINT(c# * 2), 0, 0, 0'
Replace 619 'Angle# = GetNum#*' @('  ZmThrow = ZmThrow + 1: ZmPlayer = PlayerNum', '  IF ZmNext > ZmNThrow THEN ZmFinish "moves exhausted"', '  Angle# = ZmAng#(ZmNext)')
Replace 627 'Velocity = GetNum#*' '  Velocity = ZmVel(ZmNext): ZmNext = ZmNext + 1'
After 971 'LINE (GorillaX(PlayerHit)*' '    ZmDump "gx1-" + ZmPad$(i, 2), i, 0, 0, 0'
After 981 'CIRCLE (GorillaX(PlayerHit) + 3.5*' '    ZmDump "gx2-" + ZmPad$(i, 2), i, 0, 0, 0'
After 989 'CIRCLE (GorillaX(PlayerHit) + 3.5*' '    ZmDump "gx3-" + ZmPad$(i, 2), i, 0, 0, 0'
After 999 'ExplodeGorilla = PlayerHit' '  ZmDump "gx-end", -1, 0, 0, 0'

Replace 1741 'RANDOMIZE (TIMER)' @(
  '    ZmRound = i: ZmThrow = 0',
  '    ON ERROR GOTO OracleErr',
  '    RANDOMIZE ZmSeed#(i)')
After 1747 'DoSun SUNHAPPY' @(
  '    LOCATE 1, 1',
  '    PRINT Player1$',
  '    LOCATE 1, (MaxCol - 1 - LEN(Player2$))',
  '    PRINT Player2$',
  '    Center 23, LTRIM$(STR$(TotalWins(1))) + ">Score<" + LTRIM$(STR$(TotalWins(2)))',
  '    ZmPlayer = 0',
  '    ZmDump "~open", -1, 0, 0, 0')
After 1777 'IF SunHit THEN DoSun SUNHAPPY' '      IF SunHit THEN ZmDump "sun-reset", -1, 0, 0, 0'
Replace 1785 'SLEEP 1' @('    ZmPlayer = 0', '    ZmDump "~final", -1, 0, 0, 0')
After 1787 'NEXT i' @('  ZmPlayer = 0: ZmS1 = TotalWins(1): ZmS2 = TotalWins(2): ZmP1 = Player1$: ZmP2 = Player2$', '  ZmDump "~gameover", -1, 0, 0, 0', '  ZmFinish "complete"')
After 1867 'END IF' '  ZmDump "pose", -1, 0, 0, 0'
After 1881 'PUT (StartX, StartY), GorD&, PSET' '  ZmDump "armsdown", -1, 0, 0, 0'
Replace 1999 'IF NOT SunHit THEN DoSun SUNSHOCK' @('        IF NOT SunHit THEN', '          DoSun SUNSHOCK', '          ZmDump "sun-shock", -1, 0, 0, 0', '        END IF')
After 2025 'CALL DrawBan(x#, y#, rot, TRUE)' '      IF (CLNG(t# * 10) MOD ZmBanEvery) = 0 THEN ZmDump "ban-" + ZmPad$(CLNG(t# * 10), 3), CLNG(t# * 10), x#, y#, rot'
After 2041 'END IF' '  IF ZmTop AND OnScreen AND y# <= 0 THEN IF (CLNG(t# * 10) MOD ZmBanEvery) = 0 THEN ZmDump "top-" + ZmPad$(CLNG(t# * 10), 3), CLNG(t# * 10), x#, y#, 0'
After 2051 'LOOP' '  ZmDump "flightend", -1, x#, y#, 0'
After 2057 'CALL DoExplosion*' '    ZmDump "crater", -1, 0, 0, 0'
After 2285 'PUT (GorillaX(Player), GorillaY(Player)), GorL&, PSET' '    ZmDump "dance-" + LTRIM$(STR$(CINT(i#))) + "L", -1, 0, 0, 0'
After 2291 'PUT (GorillaX(Player), GorillaY(Player)), GorR&, PSET' '    ZmDump "dance-" + LTRIM$(STR$(CINT(i#))) + "R", -1, 0, 0, 0'

# error handler goes before CGABanana: (line 277, above all edits, so nothing shifts)
$handler = @(
  'OracleErr:',
  '  OPEN "oracle-match-error.err" FOR OUTPUT AS #9',
  '  PRINT #9, "error"; ERR; "line"; _ERRORLINE',
  '  CLOSE #9',
  '  SYSTEM 1',
  ''
)
for ($i = $handler.Count - 1; $i -ge 0; $i--) { $lines.Insert(276, [string]$handler[$i]) }

$tail = @'

FUNCTION FnRan (x)
  FnRan = INT(RND(1) * x) + 1
END FUNCTION

FUNCTION ZmPad$ (n, w)
  ' pad to at least w digits, never cut: step 1000 is ban-1000 (RIGHT$ used to wrap it to ban-000)
  s$ = LTRIM$(STR$(n))
  IF LEN(s$) < w THEN s$ = STRING$(w - LEN(s$), "0") + s$
  ZmPad$ = s$
END FUNCTION

FUNCTION ZmNum$ (v#)
  s$ = LTRIM$(STR$(v#))
  IF LEFT$(s$, 1) = "." THEN s$ = "0" + s$
  IF LEFT$(s$, 2) = "-." THEN s$ = "-0" + MID$(s$, 2)
  p = INSTR(s$, "D"): IF p THEN MID$(s$, p, 1) = "e"
  ZmNum$ = s$
END FUNCTION

FUNCTION ZmHex$ (v#)
  d$ = MKD$(v#): h$ = ""
  FOR q = 1 TO 8
    h$ = h$ + RIGHT$("0" + HEX$(ASC(MID$(d$, q, 1))), 2)
  NEXT q
  ZmHex$ = h$
END FUNCTION

SUB ZmLoad (arg$)
  a$ = LTRIM$(RTRIM$(arg$)): ZmBanEvery = 1: ZmTop = 0
  sp = INSTR(a$, " ")
  IF sp THEN
    o$ = MID$(a$, sp + 1): a$ = LEFT$(a$, sp - 1)
    kp = INSTR(o$, "banevery="): IF kp THEN ZmBanEvery = VAL(MID$(o$, kp + 9))
    IF INSTR(o$, "top") THEN ZmTop = -1  ' also dump top-<S> frames (banana above the screen)
    IF INSTR(o$, "nocheck") THEN ZmMode = 1  ' probing only: trust the memimage path, skip the POINT self-check
  END IF
  IF ZmBanEvery < 1 THEN ZmBanEvery = 1
  f = FREEFILE: OPEN a$ FOR INPUT AS #f
  ZmNext = 1
  DO UNTIL EOF(f)
    LINE INPUT #f, l$
    h = INSTR(l$, "#"): IF h THEN l$ = LEFT$(l$, h - 1)
    l$ = LTRIM$(RTRIM$(l$))
    IF LEFT$(l$, 6) = "match " THEN
      ZmMatch = LTRIM$(MID$(l$, 7))
    ELSEIF LEFT$(l$, 6) = "name1 " THEN
      ZmName1 = LTRIM$(MID$(l$, 7))
    ELSEIF LEFT$(l$, 6) = "name2 " THEN
      ZmName2 = LTRIM$(MID$(l$, 7))
    ELSEIF LEFT$(l$, 7) = "rounds " THEN
      ZmRounds = VAL(MID$(l$, 8))
    ELSEIF LEFT$(l$, 8) = "gravity " THEN
      ZmGrav# = VAL(MID$(l$, 9))
    ELSEIF LEFT$(l$, 11) = "round seed " THEN
      ZmNRounds = ZmNRounds + 1: ZmSeed#(ZmNRounds) = VAL(MID$(l$, 12))
    ELSEIF LEFT$(l$, 6) = "throw " THEN
      r$ = LTRIM$(MID$(l$, 7)): sp = INSTR(r$, " ")
      ZmNThrow = ZmNThrow + 1: ZmAng#(ZmNThrow) = VAL(LEFT$(r$, sp - 1)): ZmVel(ZmNThrow) = VAL(MID$(r$, sp + 1))
    END IF
  LOOP
  CLOSE #f
  ZmEv = FREEFILE
  OPEN "oracle-" + ZmMatch + "-events.json" FOR OUTPUT AS #ZmEv
  PRINT #ZmEv, "{" + CHR$(34) + "match" + CHR$(34) + ":" + CHR$(34) + ZmMatch + CHR$(34) + "," + CHR$(34) + "events" + CHR$(34) + ":[";
END SUB

SUB ZmFinish (note$)
  q$ = CHR$(34)
  IF ZmMode = 2 THEN dm$ = "point" ELSE dm$ = "memimage"
  PRINT #ZmEv, "]," + q$ + "end" + q$ + ":" + q$ + note$ + q$ + "," + q$ + "frames" + q$ + ":" + LTRIM$(STR$(ZmNEv)) + "," + q$ + "dumpMode" + q$ + ":" + q$ + dm$ + q$ + "}"
  CLOSE #ZmEv
  SYSTEM
END SUB

SUB ZmDump (kind$, st, bx#, by#, brot)
  DIM m AS _MEM
  q$ = CHR$(34)
  IF LEFT$(kind$, 1) = "~" THEN
    fr$ = "r" + LTRIM$(STR$(ZmRound)) + "-" + MID$(kind$, 2)
  ELSE
    fr$ = "r" + LTRIM$(STR$(ZmRound)) + "-t" + LTRIM$(STR$(ZmThrow)) + "-" + kind$
  END IF
  buf$ = SPACE$(224000)
  IF ZmMode <> 2 THEN
    m = _MEMIMAGE(0)
    IF m.SIZE = 224000 THEN _MEMGET m, m.OFFSET, buf$ ELSE ZmMode = 2
    _MEMFREE m
  END IF
  IF ZmMode = 0 THEN
    ' first dump: prove the fast path equals POINT, else fall back to POINT for the whole run
    pb$ = ""
    FOR py& = 0 TO 349
      FOR px& = 0 TO 639
        pb$ = pb$ + CHR$(POINT(px&, py&))
      NEXT px&
    NEXT py&
    IF pb$ = buf$ THEN ZmMode = 1 ELSE ZmMode = 2: buf$ = pb$
  ELSEIF ZmMode = 2 THEN
    buf$ = ""
    FOR py& = 0 TO 349
      FOR px& = 0 TO 639
        buf$ = buf$ + CHR$(POINT(px&, py&))
      NEXT px&
    NEXT py&
  END IF
  fo = FREEFILE
  OPEN "oracle-" + ZmMatch + "-" + fr$ + ".attr" FOR OUTPUT AS #fo: CLOSE #fo
  OPEN "oracle-" + ZmMatch + "-" + fr$ + ".attr" FOR BINARY AS #fo
  PUT #fo, , buf$
  CLOSE #fo
  IF ZmPalDone = 0 THEN
    ZmPalDone = -1
    OPEN "oracle-" + ZmMatch + ".pal" FOR OUTPUT AS #fo: CLOSE #fo
    OPEN "oracle-" + ZmMatch + ".pal" FOR BINARY AS #fo
    p$ = ""
    FOR pc& = 0 TO 15
      cv& = _PALETTECOLOR(pc&)
      p$ = p$ + CHR$(_RED32(cv&)) + CHR$(_GREEN32(cv&)) + CHR$(_BLUE32(cv&))
    NEXT pc&
    PUT #fo, , p$
    CLOSE #fo
  END IF
  e$ = "{" + q$ + "frame" + q$ + ":" + q$ + fr$ + q$ + "," + q$ + "round" + q$ + ":" + LTRIM$(STR$(ZmRound)) + "," + q$ + "throw" + q$ + ":" + LTRIM$(STR$(ZmThrow)) + "," + q$ + "player" + q$ + ":" + LTRIM$(STR$(ZmPlayer))
  IF LEFT$(kind$, 3) = "ban" THEN
    e$ = e$ + "," + q$ + "step" + q$ + ":" + LTRIM$(STR$(st)) + "," + q$ + "banana" + q$ + ":{" + q$ + "x" + q$ + ":" + ZmNum$(bx#) + "," + q$ + "y" + q$ + ":" + ZmNum$(by#) + "," + q$ + "rot" + q$ + ":" + LTRIM$(STR$(brot)) + "," + q$ + "xHex" + q$ + ":" + q$ + ZmHex$(bx#) + q$ + "," + q$ + "yHex" + q$ + ":" + q$ + ZmHex$(by#) + q$ + "}"
  ELSEIF kind$ = "flightend" THEN
    e$ = e$ + "," + q$ + "impact" + q$ + ":{" + q$ + "x" + q$ + ":" + ZmNum$(bx#) + "," + q$ + "y" + q$ + ":" + ZmNum$(by#) + "," + q$ + "xHex" + q$ + ":" + q$ + ZmHex$(bx#) + q$ + "," + q$ + "yHex" + q$ + ":" + q$ + ZmHex$(by#) + q$ + "}"
  ELSEIF kind$ = "~gameover" THEN
    e$ = e$ + "," + q$ + "final" + q$ + ":{" + q$ + "scores" + q$ + ":[" + LTRIM$(STR$(ZmS1)) + "," + LTRIM$(STR$(ZmS2)) + "]," + q$ + "names" + q$ + ":[" + q$ + ZmP1 + q$ + "," + q$ + ZmP2 + q$ + "]}"
  ELSEIF st >= 0 THEN
    e$ = e$ + "," + q$ + "idx" + q$ + ":" + LTRIM$(STR$(st))
  END IF
  e$ = e$ + "," + q$ + "wind" + q$ + ":" + LTRIM$(STR$(Wind)) + "," + q$ + "gorillas" + q$ + ":[[" + LTRIM$(STR$(GorillaX(1))) + "," + LTRIM$(STR$(GorillaY(1))) + "],[" + LTRIM$(STR$(GorillaX(2))) + "," + LTRIM$(STR$(GorillaY(2))) + "]]}"
  IF ZmNEv > 0 THEN PRINT #ZmEv, ",";
  PRINT #ZmEv, e$;
  ZmNEv = ZmNEv + 1
END SUB
'@
Set-Content -Path (Join-Path $OutDir 'GORILLA_match.BAS') -Value $lines -Encoding ASCII
Add-Content -Path (Join-Path $OutDir 'GORILLA_match.BAS') -Value $tail -Encoding ASCII
Write-Output ("wrote GORILLA_match.BAS ({0} lines + tail)" -f $lines.Count)
