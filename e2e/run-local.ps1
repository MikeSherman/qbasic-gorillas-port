# Runs every browser-test mode locally, in sequence, in the pinned Playwright image (Docker only, never
# a browser on the Windows host). Windows PowerShell 5.1. Usage, from the repo root:
#   npm run test:browser:local
#   npm.cmd run test:browser:local -- -Out C:\some\folder -Evidence C:\path\to\evidence
# Modes (see e2e/run-local.sh): check, pr, the negative controls, oracle (only when the evidence folder
# exists; mounted read-only), postdeploy (the base-path dist as pages.yml builds it). Writes summary.md,
# summary.tsv and exit-code.txt in -Out (default e2e-out\local). Exit code 0 only if every step met its
# expectation; 3 if the container's Node major differs from .nvmrc (node-mismatch.txt).
param(
  [string]$Out = '',
  [string]$Evidence = ''
)
# Continue, not Stop: under Windows PowerShell 5.1, Stop turns any stderr line of docker into an exception;
# every native call's exit code is checked instead.
$ErrorActionPreference = 'Continue'
# tag must equal @playwright/test in package-lock.json (e2e/check-image-pin.mjs checks it)
$image = 'mcr.microsoft.com/playwright:v1.65.2-noble@sha256:d25b33f3d4d72b7cdc149823ebe8ced8df5d9cd2ceb543cfc92e1bfac071d2e5'
$repo = Split-Path -Parent $PSScriptRoot
if ($Out -eq '') { $Out = Join-Path $repo 'e2e-out\local' }
if ($Evidence -eq '') { $Evidence = Join-Path $repo 'evidence' }
New-Item -ItemType Directory -Force -Path $Out | Out-Null

& docker version --format '{{.Server.Version}}' *> $null
if ($LASTEXITCODE -ne 0) { Write-Output 'Docker is not running: start Docker Desktop, then run this again.'; exit 2 }
$running = & docker ps -q
if ($running) { Write-Output ('Another container is running (' + ($running -join ',') + '); this runner starts one container at a time. Stop it first.'); exit 2 }

# Node comes from .nvmrc, never from the host or from the Playwright image (which has its own Node 26).
# The node:<major> image pinned below is copied once into a Docker volume and put first on PATH in the
# Playwright container; e2e/node-from-nvmrc.sh then fails if its Node major differs from .nvmrc.
$nodeImages = @{
  '22' = 'node:22@sha256:452a97b71465cc1dfb61eddf8e5f3b6f156bab7de21f37d25d8a61eaccc24844'
  '26' = 'node:26@sha256:f8e5d4bb28fa55c74f1345166a082a10b7c68f22304350c1ce0d18358ae94996'
}
$want = ((Get-Content (Join-Path $repo '.nvmrc') -Raw).Trim() -split '\.')[0]
if (-not $nodeImages.ContainsKey($want)) { Write-Output ('.nvmrc asks for Node ' + $want + ', which has no pinned node image in e2e/run-local.ps1. Add its digest there.'); exit 2 }
$nodeImage = $nodeImages[$want]
$volume = 'gorillas-node-' + $want + '-' + $nodeImage.Split(':')[-1].Substring(0, 12)
& docker volume inspect $volume *> $null
if ($LASTEXITCODE -ne 0) {
  Write-Output ('Copying Node ' + $want + ' from ' + $nodeImage + ' into volume ' + $volume)
  & docker run --rm --memory=1g -v ($volume + ':/opt/node') $nodeImage cp -a /usr/local/bin /usr/local/lib /usr/local/include /opt/node/
  if ($LASTEXITCODE -ne 0) { & docker volume rm $volume *> $null; Write-Output 'Copying Node into the volume failed.'; exit 2 }
}
$hostNode = & node --version 2>$null
Write-Output ('.nvmrc Node ' + $want + ' from ' + $nodeImage + ' (host Node ' + $hostNode + ' is not used)')
# recorded in env.txt: how this run was started
if ($env:npm_lifecycle_event) { $entry = 'npm run ' + $env:npm_lifecycle_event + ' (e2e/run-local.ps1)' }
else { $entry = 'e2e/run-local.ps1 (called directly)' }

$sha = (& git -C $repo rev-parse HEAD).Trim()
$dirty = & git -C $repo status --porcelain
if ($dirty) { $sha = $sha + '+uncommitted' }

# NEG_CONTROL is not passed here: e2e/run-local.sh sets it per negative-control step only.
$dockerArgs = @('run', '--rm', '--init', '--name', 'gorillas-browser-local', '--memory=2g', '--shm-size=1g',
  '-e', 'TZ=UTC', '-e', ('RUN_SHA=' + $sha), '-e', ('NODE_IMAGE=' + $nodeImage), '-e', ('RUN_ENTRY=' + $entry),
  '-v', ($repo + ':/src:ro'), '-v', ($Out + ':/out'), '-v', ($volume + ':/opt/node:ro'))
if (Test-Path (Join-Path $Evidence 'oracle')) {
  $dockerArgs += @('-v', ($Evidence + ':/evidence:ro'))
} else {
  Write-Output ('No evidence folder at ' + $Evidence + ': the oracle steps will be SKIPPED (they need the local oracle frames).')
}
$dockerArgs += @($image, 'timeout', '1800', 'bash', '/src/e2e/run-local.sh')
Write-Output ('commit ' + $sha + ', output ' + $Out)
& docker @dockerArgs
$rc = $LASTEXITCODE
Set-Content -Encoding ascii -Path (Join-Path $Out 'exit-code.txt') -Value ('exit ' + $rc)
Write-Output ('summary: ' + (Join-Path $Out 'summary.md') + ', exit ' + $rc)
exit $rc
