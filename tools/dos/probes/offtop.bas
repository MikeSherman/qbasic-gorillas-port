' Off-screen flight probe (PlotShot lines 1957-1969 and 2023). Output: OFFTOP.TXT, then DONE.TXT.
' Part A: what (t# * 10) MOD 4 does for large t#: QBasic converts the operands to LONG, so 2147483648 and up should be Overflow (error 6).
' Part B: steps per second of the flight loop above the top of the screen (the same arithmetic as PlotShot, nothing drawn),
'         gravity 0.0001, angle 90, velocity 360, wind 0, for 12 s of TIMER; prints the step count and t# reached.
' Part C: the same loop with gravity 1E-300: x# and y# stay finite and y# <= 0 for as long as it runs (no way out but the clock).
DEFINT A-Z
ON ERROR GOTO Oops
OPEN "OFFTOP.TXT" FOR OUTPUT AS #1
DIM v#(1 TO 7)
v#(1) = 2147483646.4#: v#(2) = 2147483647#: v#(3) = 2147483647.4#: v#(4) = 2147483647.6#: v#(5) = 2147483648#: v#(6) = 30000000000#: v#(7) = 3000000000#
FOR i = 1 TO 7
  gotErr = 0
  r = -1
  r = (v#(i)) MOD 4
  IF gotErr THEN PRINT #1, "mod "; v#(i); " ERR "; gotErr ELSE PRINT #1, "mod "; v#(i); " = "; r
NEXT i
FOR part = 2 TO 3
  g# = VAL(".0001")
  IF part = 3 THEN g# = VAL("1E-300")
  t# = 0
  n& = 0
  StartXPos = 100: StartYPos = 100: Wind = 0: ScrHeight = 350: ScrWidth = 640
  pi# = 4 * ATN(1)
  InitXVel# = COS(90 / 180 * pi#) * 360
  InitYVel# = SIN(90 / 180 * pi#) * 360
  s! = TIMER
  OnScreen = -1
  DO WHILE OnScreen AND TIMER - s! < 12
    x# = StartXPos + (InitXVel# * t#) + (.5 * (Wind / 5) * t# ^ 2)
    y# = StartYPos + ((-1 * (InitYVel# * t#)) + (.5 * g# * t# ^ 2)) * (ScrHeight / 350)
    IF (x# >= ScrWidth - 10) OR (x# <= 3) OR (y# >= ScrHeight - 3) THEN OnScreen = 0
    t# = t# + .1
    n& = n& + 1
  LOOP
  PRINT #1, "part "; part; " g="; g#; " steps="; n&; " secs="; TIMER - s!; " t="; t#; " y="; y#; " onscreen="; OnScreen
NEXT part
CLOSE #1
OPEN "DONE.TXT" FOR OUTPUT AS #2
PRINT #2, "done"
CLOSE #2
SYSTEM
Oops:
gotErr = ERR
RESUME NEXT

