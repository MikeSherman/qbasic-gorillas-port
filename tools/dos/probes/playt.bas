' 1319 vs 1309 with the queue full: each variant after the same fill (17 C), then the 1331 tune. Three repeats.
' Output PLAYT.TXT: <variant> <seconds of the variant> <seconds of the 1331 tune after it> <PLAY(0) after>.
DEFINT A-Z
DECLARE SUB R (n$, m$)
ON ERROR GOTO Oops
OPEN "PLAYT.TXT" FOR OUTPUT AS #1
R "1309", "o2l16g-9n0g-een0g-n0g-n0g-eeen0g-9n0g-een0g-"
R "1319", "o2l16b9n0baan0g-n0g-n0g-eeen0o1b9n0baan0b"
R "1319-noO", "o2l16b9n0baan0g-n0g-n0g-eeen0b9n0baan0b"
R "1319-O2mid", "o2l16b9n0baan0g-n0g-n0g-eeen0o2b9n0baan0b"
R "1319-Lmid", "o2l16b9n0baan0g-n0g-n0g-eeen0l16b9n0baan0b"
R "1309-o1mid", "o2l16g-9n0g-een0g-n0g-n0g-eeen0o1g-9n0g-een0g-"
R "1319-O1start", "o1l16b9n0baan0g-n0g-n0g-eeen0b9n0baan0b"
R "1319-2O", "o2l16b9n0baan0g-n0o3g-n0g-eeen0o1b9n0baan0b"
R "1309", "o2l16g-9n0g-een0g-n0g-n0g-eeen0g-9n0g-een0g-"
R "1319", "o2l16b9n0baan0g-n0g-n0g-eeen0o1b9n0baan0b"
R "1319-noO", "o2l16b9n0baan0g-n0g-n0g-eeen0b9n0baan0b"
R "1319-O2mid", "o2l16b9n0baan0g-n0g-n0g-eeen0o2b9n0baan0b"
R "1319-Lmid", "o2l16b9n0baan0g-n0g-n0g-eeen0l16b9n0baan0b"
R "1309-o1mid", "o2l16g-9n0g-een0g-n0g-n0g-eeen0o1g-9n0g-een0g-"
R "1319-O1start", "o1l16b9n0baan0g-n0g-n0g-eeen0b9n0baan0b"
R "1319-2O", "o2l16b9n0baan0g-n0o3g-n0g-eeen0o1b9n0baan0b"
R "1309", "o2l16g-9n0g-een0g-n0g-n0g-eeen0g-9n0g-een0g-"
R "1319", "o2l16b9n0baan0g-n0g-n0g-eeen0o1b9n0baan0b"
R "1319-noO", "o2l16b9n0baan0g-n0g-n0g-eeen0b9n0baan0b"
R "1319-O2mid", "o2l16b9n0baan0g-n0g-n0g-eeen0o2b9n0baan0b"
R "1319-Lmid", "o2l16b9n0baan0g-n0g-n0g-eeen0l16b9n0baan0b"
R "1309-o1mid", "o2l16g-9n0g-een0g-n0g-n0g-eeen0o1g-9n0g-een0g-"
R "1319-O1start", "o1l16b9n0baan0g-n0g-n0g-eeen0b9n0baan0b"
R "1319-2O", "o2l16b9n0baan0g-n0o3g-n0g-eeen0o1b9n0baan0b"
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
SUB R (n$, m$)
  DO WHILE PLAY(0) > 0: LOOP
  PLAY "MBT120O2L16CCCCCCCCCCCCCCCCC"
  a! = TIMER
  PLAY m$
  b! = TIMER
  PLAY "T160O0L32EFGEFDC"
  c! = TIMER
  q = PLAY(0)
  PRINT #1, n$; USING " ##.### ##.###"; b! - a!; c! - b!;
  PRINT #1, q
END SUB
