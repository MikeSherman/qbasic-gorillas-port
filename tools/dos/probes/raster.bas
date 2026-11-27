' Raster probe: LINE and CIRCLE patterns in SCREEN 9, dumped by POINT as 640x350 attribute bytes (IMG1.BIN .. IMG6.BIN).
' One program for QBasic 1.1 (DOSBox-X) and QB64. Read with tools\dos\raster-compare.mjs. DONE.TXT at the end, ERROR.TXT on error.
DEFINT A-Z
DECLARE SUB Dump (n)
DECLARE FUNCTION Scl (n!)
ON ERROR GOTO Oops
pi# = 4 * ATN(1#)
SCREEN 9

' IMG1: the sun's eight rays as DoSun draws them, plus two fans of sloped lines (second fan: endpoints swapped)
CLS
x = 320: y = 25
LINE (x - Scl(20), y)-(x + Scl(20), y), 14
LINE (x, y - Scl(15))-(x, y + Scl(15)), 14
LINE (x - Scl(15), y - Scl(10))-(x + Scl(15), y + Scl(10)), 14
LINE (x - Scl(15), y + Scl(10))-(x + Scl(15), y - Scl(10)), 14
LINE (x - Scl(8), y - Scl(13))-(x + Scl(8), y + Scl(13)), 14
LINE (x - Scl(8), y + Scl(13))-(x + Scl(8), y - Scl(13)), 14
LINE (x - Scl(18), y - Scl(5))-(x + Scl(18), y + Scl(5)), 14
LINE (x - Scl(18), y + Scl(5))-(x + Scl(18), y - Scl(5)), 14
FOR a = 0 TO 359 STEP 5
  ex = 160 + CINT(120 * COS(a * pi# / 180)): ey = 230 + CINT(110 * SIN(a * pi# / 180))
  LINE (160, 230)-(ex, ey), 1 + a \ 5 MOD 15
  LINE (ex + 320, ey)-(480, 230), 1 + a \ 5 MOD 15
NEXT a
Dump 1

' IMG2: grid of short lines (dx 0..15, dy 0..11) in 16x12 cells, both directions of drawing
CLS
FOR dy = 0 TO 11
  FOR dx = 0 TO 15
    cx = dx * 40: cy = dy * 29
    LINE (cx + 2, cy + 2)-(cx + 2 + dx, cy + 2 + dy), 15
    LINE (cx + 36, cy + 2 + dy)-(cx + 36 - dx, cy + 2), 12
    LINE (cx + 2, cy + 16)-(cx + 2 + dx, cy + 16 - dy), 10
  NEXT dx
NEXT dy
Dump 2

' IMG3: full circles, integer centre, radius 1..30 on a grid, then fractional radius 0.5..10 step .5
CLS
FOR r = 1 TO 30
  CIRCLE (30 + ((r - 1) MOD 10) * 62, 35 + ((r - 1) \ 10) * 65), r, 9 + r MOD 7
NEXT r
FOR k = 1 TO 20
  CIRCLE (30 + ((k - 1) MOD 10) * 62, 240 + ((k - 1) \ 10) * 50), k * .5, 9 + k MOD 7
NEXT k
Dump 3

' IMG4: the explosion ring stack: CIRCLE (x#, y#), c#, colour for c# = 0 TO Radius STEP .5, at fractional centres
CLS
FOR k = 0 TO 11
  x# = 40 + (k MOD 6) * 100 + k * .37: y# = 60 + (k \ 6) * 120 + k * .21
  FOR c# = 0 TO 7 STEP .5
    CIRCLE (x#, y#), c#, 4
  NEXT c#
NEXT k
FOR k = 0 TO 5
  x# = 60 + k * 100 + .5: y# = 290 + .5
  FOR c# = 0 TO 14 STEP .5
    CIRCLE (x#, y#), c#, 2
  NEXT c#
NEXT k
Dump 4

' IMG5: aspect argument: default, 1, .5, 2, and the negative aspect the gorilla explosion uses (rings of radius 1..16)
CLS
CIRCLE (60, 60), 40, 9
CIRCLE (160, 60), 40, 10, , , 1
CIRCLE (260, 60), 40, 11, , , .5
CIRCLE (360, 60), 40, 12, , , 2
CIRCLE (460, 60), 40, 13, , , .7292
FOR i = 1 TO 16
  CIRCLE (100, 200), i, 14, , , -1.57
  CIRCLE (260, 200), i, i MOD 2 + 1, , , -1.57
NEXT i
FOR i = 1 TO 48
  CIRCLE (450, 230), i, 7, , , -1.57
NEXT i
Dump 5

' IMG6: arcs as DrawGorilla and DoSun use them (Scl = CINT), start/end in radians
CLS
x = 100: y = 60
CIRCLE (x, y), Scl(8), 14, (210 * pi# / 180), (330 * pi# / 180)
x = 200: y = 60
i = 4
CIRCLE (x + Scl(4), y + Scl(25)), Scl(10), 15, 3 * pi# / 4, 9 * pi# / 8
CIRCLE (x + Scl(-6) + Scl(4 - .1), y + Scl(25)), Scl(10), 15, 15 * pi# / 8, pi# / 4
CIRCLE (x - Scl(4.9), y + Scl(10)), Scl(4.9), 12, 3 * pi# / 2, 0
CIRCLE (x + Scl(4.9), y + Scl(10)), Scl(4.9), 12, pi#, 3 * pi# / 2
x = 350: y = 60
CIRCLE (x + Scl(4 - .1), y + Scl(14)), Scl(9), 11, 3 * pi# / 4, 5 * pi# / 4
CIRCLE (x + Scl(4.9) + Scl(4), y + Scl(4)), Scl(9), 11, 7 * pi# / 4, pi# / 4
CIRCLE (x + Scl(4 - .1), y + Scl(4)), Scl(9), 10, 3 * pi# / 4, 5 * pi# / 4
CIRCLE (x + Scl(4.9) + Scl(4), y + Scl(14)), Scl(9), 10, 7 * pi# / 4, pi# / 4
FOR k = 0 TO 7
  ' arcs must stay in 0..2*pi (error 5 otherwise); the second row has end < start (wraps through 0)
  CIRCLE (40 + k * 75, 200), 30, 8 + k, k * .7, k * .7 + 1.3
  CIRCLE (40 + k * 75, 280), 30, 8 + k, 4 + k * .25, k * .25 + .1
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

SUB Dump (n)
  f = FREEFILE
  OPEN "IMG" + LTRIM$(STR$(n)) + ".BIN" FOR OUTPUT AS #f: CLOSE #f
  OPEN "IMG" + LTRIM$(STR$(n)) + ".BIN" FOR BINARY AS #f
  FOR py = 0 TO 349
    row$ = ""
    FOR px = 0 TO 639
      row$ = row$ + CHR$(POINT(px, py))
    NEXT px
    PUT #f, , row$
  NEXT py
  CLOSE #f
END SUB

FUNCTION Scl (n!)
  Scl = CINT(n!)
END FUNCTION
