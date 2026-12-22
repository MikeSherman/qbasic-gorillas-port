  SELECT CASE ZtGi
    CASE 1: ZtDump "p1-angle-empty", 1: ZtKeys "45"
    CASE 2: ZtDump "p1-angle-45", 1: ZtKeys CHR$(13)
    CASE 3: ZtDump "p1-vel-empty", 1: ZtKeys "67" + CHR$(8) + "0"
    CASE 4: ZtDump "p1-vel-60", 1: ZtKeys CHR$(13)
    CASE 5: ZtDump "p2-angle-empty", 1: ZtKeys "75"
    CASE 6: ZtDump "p2-angle-75", 1: ZtKeys CHR$(13)
    CASE 7: ZtDump "p2-vel-empty", 1: ZtKeys "70"
    CASE 8: ZtDump "p2-vel-70", 1: ZtKeys CHR$(13): ZtDone = -1
  END SELECT
