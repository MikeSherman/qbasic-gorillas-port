# Usage (from anywhere): powershell -File tools\oracle\capture-match.ps1 -Match A [-BanEvery 1] [-Top] [-Rebuild] [-Qb64 <qb64.exe>] [-Source <original GORILLA.BAS>]
# Runs the scripted-match oracle for tools\oracle\matches\<Match>.txt (or -MoveFile <path>) and writes, into evidence\oracle\:
#   oracle-<match>-<frame>.attr/.png (frame names: FRAMES.md), oracle-<match>-events.json, oracle-<match>.pal
# QB64 defaults to $env:QB64_EXE or <repo>\qb64\qb64.exe; the original .BAS to $env:GORILLA_BAS or evidence\oracle\GORILLA.BAS (see README.md).
# (the opening-frame path stays in capture.ps1 / make-oracle.ps1)
param([string]$Match = '', [string]$MoveFile = '', [int]$BanEvery = 1, [switch]$Top, [switch]$Rebuild, [string]$Qb64 = '', [string]$Source = '')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$dir = Join-Path $root 'evidence\oracle'
if (-not $MoveFile) {
  if (-not $Match) { throw 'pass -Match <name> (tools\oracle\matches\<name>.txt) or -MoveFile <path>' }
  $MoveFile = Join-Path $PSScriptRoot ("matches\" + $Match + ".txt")
}
if (-not (Test-Path $MoveFile)) { throw ('move file not found: ' + $MoveFile) }
$MoveFile = (Resolve-Path $MoveFile).Path
$name = ((Get-Content $MoveFile | Where-Object { $_ -match '^\s*match\s+(\S+)' } | Select-Object -First 1) -replace '^\s*match\s+(\S+).*$', '$1')
if (-not $name) { throw 'move file has no "match <name>" line' }
if (-not $Qb64) { $Qb64 = if ($env:QB64_EXE) { $env:QB64_EXE } else { Join-Path $root 'qb64\qb64.exe' } }
$bas = Join-Path $dir 'GORILLA_match.BAS'
$exe = Join-Path $dir 'gorilla_match.exe'
$mk = Join-Path $PSScriptRoot 'make-match-oracle.ps1'
if ($Rebuild -or -not (Test-Path $bas) -or ((Get-Item $bas).LastWriteTime -lt (Get-Item $mk).LastWriteTime)) {
  $a = @('-NoProfile', '-File', $mk, '-OutDir', $dir)
  if ($Source) { $a += @('-Source', $Source) }
  & powershell @a
  if ($LASTEXITCODE -ne 0) { throw 'make-match-oracle.ps1 failed (see above)' }
  if (Test-Path $exe) { Remove-Item $exe }
}
if (-not (Test-Path $exe)) {
  & $Qb64 -x -c $bas -o $exe | Out-Host
  if (-not (Test-Path $exe)) { throw 'QB64 compile failed' }
}

# QB64 programs chdir to their own folder at start, so the exe runs from a scratch folder and results are moved afterwards.
$work = Join-Path $dir ("_run-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $work | Out-Null
try {
  Copy-Item $exe (Join-Path $work 'gorilla_match.exe')
  Copy-Item $MoveFile (Join-Path $work 'moves.txt')
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  $p = Start-Process -FilePath (Join-Path $work 'gorilla_match.exe') -ArgumentList "moves.txt banevery=$BanEvery$(if ($Top) { ' top' })" -WorkingDirectory $work -PassThru
  if (-not $p.WaitForExit(900000)) { $p.Kill(); throw 'match oracle did not exit within 15 min' }
  $sw.Stop()
  $errf = Join-Path $work 'oracle-match-error.err'
  if (Test-Path $errf) { throw ('oracle runtime error: ' + (Get-Content $errf -Raw)) }
  $ev = Join-Path $work "oracle-$name-events.json"
  if (-not (Test-Path $ev)) { throw 'oracle did not write the events file' }
  $json = Get-Content $ev -Raw | ConvertFrom-Json
  if ($json.end -ne 'complete') { Write-Warning ("match ended early: " + $json.end + " (moves ran out before the last round ended)") }
  # replace any previous capture of this match, then move the new one in
  Get-ChildItem $dir -Filter "oracle-$name-*" | Remove-Item -Force
  Remove-Item (Join-Path $dir "oracle-$name.pal") -ErrorAction SilentlyContinue
  Get-ChildItem $work -Filter "oracle-$name*" | Move-Item -Force -Destination $dir
} finally { Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue }
$ps = New-Object System.Diagnostics.Stopwatch; $ps.Start()
& node (Join-Path $PSScriptRoot 'attr-to-png.mjs') $dir $name
$ps.Stop()
$n = @(Get-ChildItem $dir -Filter "oracle-$name-*.attr").Count
Write-Output ("match {0}: {1} frames, dump mode {2}, end '{3}', oracle run {4:N1}s, png {5:N1}s" -f $name, $n, $json.dumpMode, $json.end, $sw.Elapsed.TotalSeconds, $ps.Elapsed.TotalSeconds)
