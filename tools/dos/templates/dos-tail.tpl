
FUNCTION ZmPad$ (n, w)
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
  ZmBanEvery = 1
  f = FREEFILE: OPEN arg$ FOR INPUT AS #f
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
    ELSEIF LEFT$(l$, 9) = "banevery " THEN
      ZmBanEvery = VAL(MID$(l$, 10))
    ELSEIF l$ = "pointcheck" THEN
      ZmPoint = -1
    ELSEIF LEFT$(l$, 11) = "round seed " THEN
      ZmNRounds = ZmNRounds + 1: ZmSeed#(ZmNRounds) = VAL(MID$(l$, 12))
    ELSEIF LEFT$(l$, 6) = "throw " THEN
      r$ = LTRIM$(MID$(l$, 7)): sp = INSTR(r$, " ")
      ZmNThrow = ZmNThrow + 1: ZmAng#(ZmNThrow) = VAL(LEFT$(r$, sp - 1)): ZmVel(ZmNThrow) = VAL(MID$(r$, sp + 1))
    END IF
  LOOP
  CLOSE #f
  IF ZmBanEvery < 1 THEN ZmBanEvery = 1
  OPEN "EVENTS.TXT" FOR OUTPUT AS #f
  PRINT #f, "match "; ZmMatch
  CLOSE #f
END SUB

SUB ZmFinish (note$)
  f = FREEFILE
  OPEN "ENDNOTE.TXT" FOR OUTPUT AS #f
  PRINT #f, note$
  PRINT #f, ZmNEv
  CLOSE #f
  OPEN "DONE.TXT" FOR OUTPUT AS #f
  PRINT #f, "ok"
  CLOSE #f
  SYSTEM
END SUB

SUB ZmDump (kind$, st, bx#, by#, brot)
  q$ = CHR$(34)
  IF LEFT$(kind$, 1) = "~" THEN
    fr$ = "r" + LTRIM$(STR$(ZmRound)) + "-" + MID$(kind$, 2)
  ELSE
    fr$ = "r" + LTRIM$(STR$(ZmRound)) + "-t" + LTRIM$(STR$(ZmThrow)) + "-" + kind$
  END IF
  ZmIdx = ZmIdx + 1
  n$ = ZmPad$(ZmIdx, 4)
  ' bit planes: read map select = graphics controller register 4
  DEF SEG = &HA000
  FOR pl = 0 TO 3
    OUT &H3CE, 4: OUT &H3CF, pl
    BSAVE "F" + n$ + ".P" + CHR$(48 + pl), 0, 28000
  NEXT pl
  OUT &H3CE, 4: OUT &H3CF, 0
  DEF SEG
  IF ZmPoint AND ZmIdx = 1 THEN
    fo = FREEFILE
    OPEN "PT" + n$ + ".BIN" FOR OUTPUT AS #fo: CLOSE #fo
    OPEN "PT" + n$ + ".BIN" FOR BINARY AS #fo
    FOR py = 0 TO 349
      row$ = ""
      FOR px = 0 TO 639
        row$ = row$ + CHR$(POINT(px, py))
      NEXT px
      PUT #fo, , row$
    NEXT py
    CLOSE #fo
  END IF
  e$ = "{" + q$ + "frame" + q$ + ":" + q$ + fr$ + q$ + "," + q$ + "file" + q$ + ":" + q$ + "F" + n$ + q$ + "," + q$ + "round" + q$ + ":" + LTRIM$(STR$(ZmRound)) + "," + q$ + "throw" + q$ + ":" + LTRIM$(STR$(ZmThrow)) + "," + q$ + "player" + q$ + ":" + LTRIM$(STR$(ZmPlayer))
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
  f = FREEFILE
  OPEN "EVENTS.TXT" FOR APPEND AS #f
  PRINT #f, e$
  CLOSE #f
  ZmNEv = ZmNEv + 1
END SUB