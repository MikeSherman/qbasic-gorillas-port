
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