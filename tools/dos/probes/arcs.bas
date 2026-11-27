' Arc and aspect probe for QBasic 1.1 vs QB64: ARC1..ARC6.BIN (640x350 attribute bytes by POINT). DONE.TXT at the end.
' Every arc is in its own cell so its pixel set can be read on its own. Angles are SINGLE (as GORILLA.BAS passes them).
' The JS twin that replays this exactly is tools/dos/qbasic-circle.mjs (keep the two in step).
DEFINT A-Z
DECLARE SUB Dump (n)
DECLARE SUB Sweep (n, r!, s0!, ds!, span!, cw, chh, cols, rows)
ON ERROR GOTO Oops
pi# = 4 * ATN(1#)
SCREEN 9

' ARC1..ARC3: sweeps of start angle with a fixed span (end wraps through 0 when start + span > 6.28)
CLS: Sweep 1, 10, 0, .0225, .5, 32, 25, 20, 14
CLS: Sweep 2, 9, .011, .0224, .5, 32, 25, 20, 14
CLS: Sweep 3, 5, .005, .045, 1.1, 32, 25, 20, 7
Sweep 3, 8, .02, .045, 2.3, 32, 25, 20, -7
' ARC4: radius 30, 70 arcs, span 2.5
CLS: Sweep 4, 30, .003, .09, 2.5, 64, 50, 10, 7

' ARC5: the arcs GORILLA.BAS draws, with its parameters (Scl() = CINT in SCREEN 9), at three sprite positions
CLS
FOR g = 0 TO 2
  x = 60 + g * 200: y = 40
  FOR k = 0 TO 4
    i! = k
    CIRCLE (x + CINT(i!), y + 25), 10, 15, 3 * pi# / 4, 9 * pi# / 8
    CIRCLE (x - 6 + CINT(i! - .1), y + 25), 10, 15, 15 * pi# / 8, pi# / 4
  NEXT k
  CIRCLE (x - CINT(4.9), y + 10), CINT(4.9), 12, 3 * pi# / 2, 0
  CIRCLE (x + CINT(4.9), y + 10), CINT(4.9), 12, pi#, 3 * pi# / 2
  FOR k = -5 TO -1
    i! = k
    IF g = 0 THEN
      CIRCLE (x + CINT(i! - .1), y + 14), 9, 11, 3 * pi# / 4, 5 * pi# / 4
      CIRCLE (x + CINT(4.9) + CINT(i!), y + 4), 9, 11, 7 * pi# / 4, pi# / 4
    ELSEIF g = 1 THEN
      CIRCLE (x + CINT(i! - .1), y + 4), 9, 11, 3 * pi# / 4, 5 * pi# / 4
      CIRCLE (x + CINT(4.9) + CINT(i!), y + 14), 9, 11, 7 * pi# / 4, pi# / 4
    ELSE
      CIRCLE (x + CINT(i! - .1), y + 14), 9, 11, 3 * pi# / 4, 5 * pi# / 4
      CIRCLE (x + CINT(4.9) + CINT(i!), y + 14), 9, 11, 7 * pi# / 4, pi# / 4
    END IF
  NEXT k
NEXT g
' sun parts: smile, "o" mouth, eyes, body
x = 100: y = 200
CIRCLE (x, y), 12, 14
CIRCLE (x, y), 8, 4, (210 * pi# / 180), (330 * pi# / 180)
CIRCLE (x - 3, y - 2), 1, 4
CIRCLE (x + 3, y - 2), 1, 4
x = 200
CIRCLE (x, y + 5), CINT(2.9), 4
' arcs ending exactly on octant boundaries
FOR k = 0 TO 7
  CIRCLE (300 + k * 40, 200), 15, 9 + (k MOD 6), k * pi# / 4, (k + 1) * pi# / 4 - .0001
  CIRCLE (300 + k * 40, 260), 15, 9 + (k MOD 6), k * pi# / 4 + .0001, (k + 1) * pi# / 4
NEXT k
Dump 5

' ARC6: aspect values, r = 25, one per cell
CLS
FOR k = 0 TO 19
  READ a!
  CIRCLE (40 + (k MOD 5) * 128, 35 + (k \ 5) * 86), 25, 9 + (k MOD 6), , , a!
NEXT k
Dump 6
OPEN "DONE.TXT" FOR OUTPUT AS #1
PRINT #1, "ok"
CLOSE #1
SYSTEM

Oops:
  OPEN "ERROR.TXT" FOR OUTPUT AS #2
  PRINT #2, "err"; ERR; "line"; ERL
  CLOSE
  SYSTEM

DATA -.1,-.25,-.5,-.75,-.99,-1,-1.01,-1.25,-1.5,-1.57,-2,-3,-4.5,-.0039,.1,.25,1.5,3,1.01,.999

SUB Dump (n)
  f = FREEFILE
  OPEN "ARC" + LTRIM$(STR$(n)) + ".BIN" FOR OUTPUT AS #f: CLOSE #f
  OPEN "ARC" + LTRIM$(STR$(n)) + ".BIN" FOR BINARY AS #f
  FOR py = 0 TO 349
    row$ = ""
    FOR px = 0 TO 639
      row$ = row$ + CHR$(POINT(px, py))
    NEXT px
    PUT #f, , row$
  NEXT py
  CLOSE #f
END SUB

' Draw cols x |rows| arcs of radius r in cells cw x chh, starting at s0 and stepping ds; rows < 0 = lower half, no CLS, no dump yet
SUB Sweep (n, r!, s0!, ds!, span!, cw, chh, cols, rows)
  y0 = 0: nr = rows
  IF rows < 0 THEN y0 = 175: nr = -rows
  FOR j = 0 TO nr - 1
    FOR c = 0 TO cols - 1
      s! = s0! + (j * cols + c) * ds!
      IF s! > 6.28 THEN s! = s! - 6.28
      e! = s! + span!
      IF e! > 6.28 THEN e! = e! - 6.28
      CIRCLE (c * cw + cw \ 2, y0 + j * chh + chh \ 2), r!, 1 + ((j * cols + c) MOD 15), s!, e!
    NEXT c
  NEXT j
  IF rows > 0 AND n <> 3 THEN Dump n
  IF rows < 0 THEN Dump n
END SUB
