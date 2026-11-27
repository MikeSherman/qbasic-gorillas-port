# Scan the memory of a running dosbox-x.exe (emulated RAM lives in its heap) for ASCII strings.
# Used once to read QBasic's version text out of the unpacked QBASIC.EXE (the file is PKLITE-packed).
# Usage: scan-dosbox-mem.ps1 -Pattern 'Version 1\.1' [-Pid <pid>]   (prints up to 20 hits with context)
param([Parameter(Mandatory)][string]$Pattern, [int]$ProcId = 0)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class Mem {
  [StructLayout(LayoutKind.Sequential)] public struct MBI { public IntPtr Base, AllocBase; public uint AllocProt; public IntPtr Size; public uint State, Prot, Type; }
  [DllImport("kernel32.dll")] public static extern IntPtr OpenProcess(uint a, bool i, int pid);
  [DllImport("kernel32.dll")] public static extern bool ReadProcessMemory(IntPtr h, IntPtr b, byte[] buf, IntPtr n, out IntPtr r);
  [DllImport("kernel32.dll")] public static extern IntPtr VirtualQueryEx(IntPtr h, IntPtr a, out MBI m, IntPtr l);
  [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr h);
}
'@
if (-not $ProcId) { $ProcId = (Get-Process dosbox-x | Select-Object -First 1).Id }
$h = [Mem]::OpenProcess(0x0410, $false, $ProcId)
$addr = [int64]0; $hits = 0
$rx = New-Object Text.RegularExpressions.Regex($Pattern)
while ($hits -lt 20) {
  $m = New-Object Mem+MBI
  if ([Mem]::VirtualQueryEx($h, [IntPtr]$addr, [ref]$m, [IntPtr][Runtime.InteropServices.Marshal]::SizeOf($m)) -eq [IntPtr]::Zero) { break }
  $size = [int64]$m.Size
  if ($m.State -eq 0x1000 -and ($m.Prot -band 0x66) -ne 0 -and $size -lt 600MB) {
    $buf = New-Object byte[] $size; $r = [IntPtr]::Zero
    if ([Mem]::ReadProcessMemory($h, $m.Base, $buf, [IntPtr]$size, [ref]$r)) {
      $s = [Text.Encoding]::GetEncoding(28591).GetString($buf, 0, [int]$r)
      foreach ($mt in $rx.Matches($s)) {
        $a = [Math]::Max(0, $mt.Index - 40)
        $hits++; ('{0:X}: {1}' -f ($addr + $mt.Index), (($s.Substring($a, [Math]::Min(120, $s.Length - $a))) -replace '[^ -~]', '.'))
        if ($hits -ge 20) { break }
      }
    }
  }
  $addr = [int64]$m.Base + $size
}
[Mem]::CloseHandle($h) | Out-Null
"hits: $hits"
