# Regenerate the 20 scripted matches at --target qbasic --ban-every 1 and count banana hex mismatches
# against stored real-QBasic events. Usage: powershell -File tools\campaign\banana-hex.ps1 -Oracle <dir> [-Out evidence\pb]
param([Parameter(Mandatory)][string]$Oracle, [string]$Out = 'evidence\pb')
$root = Split-Path (Split-Path $PSScriptRoot)
Push-Location $root
New-Item -ItemType Directory -Force $Out | Out-Null
foreach ($f in Get-ChildItem tools\oracle\matches\*.txt) {
  if (Test-Path (Join-Path $Oracle ("oracle-{0}-events.json" -f $f.BaseName))) {
    npx tsx src/demo/match-frames.ts $f.FullName --ban-every 1 --target qbasic --out $Out | Out-Null
  }
}
node tools/campaign/banana-hex.mjs $Oracle $Out
Pop-Location
