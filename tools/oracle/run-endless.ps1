# Run a match oracle (QB64) under a wall-clock limit and report how far it got.
# With top dumps (default): GORILLA.BAS is DEFINT A-Z, so banevery=K is an INTEGER and wraps at 65536 in QB64 (QB64 does not raise Overflow
# there); use K below 32768. Steps ~ topDumps * K. -NoTop runs without dumps (the flight is not slowed by file writes).
# Usage: powershell -File tools\oracle\run-endless.ps1 -MoveFile <path> [-Seconds 120] [-Every 30000] [-NoTop]
param([string]$MoveFile, [int]$Seconds = 120, [int]$Every = 30000, [switch]$NoTop)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$dir = Join-Path $root 'evidence\oracle'
$exe = Join-Path $dir 'gorilla_match.exe'
if (-not (Test-Path $exe)) { throw 'build the match oracle first (capture-match.ps1)' }
$work = Join-Path $dir ('_endless-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $work | Out-Null
try {
  Copy-Item $exe (Join-Path $work 'gorilla_match.exe')
  Copy-Item $MoveFile (Join-Path $work 'moves.txt')
  $argl = "moves.txt banevery=$Every nocheck" + $(if ($NoTop) { '' } else { ' top' })
  $p = Start-Process -FilePath (Join-Path $work 'gorilla_match.exe') -ArgumentList $argl -WorkingDirectory $work -PassThru
  $sw = [Diagnostics.Stopwatch]::StartNew(); $peak = 0
  while (-not $p.HasExited -and $sw.Elapsed.TotalSeconds -lt $Seconds) {
    Start-Sleep -Milliseconds 500
    try { $p.Refresh(); if ($p.WorkingSet64 -gt $peak) { $peak = $p.WorkingSet64 } } catch { Write-Verbose "process sample skipped: $($_.Exception.Message)" }
  }
  $state = 'exited'
  if (-not $p.HasExited) { $state = 'killed at limit'; $p.Kill(); $p.WaitForExit() }
  $dumps = @(Get-ChildItem $work -Filter '*-top-*.attr').Count
  $errf = Join-Path $work 'oracle-match-error.err'
  $err = if (Test-Path $errf) { (Get-Content $errf -Raw).Trim() } else { '' }
  $evf = Get-ChildItem $work -Filter '*-events.json' | Select-Object -First 1
  $ev = 'no events file'
  if ($evf) {
    $t = [IO.File]::ReadAllText($evf.FullName)
    $end = if ($t -match '"end":"(\w[^"]*)"') { $Matches[1] } else { 'none' }
    $fe = [regex]::Match($t, '"frame":"r1-t1-flightend"[^}]*"impact":\{"x":([-0-9.eE+]+),"y":([-0-9.eE+]+)')
    $ev = 'end=' + $end + ' flightend=' + $(if ($fe.Success) { 'x ' + $fe.Groups[1].Value + ' y ' + $fe.Groups[2].Value } else { 'none' })
  }
  Write-Output ("state={0} secs={1:N1} topDumps={2} (every {3}, steps ~ {4}) peakWS={5}MB error='{6}' {7}" -f $state, $sw.Elapsed.TotalSeconds, $dumps, $Every, ([int64]$dumps * $Every), [int]($peak / 1MB), $err, $ev)
} finally { Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue }
