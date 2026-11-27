# Run every probe three ways (QBasic 1.1 in DOSBox-X, QB64, the port) one after the other (one emulator at a time) and compare.
# Usage: powershell -File tools\dos\run-probes.ps1 [-Out <dir>] [-Probes floats,rnd,round,timer]
# Results: <Out>\<NAME>.qbasic.txt, .qb64.txt, .port.txt (default Out = <repo>\evidence\dos\probes, gitignored).
# Needs QBASIC.EXE (see run-dos.ps1) and QB64 (see run-qb64.ps1). Never commit QBASIC.EXE.
param([string]$Out = '', [string[]]$Probes = @('floats', 'rnd', 'round', 'timer'))
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if (-not $Out) { $Out = Join-Path $root 'evidence\dos\probes' }
foreach ($p in $Probes) {
  $bas = Join-Path $PSScriptRoot "probes\$p.bas"
  & powershell -NoProfile -File (Join-Path $PSScriptRoot 'run-dos.ps1') -Bas $bas -Out $Out -Timeout 120
  if ($LASTEXITCODE -ne 0) { throw "DOSBox-X run of $p failed" }
  & powershell -NoProfile -File (Join-Path $PSScriptRoot 'run-qb64.ps1') -Bas $bas -Out $Out -Timeout 120
  if ($LASTEXITCODE -ne 0) { throw "QB64 run of $p failed" }
}
& npx tsx (Join-Path $PSScriptRoot 'port-probes.ts') $Out
& node (Join-Path $PSScriptRoot 'compare-probes.mjs') $Out
