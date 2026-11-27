' RND probe: RANDOMIZE n, then the first 20 RND values as SINGLE hex (MKS$). One program for QBasic 1.1 and QB64.
' The seed is passed as an INTEGER, a SINGLE and a DOUBLE variable, because RANDOMIZE may mix them differently.
' Port twin: tools\dos\port-probes.ts. Output: RND.TXT, then DONE.TXT.
DEFINT A-Z
DECLARE FUNCTION HexS$ (s$)
DECLARE SUB Dump (label$)
ON ERROR GOTO Oops
OPEN "RND.TXT" FOR OUTPUT AS #1

Dump "norandomize"
FOR i = 1 TO 4
  READ n
  RANDOMIZE n
  Dump "int" + LTRIM$(STR$(i))
NEXT i
RESTORE SingleSeeds
FOR i = 1 TO 6
  READ n!
  RANDOMIZE n!
  Dump "single" + LTRIM$(STR$(i))
NEXT i
RESTORE DoubleSeeds
FOR i = 1 TO 8
  READ n#
  RANDOMIZE n#
  Dump "double" + LTRIM$(STR$(i))
NEXT i
' RANDOMIZE twice in a row: does the second one keep the low byte of the state (QB64 does)?
RANDOMIZE 2024: x = RND
RANDOMIZE 7
Dump "int-2024-then-7"
' RND(0) repeats the last value
RANDOMIZE 2024
a! = RND
b! = RND(0)
PRINT #1, "rnd0 "; HexS$(MKS$(a!)); " "; HexS$(MKS$(b!))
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

IntSeeds:
DATA 2024,7,0,-5
SingleSeeds:
DATA 2024,7,0,-5,0.5,1234.5678
DoubleSeeds:
DATA 2024,7,0,-5,0.5,1234.5678,100000,32767.5

SUB Dump (label$)
  l$ = label$
  FOR k = 1 TO 20
    l$ = l$ + " " + HexS$(MKS$(RND))
  NEXT k
  PRINT #1, l$
END SUB

FUNCTION HexS$ (s$)
  r$ = ""
  FOR k = 1 TO LEN(s$)
    r$ = r$ + RIGHT$("0" + HEX$(ASC(MID$(s$, k, 1))), 2)
  NEXT k
  HexS$ = r$
END FUNCTION
