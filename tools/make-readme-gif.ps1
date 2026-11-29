# Builds docs/images/gameplay.gif from a scripted match. Needs an external ffmpeg (on PATH or -Ffmpeg);
# ffmpeg is not a dependency of the repo. Run from the repo root:
#   powershell -File tools/make-readme-gif.ps1 [-Match tools/oracle/matches/b_sun.txt] [-Ffmpeg path\to\ffmpeg.exe]
# -Ui plays the match through the page's own Flow (names, prompts typed key by key; src/demo/gif-frames-ui.ts) instead of LiveMatch.
# Steps: src/demo/gif-frames(-ui).ts writes PNG frames plus a concat list with the original's frame timing,
# then ffmpeg builds an exact palette (palettegen, full stats, no smoothing) and applies it (paletteuse, no dither).
param(
  [string]$Match = 'tools/oracle/matches/b_sun.txt',
  [string]$Out = 'docs/images/gameplay.gif',
  [string]$Ffmpeg = '',
  [switch]$Ui
)
$ErrorActionPreference = 'Stop'
if ($Ffmpeg -eq '') {
  $cmd = Get-Command ffmpeg -ErrorAction SilentlyContinue
  if ($null -eq $cmd) { throw 'ffmpeg not found on PATH; pass -Ffmpeg <path>' }
  $Ffmpeg = $cmd.Source
}
$work = Join-Path $env:TEMP 'readme-gif-frames'
if (Test-Path $work) { Remove-Item $work -Recurse -Force }
$gen = if ($Ui) { 'src/demo/gif-frames-ui.ts' } else { 'src/demo/gif-frames.ts' }
npx.cmd tsx $gen $Match $work
if ($LASTEXITCODE -ne 0) { throw 'gif-frames failed' }
$list = Join-Path $work 'frames.txt'
$pal = Join-Path $work 'palette.png'
& $Ffmpeg -y -v error -f concat -i $list -vf 'palettegen=stats_mode=full:max_colors=16' $pal
if ($LASTEXITCODE -ne 0) { throw 'palettegen failed' }
& $Ffmpeg -y -v error -f concat -i $list -i $pal -lavfi 'paletteuse=dither=none:diff_mode=rectangle' -r 100 -vsync vfr -loop 0 $Out
if ($LASTEXITCODE -ne 0) { throw 'paletteuse failed' }
Get-Item $Out | Select-Object FullName, Length
