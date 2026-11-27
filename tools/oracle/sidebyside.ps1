# Usage: powershell -File tools\oracle\sidebyside.ps1 -Seed 2024
# Writes evidence\compare\side-by-side-<seed>.png (left ORIGINAL (QB64), right PORT). Overwrites.
param([Parameter(Mandatory = $true)][int]$Seed)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$left = Join-Path $root "evidence\oracle\oracle-$Seed.png"
$right = Join-Path $root "evidence\scene-$Seed.png"
if (-not (Test-Path $right)) {
  Push-Location $root
  try { & npm run snapshot -- $Seed --target qb64 | Out-Host } finally { Pop-Location }  # QB64 oracle side by side: pin qb64 (#125)
}
Add-Type -AssemblyName System.Drawing
$out = Join-Path $root "evidence\compare\side-by-side-$Seed.png"
New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null
$bmp = New-Object System.Drawing.Bitmap 1290, 370
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.Clear([System.Drawing.Color]::Black)
$font = New-Object System.Drawing.Font 'Consolas', 10
$g.DrawString('ORIGINAL (QB64)', $font, [System.Drawing.Brushes]::White, 2, 2)
$g.DrawString('PORT', $font, [System.Drawing.Brushes]::White, 652, 2)
$l = [System.Drawing.Image]::FromFile($left)
$g.DrawImage($l, 0, 20, 640, 350)
$l.Dispose()
if (Test-Path $right) {
  $r = [System.Drawing.Image]::FromFile($right)
  $g.DrawImage($r, 650, 20, 640, 350)
  $r.Dispose()
} else { $g.DrawString('(port scene missing)', $font, [System.Drawing.Brushes]::Red, 700, 100) }
$g.Dispose()
$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
Write-Output ("wrote " + $out)
