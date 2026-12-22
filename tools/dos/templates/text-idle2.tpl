  SELECT CASE ZtGi
    CASE 1: ZtDump "p1-angle-empty", 1: ZtKeys "400"
    CASE 2: ZtDump "p1-angle-400", 1: ZtKeys CHR$(13)
    CASE 3: ZtDump "p1-angle-400-rejected", 1: ZtKeys "3.5.2a"
    CASE 4: ZtDump "p1-angle-3.52", 1: ZtKeys STRING$(5, 8)
    CASE 5: ZtDump "p1-angle-bs-empty", 1: ZtKeys CHR$(13)
    CASE 6: ZtDump "p1-vel-empty", 1: ZtKeys "99.9"
    CASE 7: ZtDump "p1-vel-99.9", 1: ZtKeys CHR$(13)
    CASE 8: ZtDump "p2-angle-empty", 1: ZtKeys "360"
    CASE 9: ZtDump "p2-angle-360", 1: ZtKeys CHR$(13)
    CASE 10: ZtDump "p2-vel-empty", 1: ZtKeys "0"
    CASE 11: ZtDump "p2-vel-0", 1: ZtKeys CHR$(13): ZtDone = -1
  END SELECT