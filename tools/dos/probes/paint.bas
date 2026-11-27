' PAINT probe: the sun exactly as DoSun builds it (happy and shocked), then PAINT on the shapes GORILLA.BAS fills
' (CIRCLE outline filled with its own colour; a small circle filled with colour 0 over a coloured area), at several
' centres, plus a few harder shapes. PNT1.BIN (640x350 attribute bytes by POINT), DONE.TXT at the end.
DEFINT A-Z
ON ERROR GOTO Oops
pi# = 4 * ATN(1#)
SCREEN 9
CLS
FOR m = 0 TO 1
  x = 320 + (m * 2 - 1) * 120: y = 25
  LINE (x - 22, y - 18)-(x + 22, y + 18), 0, BF
  CIRCLE (x, y), 12, 14
  PAINT (x, y), 14
  LINE (x - 20, y)-(x + 20, y), 14
  LINE (x, y - 15)-(x, y + 15), 14
  LINE (x - 15, y - 10)-(x + 15, y + 10), 14
  LINE (x - 15, y + 10)-(x + 15, y - 10), 14
  LINE (x - 8, y - 13)-(x + 8, y + 13), 14
  LINE (x - 8, y + 13)-(x + 8, y - 13), 14
  LINE (x - 18, y - 5)-(x + 18, y + 5), 14
  LINE (x - 18, y + 5)-(x + 18, y - 5), 14
  IF m = 1 THEN
    CIRCLE (x, y + 5), CINT(2.9), 0
    PAINT (x, y + 5), 0, 0
  ELSE
    CIRCLE (x, y), 8, 0, (210 * pi# / 180), (330 * pi# / 180)
  END IF
  CIRCLE (x - 3, y - 2), 1, 0
  CIRCLE (x + 3, y - 2), 1, 0
NEXT m
' filled circles of radius 1..20 (border = fill colour), on a blue background box
LINE (0, 60)-(639, 200), 1, BF
FOR r = 1 TO 20
  cx = 20 + (r - 1) * 31: cy = 100
  CIRCLE (cx, cy), r, 14
  PAINT (cx, cy), 14
  CIRCLE (cx, cy + 60), 3, 0
  PAINT (cx, cy + 60), 0, 0
NEXT r
' harder shapes: concave outline (two overlapping circles) and a box with a diagonal
CIRCLE (100, 270), 30, 12
CIRCLE (140, 270), 30, 12
PAINT (100, 270), 12
LINE (250, 230)-(350, 320), 10, B
LINE (250, 230)-(350, 320), 10
PAINT (330, 250), 13, 10
PAINT (270, 300), 11, 10
CIRCLE (500, 270), 40, 15
CIRCLE (500, 270), 20, 15
PAINT (500, 240), 3, 15
f = FREEFILE
OPEN "PNT1.BIN" FOR OUTPUT AS #f: CLOSE #f
OPEN "PNT1.BIN" FOR BINARY AS #f
FOR py = 0 TO 349
  row$ = ""
  FOR px = 0 TO 639
    row$ = row$ + CHR$(POINT(px, py))
  NEXT px
  PUT #f, , row$
NEXT py
CLOSE #f
OPEN "DONE.TXT" FOR OUTPUT AS #1
PRINT #1, "ok"
CLOSE #1
SYSTEM

Oops:
  OPEN "ERROR.TXT" FOR OUTPUT AS #2
  PRINT #2, "err"; ERR; "line"; ERL
  CLOSE
  SYSTEM
