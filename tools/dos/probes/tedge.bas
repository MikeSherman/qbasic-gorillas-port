' TIMER edge probe (midnight and noon): the DOS clock is set just before an edge (run-dos.ps1 -Pre "TIME 23:59:59" or "TIME 11:59:59").
' Part A: every distinct TIMER value read in a tight loop until 4 values past the edge (or 80 values), as SINGLE hex
'   (big-endian, like HEX$(CVL(MKS$))) and decimal; after each value RANDOMIZE t! and the first 6 RND values (hex).
' Part B: RANDOMIZE with fixed edge constants, then 6 RND each. All lines share one generator (RANDOMIZE keeps the
'   state's low byte), so the port twin (src/sim/timer-seed-edges.test.ts) replays them in file order.
' Each tick line also carries the BIOS tick count at 0040:006C read right after TIMER.
' Output TEDGE.TXT, then DONE.TXT.
DEFINT A-Z
DECLARE SUB Show (lab$, t!)
ON ERROR GOTO Oops
OPEN "TEDGE.TXT" FOR OUTPUT AS #1
PRINT #1, "start "; TIME$
prev! = TIMER
n = 0: past = 0
DO WHILE n < 80 AND past < 4
  t! = TIMER
  IF t! <> prev! THEN
    n = n + 1
    IF t! < prev! OR t! >= 43200 AND prev! < 43200 THEN past = 1
    IF past > 0 THEN past = past + 1
    DEF SEG = &H40: tk& = PEEK(&H6C) + 256& * PEEK(&H6D) + 65536 * PEEK(&H6E): DEF SEG
    Show "tick" + STR$(tk&), t!
    prev! = t!
  END IF
LOOP
PRINT #1, "end "; TIME$
Show "const", 0!
Show "const", 86399.98
Show "const", 86399.99
Show "const", 86400!
Show "const", 43200!
Show "const", 43199.99
Show "const", 43199.95
Show "const", 86399.95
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

SUB Show (lab$, t!)
  RANDOMIZE t!
  l$ = lab$ + " " + RIGHT$("00000000" + HEX$(CVL(MKS$(t!))), 8) + " " + STR$(t!)
  FOR k = 1 TO 6
    l$ = l$ + " " + RIGHT$("00000000" + HEX$(CVL(MKS$(RND))), 8)
  NEXT k
  PRINT #1, l$
END SUB
