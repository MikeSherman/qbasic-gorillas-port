param([string]$Name,[double]$TargetSecOfDay,[int]$Secs=30)
# launch with a per-process TZ so the local clock reads TargetSecOfDay at launch
$utc=[DateTime]::UtcNow
$utcSod=$utc.TimeOfDay.TotalSeconds
$off=[Math]::Round($TargetSecOfDay-$utcSod)
while($off -gt 43200){$off-=86400}; while($off -lt -43200){$off+=86400}
$a=[Math]::Abs($off); $h=[int][Math]::Floor($a/3600); $m=[int][Math]::Floor(($a%3600)/60); $sec=[int]($a%60)
$sign= if($off -ge 0){'-'}else{'+'}
$env:TZ="XXX$sign${h}:${m}:${sec}"
$t0=[DateTime]::UtcNow
$p=Start-Process "$PSScriptRoot\timer-edges.exe" -ArgumentList "$Name.txt $Secs" -PassThru -WindowStyle Hidden -WorkingDirectory $PSScriptRoot
"$Name TZ=$($env:TZ) launchUtc=$($t0.ToString('HH:mm:ss.fff')) targetSod=$TargetSecOfDay" | Out-File "$PSScriptRoot\$Name.meta.txt" -Encoding ascii
$null=$p.WaitForExit(($Secs+30)*1000)
if(-not $p.HasExited){$p.Kill();"KILLED $Name"}
