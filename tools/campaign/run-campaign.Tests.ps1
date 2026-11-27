# Pester 3.4 tests for tools\campaign\run-campaign.ps1 (Windows PowerShell 5.1). No QB64, DOSBox-X or port runs:
# each test builds a fake repo root in TestDrive with the REAL runner and summarize.mjs, stub capture scripts
# (test-stubs\capture-stub.ps1 at tools\oracle\capture-match.ps1 and tools\dos\run-dos-oracle.ps1) and a stub npm.cmd
# (test-stubs\npm-stub.mjs) first on PATH. scenario.json in the fake root says what each stub does; calls.log records
# every stub call. Run: npm run test:runner (or Invoke-Pester tools\campaign).
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$stubs = Join-Path $here 'test-stubs'

function New-FakeRoot([string]$Id, [hashtable]$Scenario) {
  $r = Join-Path $TestDrive $Id
  foreach ($d in 'tools\campaign', 'tools\oracle', 'tools\dos', 'bin', 'evidence\compare') { New-Item -ItemType Directory -Force (Join-Path $r $d) | Out-Null }
  Copy-Item (Join-Path $here 'run-campaign.ps1') (Join-Path $r 'tools\campaign\run-campaign.ps1')
  Copy-Item (Join-Path $here 'summarize.mjs') (Join-Path $r 'tools\campaign\summarize.mjs')
  Copy-Item (Join-Path $stubs 'capture-stub.ps1') (Join-Path $r 'tools\oracle\capture-match.ps1')
  Copy-Item (Join-Path $stubs 'capture-stub.ps1') (Join-Path $r 'tools\dos\run-dos-oracle.ps1')
  Copy-Item (Join-Path $stubs 'npm-stub.mjs') (Join-Path $r 'bin\npm-stub.mjs')
  Set-Content (Join-Path $r 'bin\npm.cmd') "@node `"%~dp0npm-stub.mjs`" %*`r`n@exit /b %errorlevel%" -Encoding ASCII
  if (-not $Scenario.ContainsKey('games')) { $Scenario.games = @('cg001') }
  Set-Content (Join-Path $r 'scenario.json') ($Scenario | ConvertTo-Json -Depth 5) -Encoding ASCII
  Set-Content (Join-Path $r 'calls.log') '' -Encoding ASCII
  return $r
}

function Invoke-Runner([string]$Root, [hashtable]$Params = @{}) {
  $oldPath = $env:PATH
  $env:PATH = (Join-Path $Root 'bin') + ';' + $oldPath
  Push-Location $Root
  try {
    $p = @{ Seed = 1; Count = 1; MinFreeMB = 0 }
    foreach ($k in $Params.Keys) { $p[$k] = $Params[$k] }
    & (Join-Path $Root 'tools\campaign\run-campaign.ps1') @p *>&1 | Out-Null
  } finally {
    Pop-Location
    $env:PATH = $oldPath
  }
}

function Get-Rows([string]$Root, [string]$Camp = '1') {
  $f = Join-Path $Root "evidence\campaign\$Camp\summary.jsonl"
  @(Get-Content $f | Where-Object { $_ } | ForEach-Object { $_ | ConvertFrom-Json })
}
function Get-Calls([string]$Root) { @(Get-Content (Join-Path $Root 'calls.log') | Where-Object { $_ }) }

Describe 'run-campaign.ps1 failure rules' {
  It 'a capture that fails with the oracle error file message is oracle-error, with the message as note' {
    $r = New-FakeRoot 'err' @{ capture = @{ cg001 = 'error' } }
    Invoke-Runner $r
    $row = @(Get-Rows $r)
    $row.Count | Should Be 1
    $row[0].status | Should Be 'oracle-error'
    $row[0].note | Should Match 'oracle runtime error: err 5 line 1234'
    @((Get-Calls $r) -match '^npm match-frames').Count | Should Be 0
  }

  It 'a capture that exits 0 but writes no frames is oracle-error (no frames)' {
    $r = New-FakeRoot 'noframes' @{ capture = @{ cg001 = 'noframes' } }
    Invoke-Runner $r
    $row = @(Get-Rows $r)
    $row[0].status | Should Be 'oracle-error'
    $row[0].note | Should Match 'no frames'
  }

  It 'a capture that exits 0 but writes no events file is oracle-error (no events file)' {
    $r = New-FakeRoot 'noevents' @{ capture = @{ cg001 = 'noevents' } }
    Invoke-Runner $r
    (Get-Rows $r)[0].note | Should Match 'no events file'
  }

  It 'compare-match exiting with anything but 0 or 1 is compare-error' {
    $r = New-FakeRoot 'cmp2' @{ compare = @{ cg001 = @{ exit = 2; json = 'ok' } } }
    Invoke-Runner $r
    $row = @(Get-Rows $r)
    $row[0].status | Should Be 'compare-error'
    $row[0].note | Should Be 'compare-match exit 2'
  }

  It 'a stale compare json from an earlier run is removed first, so a run that writes none is compare-error' {
    $r = New-FakeRoot 'stale' @{ compare = @{ cg001 = @{ exit = 0; json = 'none' } } }
    $stale = '{"match":"cg001","failures":0,"frames":[{"frame":"r1-open","status":"ok"}],"firstDivergingFrame":null,"events":{"checked":true,"mismatches":[]}}'
    Set-Content (Join-Path $r 'evidence\compare\match-cg001.json') $stale -Encoding ASCII
    Invoke-Runner $r
    $row = @(Get-Rows $r)
    $row[0].status | Should Be 'compare-error'
    $row[0].note | Should Be 'no compare json'
  }

  It 'duplicate frame names (compare-match exit 1 with a (duplicate) mismatch) are not ok and the frames are kept' {
    $r = New-FakeRoot 'dup' @{ compare = @{ cg001 = @{ exit = 1; json = 'duplicate' } } }
    Invoke-Runner $r
    $row = @(Get-Rows $r)
    $row[0].status | Should Be 'diverged'
    $row[0].eventMismatches | Should Be 1
    $row[0].firstEvent | Should Be 'r1-open (duplicate)'
    Test-Path (Join-Path $r 'evidence\oracle\oracle-cg001-r1-open.attr') | Should Be $true
    Test-Path (Join-Path $r 'evidence\campaign\1\cg001.compare.json') | Should Be $true
  }
}

Describe 'run-campaign.ps1 resume' {
  It 'skips games that already have a row; error rows are retried only with -RetryErrors' {
    $r = New-FakeRoot 'resume' @{ games = @('cg001', 'cg002', 'cg003') }
    $camp = Join-Path $r 'evidence\campaign\1'
    New-Item -ItemType Directory -Force $camp | Out-Null
    Set-Content (Join-Path $camp 'summary.jsonl') @('{"match":"cg001","status":"ok","frames":5}', '{"match":"cg002","status":"oracle-error","note":"old"}') -Encoding ASCII
    Invoke-Runner $r @{ Count = 3 }
    $caps = (Get-Calls $r) -match '^capture'
    $caps.Count | Should Be 1
    $caps[0] | Should Match ' cg003 '
    Set-Content (Join-Path $r 'calls.log') '' -Encoding ASCII
    Invoke-Runner $r @{ Count = 3; RetryErrors = $true }
    $caps = (Get-Calls $r) -match '^capture'
    $caps.Count | Should Be 1
    $caps[0] | Should Match ' cg002 '
    $rows = @(Get-Rows $r)
    $rows.Count | Should Be 3
    ($rows | Where-Object { $_.match -eq 'cg002' }).status | Should Be 'ok'
  }
}

Describe 'run-campaign.ps1 -Target' {
  It 'qb64 (default) captures with tools\oracle\capture-match.ps1 and runs the port with --target qb64' {
    $r = New-FakeRoot 'qb64' @{}
    Invoke-Runner $r @{ BanEvery = 3 }
    $calls = Get-Calls $r
    $calls -contains 'capture oracle cg001 ban=3' | Should Be $true
    ($calls -match '^npm match-frames .*cg001\.txt --ban-every 3 --target qb64$').Count | Should Be 1
    $calls -contains 'npm compare-match cg001 --target qb64' | Should Be $true
    $row = @(Get-Rows $r '1')
    $row[0].status | Should Be 'ok'
    $row[0].banEvery | Should Be 3
    # an identical game cleans up its frames and compare json
    Test-Path (Join-Path $r 'evidence\oracle\oracle-cg001-r1-open.attr') | Should Be $false
    Test-Path (Join-Path $r 'evidence\compare\match-cg001.json') | Should Be $false
  }

  It 'qbasic captures with tools\dos\run-dos-oracle.ps1, reads evidence\dos\frames and runs the port with --target qbasic' {
    $r = New-FakeRoot 'qbasic' @{}
    Invoke-Runner $r @{ Target = 'qbasic' }
    $calls = Get-Calls $r
    $calls -contains 'capture dos cg001 ban=2' | Should Be $true
    ($calls -match '^capture oracle').Count | Should Be 0
    ($calls -match '^npm match-frames .* --target qbasic$').Count | Should Be 1
    $calls -contains 'npm compare-match cg001 --target qbasic' | Should Be $true
    $row = @(Get-Rows $r 'qbasic-1')
    $row[0].status | Should Be 'ok'
    Test-Path (Join-Path $r 'evidence\dos\frames\oracle-cg001-r1-open.attr') | Should Be $false
  }
}

Describe 'run-campaign.ps1 wait-for-memory' {
  # Get-FreeMB is defined inside the runner (script scope), so a Mock of it would never be reached. Mock what it calls:
  # Get-CimInstance (FreePhysicalMemory is in KB) and Start-Sleep. Pester 3.4: Should Be syntax.
  It 'below MinFreeMB it waits 30 s per step, retries, then plays the game and never stops the run' {
    $r = New-FakeRoot 'memwait' @{}
    $global:memReads = 0
    # reads 1-2 (loop test + message) are 500 MB, from read 3 on 2000 MB: one 30 s wait, then continue
    Mock Get-CimInstance { $global:memReads++; New-Object psobject -Property @{ FreePhysicalMemory = $(if ($global:memReads -le 2) { 500 * 1024 } else { 2000 * 1024 }) } }
    Mock Start-Sleep { }
    $oldPath = $env:PATH
    $env:PATH = (Join-Path $r 'bin') + ';' + $oldPath
    Push-Location $r
    try { $out = (& (Join-Path $r 'tools\campaign\run-campaign.ps1') -Seed 1 -Count 1 -MinFreeMB 1000 *>&1 | Out-String) }
    finally { Pop-Location; $env:PATH = $oldPath }
    Assert-MockCalled Get-CimInstance -Exactly 3 -Scope It
    Assert-MockCalled Start-Sleep -Exactly 1 -Scope It -ParameterFilter { $Seconds -eq 30 }
    $out | Should Match 'free memory 500 MB < 1000 MB, waiting 30 s'
    $row = @(Get-Rows $r)
    $row.Count | Should Be 1
    $row[0].status | Should Be 'ok'
    @(Get-Rows $r | Where-Object { $_.status -match 'error' }).Count | Should Be 0
    (Get-Calls $r) -contains 'capture oracle cg001 ban=2' | Should Be $true
  }
}
