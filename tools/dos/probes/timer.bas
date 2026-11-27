' TIMER probe: how TIMER (SINGLE, seconds since midnight) advances, and what RANDOMIZE TIMER does with it.
' Part A: the first 25 distinct TIMER values read in a tight loop (hex of the SINGLE) and how many reads each value lasted.
' Part B: three times: wait for a new tick, t! = TIMER, RANDOMIZE TIMER, first 3 RND values.
' Real QBasic reads the BIOS tick (18.2 Hz, steps of 1/18.2 s); QB64 reads the host clock. Not deterministic across runs
' (value depends on the clock), so the compare only checks the shape: step size and the RANDOMIZE TIMER == RANDOMIZE t! identity.
' Port twin: tools\dos\port-probes.ts only checks the RANDOMIZE identity. Output: TIMER.TXT, then DONE.TXT.
DEFINT A-Z
DECLARE FUNCTION HexS$ (s$)
ON ERROR GOTO Oops
OPEN "TIMER.TXT" FOR OUTPUT AS #1
prev! = TIMER
reads& = 0
n = 0
DO WHILE n < 25
  t! = TIMER
  reads& = reads& + 1
  IF t! <> prev! THEN
    n = n + 1
    PRINT #1, "tick "; n; " "; HexS$(MKS$(t!)); " delta="; HexS$(MKS$(t! - prev!)); " reads="; reads&; " value="; t!
    prev! = t!
    reads& = 0
  END IF
LOOP
FOR j = 1 TO 3
  s! = TIMER
  DO WHILE TIMER = s!
  LOOP
  t! = TIMER
  RANDOMIZE TIMER
  l$ = "rtimer " + HexS$(MKS$(t!))
  FOR k = 1 TO 3
    l$ = l$ + " " + HexS$(MKS$(RND))
  NEXT k
  RANDOMIZE t!
  l$ = l$ + " | same-as-RANDOMIZE-t"
  FOR k = 1 TO 3
    l$ = l$ + " " + HexS$(MKS$(RND))
  NEXT k
  PRINT #1, l$
NEXT j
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

FUNCTION HexS$ (s$)
  r$ = ""
  FOR k = 1 TO LEN(s$)
    r$ = r$ + RIGHT$("0" + HEX$(ASC(MID$(s$, k, 1))), 2)
  NEXT k
  HexS$ = r$
END FUNCTION
