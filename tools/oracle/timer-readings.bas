' Records pairs (milliseconds since midnight, QB64 TIMER as SINGLE bits) for the timerSeed fixture.
' ms comes from TIMER(.001) read before and after the plain TIMER; a reading is kept only when both
' give the same 1/18.2 s tick, so the pair is unambiguous. Output: timer-readings.txt next to the exe.
' Each line: <ms> <hex of the SINGLE TIMER, 8 digits>
' Build and run from a scratch folder: qb64.exe -x -c timer-readings.bas -o timer-readings.exe, then run the exe there.
' Copy its output to src/sim/__fixtures__/qb64-timer.txt (keep the # header line).
OPEN "timer-readings.txt" FOR OUTPUT AS #1
kept = 0
DO WHILE kept < 40
  a# = TIMER(.001)
  t! = TIMER
  b# = TIMER(.001)
  IF INT(a# * 18.2 + .5) = INT(b# * 18.2 + .5) THEN
    ms& = INT(a# * 1000 + .5)
    PRINT #1, LTRIM$(STR$(ms&)); " "; RIGHT$("00000000" + HEX$(CVL(MKS$(t!))), 8)
    kept = kept + 1
  END IF
  _DELAY .0371 + (kept MOD 7) * .0123
LOOP
CLOSE #1
SYSTEM
