' PLAY timing probe: the game's PLAY strings in source order, TIMER read before and after each (no Rest, no drawing).
' Part A: with line 1391's MB first (as Intro leaves it), then the GorillaIntro tunes 1289-1339, then a foreground (MF) PLAY.
' Part B: same tunes after an explicit MF (foreground) so they block for their length.
' Output PLAY.TXT: <label> <seconds taken by the PLAY statement>. TIMER ticks at 18.2 Hz, so resolution is 0.055 s.
DEFINT A-Z
DECLARE SUB T (label$, m$)
ON ERROR GOTO Oops
OPEN "PLAY.TXT" FOR OUTPUT AS #1
T "A1391 MB intro", "MBT160O1L8CDEDCDL4ECC"
T "A1289", "t120o1l16b9n0baan0bn0bn0baaan0b9n0baan0b"
T "A1299", "o2l16e-9n0e-d-d-n0e-n0e-n0e-d-d-d-n0e-9n0e-d-d-n0e-"
T "A1309", "o2l16g-9n0g-een0g-n0g-n0g-eeen0g-9n0g-een0g-"
T "A1319", "o2l16b9n0baan0g-n0g-n0g-eeen0o1b9n0baan0b"
T "A1331", "T160O0L32EFGEFDC"
T "A1339", "T160O0L32EFGEFDC"
T "A-MF-after", "MFT160O0L32EFGEFDC"
T "B1289-MF", "MFt120o1l16b9n0baan0bn0bn0baaan0b9n0baan0b"
T "B1299", "o2l16e-9n0e-d-d-n0e-n0e-n0e-d-d-d-n0e-9n0e-d-d-n0e-"
T "B1331", "T160O0L32EFGEFDC"
T "B2287-MF", "MFO0L32EFGEFDC"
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

SUB T (label$, m$)
  a! = TIMER
  PLAY m$
  b! = TIMER
  PRINT #1, label$; USING " ##.###"; b! - a!
END SUB
