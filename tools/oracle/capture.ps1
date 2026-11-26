# Usage (from anywhere): powershell -File tools\oracle\capture.ps1 -Seed 2024 [-NoHud] [-Rebuild] [-Qb64 <qb64.exe>] [-Source <original GORILLA.BAS>]
# QB64 defaults to $env:QB64_EXE or <repo>\qb64\qb64.exe; the original .BAS to $env:GORILLA_BAS or evidence\oracle\GORILLA.BAS (see tools\oracle\README.md).
# Compiles the oracle with QB64 if needed, runs it for the seed, writes oracle-<seed>[-nohud].attr/.pal/.json/.png
param([Parameter(Mandatory = $true)][int]$Seed, [switch]$NoHud, [switch]$Rebuild, [string]$Qb64 = '', [string]$Source = '')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$dir = Join-Path $root 'evidence\oracle'
if (-not $Qb64) { $Qb64 = if ($env:QB64_EXE) { $env:QB64_EXE } else { Join-Path $root 'qb64\qb64.exe' } }
$bas = Join-Path $dir 'GORILLA_oracle.BAS'
$exe = Join-Path $dir 'gorilla_oracle.exe'
Push-Location $root
try {
  if ($Rebuild -or -not (Test-Path $bas) -or ((Get-Item $bas).LastWriteTime -lt (Get-Item (Join-Path $PSScriptRoot 'make-oracle.ps1')).LastWriteTime)) {
    $mk = @('-NoProfile', '-File', (Join-Path $PSScriptRoot 'make-oracle.ps1'), '-OutDir', $dir)
    if ($Source) { $mk += @('-Source', $Source) }
    & powershell @mk
    if ($LASTEXITCODE -ne 0) { throw 'make-oracle.ps1 failed (see above)' }
    if (Test-Path $exe) { Remove-Item $exe }
  }
  if (-not (Test-Path $exe)) {
    & $Qb64 -x -c $bas -o $exe | Out-Host
    if (-not (Test-Path $exe)) { throw 'QB64 compile failed' }
  }
} finally { Pop-Location }

# -NoHud writes oracle-<seed>-nohud.* so HUD and no-HUD captures never overwrite each other.
# The exe always writes oracle-<seed>.* in its working directory, so it runs in a scratch
# subfolder and the results are moved to their final names afterwards.
$tag = if ($NoHud) { '-nohud' } else { '' }
$work = Join-Path $dir ("_run-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $work | Out-Null
$argStr = "$Seed"
if ($NoHud) { $argStr = "$Seed nohud" }
try {
  # QB64 programs chdir to their own folder at start, so the exe itself runs from the scratch folder.
  $runExe = Join-Path $work 'gorilla_oracle.exe'
  Copy-Item $exe $runExe
  $p = Start-Process -FilePath $runExe -ArgumentList $argStr -WorkingDirectory $work -PassThru
  if (-not $p.WaitForExit(60000)) { $p.Kill(); throw 'oracle exe did not exit within 60s' }
  $errf = Join-Path $work ("oracle-$Seed.err")
  if (Test-Path $errf) { throw ('oracle runtime error: ' + (Get-Content $errf -Raw)) }
  if (-not (Test-Path (Join-Path $work "oracle-$Seed.attr"))) { throw 'oracle did not write the .attr file' }
  foreach ($ext in 'attr', 'pal', 'json') {
    Move-Item -Force (Join-Path $work "oracle-$Seed.$ext") (Join-Path $dir "oracle-$Seed$tag.$ext")
  }
} finally { Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue }
$attr = Join-Path $dir ("oracle-$Seed$tag.attr")
$pal = Join-Path $dir ("oracle-$Seed$tag.pal")
Add-Type -AssemblyName System.Drawing
$a = [System.IO.File]::ReadAllBytes($attr)
$pl = [System.IO.File]::ReadAllBytes($pal)
if ($a.Length -ne 640 * 350) { throw ("attr size " + $a.Length) }
$bmp = New-Object System.Drawing.Bitmap 640, 350, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$rect = New-Object System.Drawing.Rectangle 0, 0, 640, 350
$bd = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::WriteOnly, $bmp.PixelFormat)
$buf = New-Object byte[] (640 * 350 * 4)
for ($i = 0; $i -lt $a.Length; $i++) {
  $c = $a[$i] -band 15
  $buf[4 * $i] = $pl[3 * $c + 2]; $buf[4 * $i + 1] = $pl[3 * $c + 1]; $buf[4 * $i + 2] = $pl[3 * $c]; $buf[4 * $i + 3] = 255
}
[System.Runtime.InteropServices.Marshal]::Copy($buf, 0, $bd.Scan0, $buf.Length)
$bmp.UnlockBits($bd)
$png = Join-Path $dir ("oracle-$Seed$tag.png")
$bmp.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
Write-Output ("wrote " + $png)
# the port snapshot draws the HUD, so a side-by-side only makes sense for the HUD capture
if (-not $NoHud) { & powershell -NoProfile -File (Join-Path $PSScriptRoot 'sidebyside.ps1') -Seed $Seed }

