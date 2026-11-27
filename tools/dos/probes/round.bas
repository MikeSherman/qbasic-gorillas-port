' Rounding probe: CINT / INT / FIX / assignment to INTEGER at .5 values and at the INTEGER limits.
' An overflow gives "E<err>" (QBasic: error 6). One program for QBasic 1.1 and QB64. Port twin: tools\dos\port-probes.ts.
' Output: ROUND.TXT, then DONE.TXT.
DEFINT A-Z
DECLARE FUNCTION HexS$ (s$)
DECLARE FUNCTION Hd$ (v#)
DECLARE FUNCTION Res$ (n)
DIM SHARED errn
ON ERROR GOTO Oops
OPEN "ROUND.TXT" FOR OUTPUT AS #1
FOR i = 1 TO 17
  READ a$
  d# = VAL(a$)
  s! = d#
  ci = 0: errn = 0: ci = CINT(d#): e1$ = Res$(ci)
  ci = 0: errn = 0: ci = CINT(s!): e2$ = Res$(ci)
  ci = 0: errn = 0: ci = d#: e3$ = Res$(ci)
  ci = 0: errn = 0: ci = s!: e4$ = Res$(ci)
  PRINT #1, "round "; a$; " cintD="; e1$; " cintS="; e2$; " assignD="; e3$; " assignS="; e4$; " intD="; Hd$(INT(d#)); " fixD="; Hd$(FIX(d#)); " intS="; Hd$(INT(s!)); " fixS="; Hd$(FIX(s!))
NEXT i
CLOSE #1
OPEN "DONE.TXT" FOR OUTPUT AS #1
PRINT #1, "ok"
CLOSE #1
SYSTEM

Oops:
  IF ERR = 6 THEN
    errn = 6
    RESUME NEXT
  END IF
  OPEN "ERROR.TXT" FOR OUTPUT AS #2
  PRINT #2, "err"; ERR; "line"; ERL
  CLOSE
  SYSTEM

DATA -2.5,-1.5,-.5,.5,1.5,2.5,3.5,2.50001,-2.50001,.49999,.5000001,32767.4,32767.5,32768,-32768.4,-32768.5,-32769

FUNCTION Hd$ (v#)
  Hd$ = HexS$(MKD$(v#))
END FUNCTION

FUNCTION HexS$ (s$)
  r$ = ""
  FOR k = 1 TO LEN(s$)
    r$ = r$ + RIGHT$("0" + HEX$(ASC(MID$(s$, k, 1))), 2)
  NEXT k
  HexS$ = r$
END FUNCTION

FUNCTION Res$ (n)
  IF errn <> 0 THEN Res$ = "E" + LTRIM$(STR$(errn)) ELSE Res$ = LTRIM$(STR$(n))
END FUNCTION
