# Whole-game campaign: random full matches, QB64 oracle vs port, frame by frame.
#
#   powershell -File tools\campaign\run-campaign.ps1 -Seed 1 -Count 20 [-First 1] [-BanEvery 2] [-MinFreeMB 1024] [-RetryErrors]
#
# For each generated match (npm run gen-matches): tools\oracle\capture-match.ps1 -MoveFile, then npm run match-frames,
# then npm run compare-match. One match at a time (never two QB64 runs at once).
# Output: evidence\campaign\<seed>\moves\*.txt, summary.jsonl (one row per finished match), summary.md.
# Resumable: a match with a row in summary.jsonl is skipped (rows with an error status are retried only with -RetryErrors).
# Frame files of a match are deleted after the compare unless it diverged (or errored), to keep disk use down.
# When free memory is below -MinFreeMB the runner waits (30 s steps) and continues; it never stops for memory.
# Needs: qb64\qb64.exe (or QB64_EXE) and evidence\oracle\GORILLA.BAS (see tools\oracle\README.md). Windows PowerShell 5.1.
param(
  [int]$Seed = 1,
  [int]$Count = 20,
  [int]$First = 1,
  [int]$BanEvery = 2,
  [int]$MinFreeMB = 1024,
  [switch]$RetryErrors,
  [switch]$Edge,  # campaign 2: gravity, names, rounds 1..8, extreme angles and velocities (gen-matches --edge)
  [switch]$Frac,  # campaign 3: fractional / above-2^32 / TIMER-form seeds, decimal velocities (gen-matches --frac)
  [ValidateSet('qb64','qbasic')][string]$Target = 'qb64',  # qbasic: original = real QBasic 1.1 under DOSBox-X (tools\dos), port --target qbasic
  [int]$DosTimeout = 1500   # qbasic only: seconds before one DOSBox-X run is killed
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Set-Location $root
$campName = if ($Target -eq 'qbasic') { "qbasic-$Seed" } else { "$Seed" }   # qb64 keeps its folder names
$camp = Join-Path $root "evidence\campaign\$campName"
$moves = Join-Path $camp 'moves'
$summary = Join-Path $camp 'summary.jsonl'
$orc = if ($Target -eq 'qbasic') { Join-Path $root 'evidence\dos\frames' } else { Join-Path $root 'evidence\oracle' }   # where the original's frames land
$tsuf = if ($Target -eq 'qbasic') { '-qbasic' } else { '' }   # port scene and compare json suffix (targetSuffix in src/sim/target.ts)
New-Item -ItemType Directory -Force $moves, $orc | Out-Null
if (-not (Test-Path $summary)) { New-Item -ItemType File $summary | Out-Null }
$sum = Join-Path $PSScriptRoot 'summarize.mjs'

function Get-FreeMB { [int]((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory / 1024) }
function Wait-Memory {
  while ((Get-FreeMB) -lt $MinFreeMB) {
    Write-Output ("  free memory {0} MB < {1} MB, waiting 30 s" -f (Get-FreeMB), $MinFreeMB)
    Start-Sleep -Seconds 30
  }
}
function Get-Rows { @(Get-Content $summary | Where-Object { $_ } | ForEach-Object { $_ | ConvertFrom-Json }) }
function Add-Row($obj) { Add-Content -Path $summary -Value ($obj | ConvertTo-Json -Compress) -Encoding ASCII }
function Remove-Frames($name) {
  Get-ChildItem $orc -Filter "oracle-$name-*" -ErrorAction SilentlyContinue | Remove-Item -Force
  Remove-Item (Join-Path $orc "oracle-$name.pal") -Force -ErrorAction SilentlyContinue
  if ($Target -eq 'qbasic') { Remove-Item (Join-Path $root "evidence\dos\run-$name") -Recurse -Force -ErrorAction SilentlyContinue }
  Get-ChildItem (Join-Path $root 'evidence') -Filter "scene$tsuf-$name-*" -ErrorAction SilentlyContinue | Remove-Item -Force
}

$genArgs = @('--seed', $Seed, '--count', $Count, '--first', $First, '--out', $moves)
if ($Edge) { $genArgs += '--edge' }
if ($Frac) { $genArgs += '--frac' }
& npm.cmd run gen-matches -- @genArgs | Select-Object -Last 3 | Out-Host
if ($LASTEXITCODE -ne 0) { throw 'gen-matches failed' }

$files = @(Get-ChildItem $moves -Filter 'cg*.txt' | Sort-Object Name)
$todo = 0
foreach ($f in $files) {
  $name = $f.BaseName
  $done = Get-Rows | Where-Object { $_.match -eq $name }
  if ($done -and -not ($RetryErrors -and $done.status -like '*error')) { continue }
  if ($done) {
    # drop the old error row before retrying
    $keep = Get-Content $summary | Where-Object { $_ -and ($_ | ConvertFrom-Json).match -ne $name }
    Set-Content $summary -Value $keep -Encoding ASCII
  }
  $todo++
  Write-Output ("[{0}] {1}" -f (Get-Date -Format 'HH:mm:ss'), $name)
  Wait-Memory
  $status = $null; $note = ''; $stress = $false
  # stale files of an earlier run of this name must not be read as this run's result (review-3 M2)
  Remove-Frames $name
  Remove-Item (Join-Path $root "evidence\compare\match$tsuf-$name.json") -Force -ErrorAction SilentlyContinue
  Get-ChildItem (Join-Path $root 'evidence\compare') -Filter "match$tsuf-$name-*.png" -ErrorAction SilentlyContinue | Remove-Item -Force   # R4-5: old diff images
  try {
    # 'Stop' turns the first stderr line of a native child into a terminating error whose text is useless as a note
    # (seen: "node:fs:562"), so read stderr as plain text and judge by exit code.
    $ErrorActionPreference = 'Continue'
    $cap = if ($Target -eq 'qbasic') {
      @(& powershell -NoProfile -File (Join-Path $root 'tools\dos\run-dos-oracle.ps1') -MoveFile $f.FullName -BanEvery $BanEvery -Timeout $DosTimeout 2>&1 | ForEach-Object { "$_" })
    } else {
      @(& powershell -NoProfile -File (Join-Path $root 'tools\oracle\capture-match.ps1') -MoveFile $f.FullName -BanEvery $BanEvery 2>&1 | ForEach-Object { "$_" })
    }
    $capExit = $LASTEXITCODE
    $cap | Select-Object -Last 8 | Out-Host
    if ($capExit -ne 0) { throw ("original capture exit {0}: {1}" -f $capExit, (($cap | Where-Object { $_.Trim() } | Select-Object -Last 3) -join ' | ')) }
    # no events file or no frames = a failed capture even when the exit code is 0 (same rule on both targets)
    $evf = Join-Path $orc "oracle-$name-events.json"
    if (-not (Test-Path $evf)) { throw 'original wrote no events file' }
    if (@(Get-ChildItem $orc -Filter "oracle-$name-*.attr").Count -eq 0) { throw 'original wrote no frames' }
  } catch { $status = 'oracle-error'; $note = "$_" -replace '[\r\n]+', ' ' } finally { $ErrorActionPreference = 'Stop' }
  if (-not $status) {
    # the port side is pinned to the campaign target (the default is qbasic since #125)
    $mf = @(& npm.cmd run match-frames -- $f.FullName --ban-every $BanEvery --target $Target 2>&1 | ForEach-Object { "$_" })
    $mfExit = $LASTEXITCODE
    $mf | Select-Object -Last 2 | Out-Host
    $stress = [bool]($mf -match 'match-frames: stress')   # R4-8: recorded per game
    if ($mfExit -ne 0) { $status = 'port-error'; $note = "match-frames exit $mfExit" }
  }
  if (-not $status) {
    & npm.cmd run compare-match -- $name --target $Target 2>&1 | Select-Object -Last 3 | Out-Host
    # exit 0 = identical, 1 = differences found, anything else = tool failure
    if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne 1) { $status = 'compare-error'; $note = "compare-match exit $LASTEXITCODE" }
  }
  $json = Join-Path $root "evidence\compare\match$tsuf-$name.json"
  if ($status) {
    Add-Row @{ match = $name; status = $status; note = $note }
    Write-Output "  $status : $note"
    continue   # frames kept for inspection
  }
  if (-not (Test-Path $json)) { Add-Row @{ match = $name; status = 'compare-error'; note = 'no compare json' }; continue }
  $row = & node $sum row $json
  $obj = $row | ConvertFrom-Json
  if ($obj.frames -eq 0) { Add-Row @{ match = $name; status = 'compare-error'; note = 'compare json has 0 frames' }; continue }
  if ($obj.status -eq 'ok') {
    Remove-Frames $name
    Remove-Item $json -Force
  } else {
    Copy-Item $json (Join-Path $camp "$name.compare.json") -Force   # frames and diff PNGs stay in evidence\
  }
  $obj | Add-Member -NotePropertyName banEvery -NotePropertyValue $BanEvery
  $obj | Add-Member -NotePropertyName stress -NotePropertyValue $stress
  Add-Content -Path $summary -Value ($obj | ConvertTo-Json -Compress) -Encoding ASCII
  Write-Output ("  {0}: {1} frames, {2} at 0 px, first diverging: {3}" -f $obj.status, $obj.frames, $obj.zeroPx, $obj.firstDiverging)
}
& node $sum table $summary | Set-Content (Join-Path $camp 'summary.md') -Encoding ASCII
Write-Output ("campaign {0} (target {3}): {1} match(es) run this time; table: {2}" -f $campName, $todo, (Join-Path $camp 'summary.md'), $Target)


