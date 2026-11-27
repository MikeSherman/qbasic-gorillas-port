# Stand-in for tools\oracle\capture-match.ps1 (QB64) and tools\dos\run-dos-oracle.ps1 (QBasic) in the run-campaign.ps1
# Pester tests. The test copies it to both places in a fake repo root; it tells them apart by its own folder.
# Behaviour per game: <root>\scenario.json "capture": { "<game>": "ok" | "error" | "noframes" | "noevents" } (default ok).
# Every call is logged to <root>\calls.log as: capture <oracle|dos> <game> ban=<n>.
param([string]$MoveFile, [int]$BanEvery = 1, [int]$Timeout = 0)
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$kind = Split-Path $PSScriptRoot -Leaf
$label = if ($kind -eq 'dos') { 'dos' } else { 'oracle' }
$name = [IO.Path]::GetFileNameWithoutExtension($MoveFile)
Add-Content -Path (Join-Path $root 'calls.log') -Value ("capture {0} {1} ban={2}" -f $label, $name, $BanEvery) -Encoding ASCII
$sc = Get-Content (Join-Path $root 'scenario.json') -Raw | ConvertFrom-Json
$mode = 'ok'
if ($sc.capture -and $sc.capture.$name) { $mode = $sc.capture.$name }
$orc = if ($label -eq 'dos') { Join-Path $root 'evidence\dos\frames' } else { Join-Path $root 'evidence\oracle' }
New-Item -ItemType Directory -Force $orc | Out-Null
if ($mode -eq 'error') {
  # what capture-match.ps1 does when the patched original wrote oracle-match-error.err
  [Console]::Error.WriteLine('oracle runtime error: err 5 line 1234')
  exit 1
}
if ($mode -ne 'noevents') { Set-Content (Join-Path $orc "oracle-$name-events.json") '{"events":[]}' -Encoding ASCII }
if ($mode -eq 'ok') { Set-Content (Join-Path $orc "oracle-$name-r1-open.attr") 'x' -Encoding ASCII }
exit 0
