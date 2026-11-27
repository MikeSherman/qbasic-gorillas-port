' Logs every distinct QB64 TIMER value for LOGSECS seconds (command$ = output file, seconds).
' Line: <TIME$> <TIMER(.001) in ms> <hex of SINGLE TIMER> <decimal TIMER> <hex of first 3 RND after RANDOMIZE that TIMER>
a$ = COMMAND$
sp = INSTR(a$, " ")
f$ = LEFT$(a$, sp - 1)
secs = VAL(MID$(a$, sp + 1))
OPEN f$ FOR OUTPUT AS #1
start# = TIMER(.001)
last! = -1
DO
  t! = TIMER
  IF t! <> last! THEN
    m# = TIMER(.001)
    last! = t!
    RANDOMIZE t!
    r1! = RND: r2! = RND: r3! = RND
    PRINT #1, TIME$; " "; LTRIM$(STR$(INT(m# * 1000 + .5))); " "; RIGHT$("00000000" + HEX$(CVL(MKS$(t!))), 8); " "; LTRIM$(STR$(t!)); " "; RIGHT$("00000000" + HEX$(CVL(MKS$(r1!))), 8); " "; RIGHT$("00000000" + HEX$(CVL(MKS$(r2!))), 8); " "; RIGHT$("00000000" + HEX$(CVL(MKS$(r3!))), 8)
  END IF
  e# = TIMER(.001) - start#
  IF e# < 0 THEN e# = e# + 86400
  IF e# > secs THEN EXIT DO
LOOP
CLOSE #1
SYSTEM

