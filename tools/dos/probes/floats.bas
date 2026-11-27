' Float probe: the arithmetic GORILLA.BAS does for the banana, as hex bytes (MKD$ / MKS$).
' One program for DOSBox-X QBasic 1.1 and QB64. Port twin: tools\dos\port-probes.ts. Output: FLOATS.TXT, then DONE.TXT.
' Line format: <label> <hex> [<hex>]   (doubles = 16 hex digits, singles = 8, little endian byte order as in memory)
DEFINT A-Z
DECLARE FUNCTION HexS$ (s$)
DECLARE FUNCTION Hd$ (v#)
DECLARE FUNCTION Hs$ (v!)
ON ERROR GOTO Oops
OPEN "FLOATS.TXT" FOR OUTPUT AS #1

pi# = 4 * ATN(1#)
PRINT #1, "pi "; Hd$(pi#)

' VAL parsing of the angle strings (QBasic's VAL is not always correctly rounded)
FOR i = 1 TO 20
  READ a$
  PRINT #1, "val "; a$; " "; Hd$(VAL(a$))
NEXT i
RESTORE AngleData

' COS / SIN at the angles the game uses (Angle# / 180 * pi#), and P2's mirror 180 - Angle#
FOR i = 1 TO 20
  READ a$
  a# = VAL(a$)
  r# = a# / 180 * pi#
  PRINT #1, "cs "; a$; " "; Hd$(r#); " "; Hd$(COS(r#)); " "; Hd$(SIN(r#))
  m# = 180 - a#
  r# = m# / 180 * pi#
  PRINT #1, "csmirror "; a$; " "; Hd$(r#); " "; Hd$(COS(r#)); " "; Hd$(SIN(r#))
NEXT i

' InitXVel# = COS(Angle#) * Velocity, InitYVel# = SIN(Angle#) * Velocity (Velocity is an INTEGER)
FOR i = 1 TO 6
  READ a$
  a# = VAL(a$)
  r# = a# / 180 * pi#
  FOR v = 1 TO 4
    READ vel
    ix# = COS(r#) * vel
    iy# = SIN(r#) * vel
    PRINT #1, "vel "; a$; " "; vel; " "; Hd$(ix#); " "; Hd$(iy#)
  NEXT v
NEXT i

' SQR
FOR i = 1 TO 8
  READ q$
  PRINT #1, "sqr "; q$; " "; Hd$(SQR(VAL(q$)))
NEXT i

' sub-expressions of the banana path, assigned to doubles / singles
wind = 3: ScrHeight = 350
FOR i = 1 TO 5
  READ wind
  w1# = wind / 5
  w2! = wind / 5
  PRINT #1, "wind5 "; wind; " "; Hd$(w1#); " "; Hs$(w2!)
NEXT i
s1# = ScrHeight / 350
s2! = ScrHeight / 350
PRINT #1, "scr350 350 "; Hd$(s1#); " "; Hs$(s2!)
ScrHeight = 200
s1# = ScrHeight / 350
PRINT #1, "scr350 200 "; Hd$(s1#)
t# = 0
FOR i = 1 TO 12
  t# = t# + .1
  p# = t# ^ 2
  q# = t# * t#
  PRINT #1, "t "; i; " "; Hd$(t#); " "; Hd$(p#); " "; Hd$(q#)
NEXT i

' whole banana expressions exactly as the source writes them (steps of t# += .1)
ScrHeight = 350
FOR c = 1 TO 6
  READ StartXPos, StartYPos, a$, vel, wind, gravity#
  r# = VAL(a$) / 180 * pi#
  InitXVel# = COS(r#) * vel
  InitYVel# = SIN(r#) * vel
  t# = 0
  FOR i = 1 TO 30
    t# = t# + .1
    x# = StartXPos + (InitXVel# * t#) + (.5 * (wind / 5) * t# ^ 2)
    y# = StartYPos + ((-1 * (InitYVel# * t#)) + (.5 * gravity# * t# ^ 2)) * (ScrHeight / 350)
    PRINT #1, "ban "; c; " "; i; " "; Hd$(x#); " "; Hd$(y#)
  NEXT i
NEXT c
CLOSE #1
OPEN "DONE.TXT" FOR OUTPUT AS #1
PRINT #1, "ok"
CLOSE #1
SYSTEM

Oops:
  OPEN "ERROR.TXT" FOR OUTPUT AS #2
  PRINT #2, "err"; ERR; "line"; ERL
  CLOSE
  SYSTEM

AngleData:
DATA 0,1,15,30,45,55,60,75,89,90,135,180,270,360
DATA 89.9,90.1,269.9,0.25,359.667,-35
DATA 55,70,200,500,1000
DATA 45,70,200,500,1000
DATA 90,70,200,500,1000
DATA 0,70,200,500,1000
DATA 180,70,200,500,1000
DATA 270,70,200,500,1000
DATA 2,3,5,10,.1,1234.5678,100,0.5
DATA -4,0,3,9,-9
DATA 100,200,45,70,3,9.8
DATA 500,150,135,70,-4,9.8
DATA 300,100,55,70,-4,9.8
DATA 200,250,90,200,0,9.8
DATA 400,120,0,100,9,5
DATA 50,300,30,360,-9,20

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

FUNCTION Hs$ (v!)
  Hs$ = HexS$(MKS$(v!))
END FUNCTION
