' Font probe: CHR$(32..126) in SCREEN 9 (rows 1-2, 80 columns, attr 15) dumped by POINT to IMG7.BIN (640x350 attribute bytes).
' Each glyph cell is 8x14 pixels: character k is at column (k-32) MOD 80, row (k-32) \ 80. DONE.TXT at the end.
DEFINT A-Z
SCREEN 9
CLS
COLOR 15
LOCATE 1, 1
FOR k = 32 TO 126
  PRINT CHR$(k);
NEXT k
f = FREEFILE
OPEN "IMG7.BIN" FOR OUTPUT AS #f: CLOSE #f
OPEN "IMG7.BIN" FOR BINARY AS #f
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
