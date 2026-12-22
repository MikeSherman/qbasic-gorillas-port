# Run one QBasic program under DOSBox-X with the pinned conf, judge success by marker file (not exit code).
# Usage: powershell -File tools\dos\run-dos.ps1 -Bas tools\dos\probes\hello.bas [-Work <dir>] [-Out <dir>: copies each result as <name>.qbasic.txt] [-Moves <file>: copied to MOVES.TXT] [-CopyAll: copy every result file to -Out unchanged] [-Timeout 120] [-Fpu true|false] [-Cycles "fixed 30000"|max] [-Pre "<DOS command run before qbasic, e.g. TIME 23:59:59>"]
# Needs QBASIC.EXE (gitignored; never commit): $env:QBASIC_EXE or <repo>\evidence\dos\QBASIC.EXE.
# DOSBox-X: $env:DOSBOX_X (full path of dosbox-x.exe) or -DosBox; no default, the script stops when neither is set. Mike's dosbox-x.conf is never touched.
# The work folder is mounted as C:; the .bas is copied in as PROBE.BAS together with QBASIC.EXE; DOS runs
#   ver > VER.TXT, qbasic /run probe.bas, exit.
# The probe must end with SYSTEM and write its own results (and a DONE.TXT marker). The process is killed on timeout.
param(
  [Parameter(Mandatory)][string]$Bas,
  [string]$Work = '',
  [string]$Out = '',
  [string]$Moves = '',
  [switch]$CopyAll,
  [int]$Timeout = 120,
  [string]$Fpu = 'true',
  [string]$Cycles = 'fixed 30000',
  [string]$Machine = '',
  [string]$Pre = '',
  [string]$QBasic = '',
  [string]$DosBox = ''
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if (-not $QBasic) { $QBasic = if ($env:QBASIC_EXE) { $env:QBASIC_EXE } else { Join-Path $root 'evidence\dos\QBASIC.EXE' } }
if (-not $DosBox) { $DosBox = $env:DOSBOX_X }
if (-not $DosBox) { throw "DOSBox-X not configured: set DOSBOX_X to the full path of dosbox-x.exe (or pass -DosBox)" }
if (-not (Test-Path $QBasic)) { throw "QBASIC.EXE not found: $QBasic (set QBASIC_EXE)" }
if (-not (Test-Path $DosBox)) { throw "dosbox-x.exe not found: $DosBox (set DOSBOX_X)" }
if (-not $Work) { $Work = Join-Path $root 'evidence\dos\work' }
New-Item -ItemType Directory -Force $Work | Out-Null
$Work = (Resolve-Path $Work).Path
# clean results of an earlier run, keep QBASIC.EXE
Get-ChildItem $Work -File | Where-Object { $_.Name -ne 'QBASIC.EXE' } | Remove-Item -Force
Copy-Item $QBasic (Join-Path $Work 'QBASIC.EXE') -Force
if ($Moves) { [IO.File]::WriteAllText((Join-Path $Work 'MOVES.TXT'), ((Get-Content $Moves -Raw) -replace "`r?`n", "`r`n"), [Text.Encoding]::ASCII) }
# DOS wants CRLF; the original text may be LF
$text = (Get-Content $Bas -Raw) -replace "`r?`n", "`r`n"
[IO.File]::WriteAllText((Join-Path $Work 'PROBE.BAS'), $text, [Text.Encoding]::ASCII)

$pinned = Join-Path $root 'docs\dos\dosbox-x.pinned.conf'
$conf = Join-Path $Work 'run.conf'
$machineSection = if ($Machine) { @('', '[dosbox]', "machine=$Machine") } else { @() }
$autoexec = $machineSection + @('', '[cpu]', "fpu=$Fpu", "cycles=$Cycles", '', '[autoexec]', '@echo off', "mount c `"$Work`"", 'c:', 'ver > VER.TXT') + $(if ($Pre) { @($Pre) } else { @() }) + @('qbasic /run probe.bas', 'exit')
# a later [cpu] section overrides the pinned fpu value
Set-Content -Path $conf -Value ((Get-Content $pinned) + $autoexec) -Encoding ASCII

$a = @('-conf', "`"$conf`"", '-fastlaunch', '-nolog', '-exit', '-time-limit', $Timeout)
$sw = [Diagnostics.Stopwatch]::StartNew()
$p = Start-Process -FilePath $DosBox -ArgumentList $a -WorkingDirectory $Work -PassThru -WindowStyle Minimized
$done = Join-Path $Work 'DONE.TXT'
while (-not $p.HasExited -and -not (Test-Path $done) -and $sw.Elapsed.TotalSeconds -lt ($Timeout + 10)) { Start-Sleep -Milliseconds 500 }
Start-Sleep -Milliseconds 500
$timedOut = $false
if (-not $p.HasExited) { $timedOut = -not (Test-Path $done); $p.Kill(); $p.WaitForExit(5000) | Out-Null }
$ok = Test-Path $done
Write-Output ("dosbox-x: marker DONE.TXT {0}, {1:N1}s{2}, work {3}" -f $(if ($ok) { 'present' } else { 'MISSING' }), $sw.Elapsed.TotalSeconds, $(if ($timedOut) { ' (killed on timeout)' } else { '' }), $Work)
if (-not $ok) { exit 1 }
if (Test-Path (Join-Path $Work 'ERROR.TXT')) { Write-Output ('probe error: ' + (Get-Content (Join-Path $Work 'ERROR.TXT') -Raw)); exit 1 }
if ($Out) {
  New-Item -ItemType Directory -Force $Out | Out-Null
  if ($CopyAll) { Get-ChildItem $Work -File | Where-Object { $_.Name -notin 'QBASIC.EXE', 'PROBE.BAS', 'run.conf' } | Copy-Item -Destination $Out -Force }
  else { Get-ChildItem $Work -Filter '*.TXT' | Where-Object { $_.Name -notin 'DONE.TXT', 'VER.TXT' } | ForEach-Object { Copy-Item $_.FullName (Join-Path $Out ($_.BaseName + '.qbasic.txt')) -Force } }
}
