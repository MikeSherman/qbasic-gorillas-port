// Runs every browser-test mode (e2e/run-local.sh) in sequence: the image-pin check, npm run check, the PR smoke,
// the negative controls, the oracle mode when the evidence folder exists, the Pages base-path build.
//   npm run test:browser:local [-- --docker | --host] [--out <folder>] [--evidence <folder>]
// Route: on macOS and Linux, directly on the host with Playwright's own browsers (default; --docker uses the
// pinned image instead). On a Windows host Playwright never runs directly: Docker only, --host is refused.
// The Docker route runs the pinned Playwright image, with Node copied from the pinned node:<.nvmrc> image.
// Writes summary.md, summary.tsv and exit-code.txt in --out (default e2e-out/local). Exit code 0 only if every
// step met its expectation; 2 for a missing precondition (Docker, flags, no pinned node image); 3 if the Node
// major differs from .nvmrc. Replaces e2e/run-local.ps1. Tested by e2e/run-local.test.ts.
/* global process, console */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

// tag must equal @playwright/test in package-lock.json (e2e/check-image-pin.mjs checks it)
export const IMAGE = 'mcr.microsoft.com/playwright:v1.66.1-noble@sha256:6e51ecafc37cbc4a35e851b5610767561f89e7f0de7d2e91032b74a24f854199';
// Node comes from .nvmrc, never from the Playwright image (which has its own Node 26): the node:<major> image
// pinned here is copied once into a Docker volume and put first on PATH in the Playwright container.
export const NODE_IMAGES = {
  22: 'node:22@sha256:452a97b71465cc1dfb61eddf8e5f3b6f156bab7de21f37d25d8a61eaccc24844',
  26: 'node:26@sha256:f8e5d4bb28fa55c74f1345166a082a10b7c68f22304350c1ce0d18358ae94996',
};

/** Which route runs the suite. `flag` is 'docker', 'host' or undefined; `platform` is process.platform. */
export function chooseRoute(platform, flag) {
  if (flag !== undefined && flag !== 'docker' && flag !== 'host') return { error: `unknown route ${flag}` };
  if (platform === 'win32') {
    if (flag === 'host') return { error: 'Playwright never runs directly on a Windows host: use Docker (npm run test:browser:local, no --host).' };
    return { route: 'docker' };
  }
  return { route: flag ?? 'host' };
}

export const nodeMajor = (nvmrc) => nvmrc.trim().split('.')[0].replace(/^v/, '');

/** The `docker run` arguments of the Docker route. NEG_CONTROL is not passed: run-local.sh sets it per negative-control step. */
export function dockerRunArgs({ repo, out, evidence, hasEvidence, volume, nodeImage, sha, entry }) {
  const args = ['run', '--rm', '--init', '--name', 'gorillas-browser-local', '--memory=2g', '--shm-size=1g',
    '-e', 'TZ=UTC', '-e', `RUN_SHA=${sha}`, '-e', `NODE_IMAGE=${nodeImage}`, '-e', `RUN_ENTRY=${entry}`,
    '-v', `${repo}:/src:ro`, '-v', `${out}:/out`, '-v', `${volume}:/opt/node:ro`];
  if (hasEvidence) args.push('-v', `${evidence}:/evidence:ro`);
  args.push(IMAGE, 'timeout', '1800', 'bash', '/src/e2e/run-local.sh');
  return args;
}

const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', ...opts });

function main(argv) {
  const { values } = parseArgs({
    args: argv,
    options: { docker: { type: 'boolean' }, host: { type: 'boolean' }, out: { type: 'string' }, evidence: { type: 'string' } },
  });
  const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const out = resolve(values.out ?? join(repo, 'e2e-out', 'local'));
  const evidence = resolve(values.evidence ?? join(repo, 'evidence'));
  if (values.docker && values.host) {
    console.log('Pass --docker or --host, not both.');
    return 2;
  }
  const chosen = chooseRoute(process.platform, values.docker ? 'docker' : values.host ? 'host' : undefined);
  if (chosen.error) {
    console.log(chosen.error);
    return 2;
  }
  mkdirSync(out, { recursive: true });
  const hasEvidence = existsSync(join(evidence, 'oracle'));
  if (!hasEvidence) console.log(`No evidence folder at ${evidence}: the oracle steps will be SKIPPED (they need the local oracle frames).`);

  const sha = (run('git', ['-C', repo, 'rev-parse', 'HEAD']).stdout ?? '').trim() || 'unknown';
  const dirty = (run('git', ['-C', repo, 'status', '--porcelain']).stdout ?? '').trim() !== '';
  const runSha = dirty ? `${sha}+uncommitted` : sha;
  const entry = process.env.npm_lifecycle_event ? `npm run ${process.env.npm_lifecycle_event} (e2e/run-local.mjs)` : 'e2e/run-local.mjs (called directly)';
  console.log(`commit ${runSha}, output ${out}, route ${chosen.route}`);

  let rc;
  if (chosen.route === 'host') {
    const work = mkdtempSync(join(tmpdir(), 'gorillas-browser-'));
    try {
      const env = { ...process.env, SRC: repo, OUT: out, WORK: work, EVIDENCE: evidence, RUN_SHA: runSha, RUN_ENTRY: entry, NODE_IMAGE: 'the host', TZ: 'UTC' };
      rc = run('bash', [join(repo, 'e2e', 'run-local.sh')], { stdio: 'inherit', env, timeout: 1800_000 }).status ?? 1;
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  } else {
    rc = runDocker({ repo, out, evidence, hasEvidence, sha: runSha, entry });
  }
  writeFileSync(join(out, 'exit-code.txt'), `exit ${rc}\n`);
  console.log(`summary: ${join(out, 'summary.md')}, exit ${rc}`);
  return rc;
}

function runDocker({ repo, out, evidence, hasEvidence, sha, entry }) {
  const v = run('docker', ['version', '--format', '{{.Server.Version}}']);
  if (v.error?.code === 'ENOENT') {
    console.log('Docker is not installed (no docker on PATH). Install Docker Desktop, or on macOS or Linux run on the host: npm run test:browser:local -- --host');
    return 2;
  }
  if (v.status !== 0) {
    console.log('Docker is not running: start Docker Desktop, then run this again. On macOS or Linux you can run on the host instead: npm run test:browser:local -- --host');
    return 2;
  }
  const running = run('docker', ['ps', '-q']).stdout.trim().split('\n').filter(Boolean);
  if (running.length > 0) {
    console.log(`Another container is running (${running.join(',')}); this runner starts one container at a time. Stop it first.`);
    return 2;
  }
  const want = nodeMajor(readFileSync(join(repo, '.nvmrc'), 'utf8'));
  const nodeImage = NODE_IMAGES[want];
  if (!nodeImage) {
    console.log(`.nvmrc asks for Node ${want}, which has no pinned node image in e2e/run-local.mjs. Add its digest there.`);
    return 2;
  }
  const volume = `gorillas-node-${want}-${nodeImage.split(':').at(-1).slice(0, 12)}`;
  if (run('docker', ['volume', 'inspect', volume]).status !== 0) {
    console.log(`Copying Node ${want} from ${nodeImage} into volume ${volume}`);
    const cp = run('docker', ['run', '--rm', '--memory=1g', '-v', `${volume}:/opt/node`, nodeImage, 'cp', '-a', '/usr/local/bin', '/usr/local/lib', '/usr/local/include', '/opt/node/'], { stdio: 'inherit' });
    if (cp.status !== 0) {
      run('docker', ['volume', 'rm', volume]);
      console.log('Copying Node into the volume failed.');
      return 2;
    }
  }
  console.log(`.nvmrc Node ${want} from ${nodeImage} (host Node ${process.version} is not used)`);
  return run('docker', dockerRunArgs({ repo, out, evidence, hasEvidence, volume, nodeImage, sha, entry }), { stdio: 'inherit' }).status ?? 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
