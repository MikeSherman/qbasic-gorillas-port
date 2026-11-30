$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$o = Join-Path $root 'evidence\oracle'
function Hsh($f) { (Get-FileHash $f -Algorithm SHA256).Hash.Substring(0, 16) }
& powershell -NoProfile -File (Join-Path $PSScriptRoot 'capture.ps1') -Seed 2024 | Out-Null
$a1 = Hsh "$o\oracle-2024.png"; $b1 = Hsh "$o\oracle-2024.attr"; $j1 = Hsh "$o\oracle-2024.json"
& powershell -NoProfile -File (Join-Path $PSScriptRoot 'capture.ps1') -Seed 2024 | Out-Null
$a2 = Hsh "$o\oracle-2024.png"; $b2 = Hsh "$o\oracle-2024.attr"; $j2 = Hsh "$o\oracle-2024.json"
"2024 run1 png/attr/json: $a1 $b1 $j1"
"2024 run2 png/attr/json: $a2 $b2 $j2"
"identical: " + (($a1 -eq $a2) -and ($b1 -eq $b2) -and ($j1 -eq $j2))
& powershell -NoProfile -File (Join-Path $PSScriptRoot 'capture.ps1') -Seed 7 | Out-Null
"7 png/attr: " + (Hsh "$o\oracle-7.png") + " " + (Hsh "$o\oracle-7.attr")
$differs = ((Hsh "$o\oracle-7.attr") -ne $b1)
"differs from 2024: " + $differs
Add-Type -AssemblyName System.Drawing
$im = [System.Drawing.Image]::FromFile("$o\oracle-2024.png"); "size: " + $im.Width + "x" + $im.Height; $im.Dispose()
$att = [IO.File]::ReadAllBytes("$o\oracle-2024.attr")
"attr bytes: " + $att.Length
"attr histogram: " + (($att | Group-Object | Sort-Object { [int]$_.Name } | ForEach-Object { $_.Name + '=' + $_.Count }) -join ' ')
$pal = [IO.File]::ReadAllBytes("$o\oracle-2024.pal")
"palette (attr: R,G,B): " + ((0..15 | ForEach-Object { "$_" + ':' + $pal[3 * $_] + ',' + $pal[3 * $_ + 1] + ',' + $pal[3 * $_ + 2] }) -join ' ')
"json7: " + (Get-Content "$o\oracle-7.json")

$same = (($a1 -eq $a2) -and ($b1 -eq $b2) -and ($j1 -eq $j2))
if (-not $same -or -not $differs) { Write-Output "verify FAILED: repeat identical=$same, seed 7 differs=$differs"; exit 1 }
