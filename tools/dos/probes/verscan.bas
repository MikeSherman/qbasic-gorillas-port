' Scans conventional memory for the "Version" banner text of the running QBasic. Output: VERSCAN.TXT
' (each hit: segment:offset and 60 printable bytes). Used once to confirm QBASIC.EXE is QBasic 1.1.
OPEN "VERSCAN.TXT" FOR OUTPUT AS #1
hits = 0
FOR seg& = 0 TO &H9FFF STEP &H1000
  DEF SEG = seg&
  FOR off& = 0 TO 65519
    IF PEEK(off&) = 86 THEN
      IF PEEK(off& + 1) = 101 AND PEEK(off& + 2) = 114 AND PEEK(off& + 3) = 115 AND PEEK(off& + 4) = 105 AND PEEK(off& + 5) = 111 AND PEEK(off& + 6) = 110 THEN
        s$ = ""
        FOR k = 0 TO 40
          c = PEEK(off& + k)
          IF c >= 32 AND c < 127 THEN s$ = s$ + CHR$(c) ELSE s$ = s$ + "."
        NEXT k
        PRINT #1, HEX$(seg&); ":"; HEX$(off&); " "; s$
        hits = hits + 1
        IF hits > 40 THEN GOTO fin
      END IF
    END IF
  NEXT off&
NEXT seg&
fin:
CLOSE #1
DEF SEG
OPEN "DONE.TXT" FOR OUTPUT AS #1
PRINT #1, "ok"
CLOSE #1
SYSTEM
