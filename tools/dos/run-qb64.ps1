# Compile and run one probe with QB64 in a scratch folder, judge success by DONE.TXT / ERROR.TXT (not the exit code).
# Usage: powershell -File tools\dos\run-qb64.ps1 -Bas tools\dos\probes\floats.bas -Out <dir> [-Timeout 120]
# Writes the probe's result files (FLOATS.TXT ...) into -Out. QB64: $env:QB64_EXE or <repo>\qb64\qb64.exe (gitignored).
param(
  [Parameter(Mandatory)][string]$Bas,
  [Parameter(Mandatory)][string]$Out,
  [int]$Timeout = 120,
  [string]$Qb64 = ''
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if (-not $Qb64) { $Qb64 = if ($env:QB64_EXE) { $env:QB64_EXE } else { Join-Path $root 'qb64\qb64.exe' } }
if (-not (Test-Path $Qb64)) { throw "qb64.exe not found: $Qb64 (set QB64_EXE)" }
New-Item -ItemType Directory -Force $Out | Out-Null
$Out = (Resolve-Path $Out).Path
$name = [IO.Path]::GetFileNameWithoutExtension($Bas)
$scratch = Join-Path $Out ("_qb64-" + $name)
Remove-Item -Recurse -Force $scratch -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $scratch | Out-Null
try {
  $text = (Get-Content $Bas -Raw) -replace "`r?`n", "`r`n"
  $src = Join-Path $scratch "$name.bas"
  [IO.File]::WriteAllText($src, $text, [Text.Encoding]::ASCII)
  $exe = Join-Path $scratch "$name.exe"
  & $Qb64 -x -c $src -o $exe | Out-Null
  if (-not (Test-Path $exe)) { throw "QB64 compile failed for $Bas" }
  # QB64 programs chdir to their own folder, so the exe writes next to itself
  $p = Start-Process -FilePath $exe -WorkingDirectory $scratch -PassThru -WindowStyle Minimized
  if (-not $p.WaitForExit($Timeout * 1000)) { $p.Kill(); throw "$name.exe hung (killed after ${Timeout}s)" }
  if (Test-Path (Join-Path $scratch 'ERROR.TXT')) { throw ("runtime error: " + (Get-Content (Join-Path $scratch 'ERROR.TXT') -Raw)) }
  if (-not (Test-Path (Join-Path $scratch 'DONE.TXT'))) { throw "$name.exe ended without DONE.TXT" }
  Get-ChildItem $scratch -Filter '*.TXT' | Where-Object { $_.Name -ne 'DONE.TXT' } | ForEach-Object { Copy-Item $_.FullName (Join-Path $Out ($_.BaseName + '.qb64.txt')) -Force }
  Get-ChildItem $scratch -Filter '*.BIN' | ForEach-Object { Copy-Item $_.FullName (Join-Path $Out $_.Name) -Force }
  Write-Output "qb64: $name ok"
} finally { Remove-Item -Recurse -Force $scratch -ErrorAction SilentlyContinue }
