' Sanity probe: writes a marker file and ends with SYSTEM.
OPEN "HELLO.TXT" FOR OUTPUT AS #1
PRINT #1, "hello from QBasic"
CLOSE #1
OPEN "DONE.TXT" FOR OUTPUT AS #1
PRINT #1, "ok"
CLOSE #1
SYSTEM
