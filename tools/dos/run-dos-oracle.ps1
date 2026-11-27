# Run scripted matches on REAL QBasic (DOSBox-X) and turn the dumps into oracle-<match>-<frame>.attr files.
# Usage: powershell -File tools\dos\run-dos-oracle.ps1 -Match a_crater[,b_sun,...] [-BanEvery 1] [-Timeout 1500] [-PointCheck]
# Move files: tools\oracle\matches\<name>.txt or tools\dos\matches\<name>.txt. Results: <repo>\evidence\dos\frames\ (gitignored),
# run folders in evidence\dos\run-<name>. Needs QBASIC.EXE and DOSBox-X (see run-dos.ps1) and the original GORILLA.BAS (see make-dos-oracle.ps1).
# -MoveFile <path> runs one move file anywhere (campaign games) under the name on its 'match' line instead of -Match.
# Runs one emulator at a time. Never commit QBASIC.EXE, GORILLA.BAS or anything under evidence\.
param([string[]]$Match = @(), [string]$MoveFile = '', [int]$BanEvery = 1, [int]$Timeout = 1500, [switch]$PointCheck, [string]$Base = '')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$ev = if ($Base) { $Base } else { Join-Path $root 'evidence' }
$dosOut = Join-Path $ev 'dos\oracle'
& powershell -NoProfile -File (Join-Path $PSScriptRoot 'make-dos-oracle.ps1') -OutDir $dosOut
if ($LASTEXITCODE -ne 0) { throw 'make-dos-oracle.ps1 failed' }
if ($MoveFile) {
  if (-not (Test-Path $MoveFile)) { throw "move file not found: $MoveFile" }
  $Match = @(((Get-Content $MoveFile | Where-Object { $_ -match '^\s*match\s+(\S+)' } | Select-Object -First 1) -replace '^\s*match\s+(\S+).*$', '$1'))
  if (-not $Match[0]) { throw 'move file has no match <name> line' }
} elseif (-not $Match) { throw 'pass -Match <names> or -MoveFile <path>' }
foreach ($m in $Match) {
  $mf = if ($MoveFile) { $MoveFile } else { @((Join-Path $root "tools\dos\matches\$m.txt"), (Join-Path $root "tools\oracle\matches\$m.txt")) | Where-Object { Test-Path $_ } | Select-Object -First 1 }
  if (-not $mf) { throw "no move file for $m" }
  $tmp = Join-Path $env:TEMP "dos-moves-$m.txt"
  $extra = @("banevery $BanEvery")
  if ($PointCheck) { $extra += 'pointcheck' }
  Set-Content $tmp (@(Get-Content $mf) + $extra) -Encoding ASCII
  $run = Join-Path $ev "dos\run-$m"
  $sw = [Diagnostics.Stopwatch]::StartNew()
  & powershell -NoProfile -File (Join-Path $PSScriptRoot 'run-dos.ps1') -Bas (Join-Path $dosOut 'GORILLA_DOS.BAS') -Moves $tmp -Work (Join-Path $ev 'dos\work') -Out $run -CopyAll -Timeout $Timeout
  if ($LASTEXITCODE -ne 0) { throw "DOS run of $m failed (see $run)" }
  & node (Join-Path $PSScriptRoot 'dos-frames-to-attr.mjs') $run (Join-Path $ev 'dos\frames')
  Write-Output ("{0}: {1:N0} s" -f $m, $sw.Elapsed.TotalSeconds)
}

