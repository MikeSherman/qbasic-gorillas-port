' Keeps QBasic resident for 40 s so its memory can be scanned from the host (scan-dosbox-mem.ps1).
SLEEP 40
OPEN "DONE.TXT" FOR OUTPUT AS #1
PRINT #1, "ok"
CLOSE #1
SYSTEM
