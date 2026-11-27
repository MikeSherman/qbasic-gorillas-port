' PLAY queue probe: in MB (background) mode, PLAY a string of K notes (T120 L16 = 0.125 s each) and record how long the
' statement took and PLAY(0) (notes still queued) right after it returns, for several K. The queue is drained between tests.
' Output PLAYQ.TXT lines: K <seconds> <PLAY(0) after return>. DONE.TXT at the end.
DEFINT A-Z
ON ERROR GOTO Oops
OPEN "PLAYQ.TXT" FOR OUTPUT AS #1
PLAY "MBT120L16"
FOR t = 1 TO 17
  READ k
  m$ = ""
  FOR i = 1 TO k
    m$ = m$ + "C"
  NEXT i
  DO WHILE PLAY(0) > 0
  LOOP
  a! = TIMER
  PLAY m$
  b! = TIMER
  q = PLAY(0)
  PRINT #1, k; USING " ##.###"; b! - a!;
  PRINT #1, q
NEXT t
DO WHILE PLAY(0) > 0
LOOP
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

DATA 8,16,17,18,19,20,21,22,24,28,30,31,32,33,36,40,48
