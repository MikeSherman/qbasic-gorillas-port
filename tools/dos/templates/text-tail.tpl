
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