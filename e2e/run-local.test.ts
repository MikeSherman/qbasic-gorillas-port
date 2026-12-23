import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error TS7016: the .mjs tool has no declaration file, and it is not type-checked (tools/*.mjs convention)
import { IMAGE, NODE_IMAGES, chooseRoute, dockerRunArgs, nodeMajor } from './run-local.mjs';

// e2e/run-local.mjs picks the route of npm run test:browser:local. Playwright never runs directly on a Windows host.
describe('run-local route', () => {
  it('uses the host on macOS and Linux by default, Docker on request', () => {
    for (const p of ['darwin', 'linux']) {
      expect(chooseRoute(p, undefined)).toEqual({ route: 'host' });
      expect(chooseRoute(p, 'host')).toEqual({ route: 'host' });
      expect(chooseRoute(p, 'docker')).toEqual({ route: 'docker' });
    }
  });
  it('uses Docker on a Windows host and refuses the host route', () => {
    expect(chooseRoute('win32', undefined)).toEqual({ route: 'docker' });
    expect(chooseRoute('win32', 'docker')).toEqual({ route: 'docker' });
    expect(chooseRoute('win32', 'host')).toEqual({ error: expect.stringContaining('never runs directly on a Windows host') });
  });
  it('rejects an unknown route', () => {
    expect(chooseRoute('linux', 'podman')).toEqual({ error: expect.stringContaining('podman') });
  });
});

describe('run-local docker route', () => {
  const base = { repo: '/r', out: '/o', evidence: '/e', hasEvidence: false, volume: 'v', nodeImage: 'node:26@sha256:x', sha: 'abc', entry: 'e' };
  it('passes the same arguments as e2e/run-local.ps1 did, evidence only when present', () => {
    const a = dockerRunArgs(base);
    expect(a).toEqual([
      'run', '--rm', '--init', '--name', 'gorillas-browser-local', '--memory=2g', '--shm-size=1g',
      '-e', 'TZ=UTC', '-e', 'RUN_SHA=abc', '-e', 'NODE_IMAGE=node:26@sha256:x', '-e', 'RUN_ENTRY=e',
      '-v', '/r:/src:ro', '-v', '/o:/out', '-v', 'v:/opt/node:ro',
      IMAGE, 'timeout', '1800', 'bash', '/src/e2e/run-local.sh',
    ]);
    expect(dockerRunArgs({ ...base, hasEvidence: true })).toContain('/e:/evidence:ro');
  });
  it('has a pinned node image for the major in .nvmrc', () => {
    expect(NODE_IMAGES[nodeMajor(readFileSync('.nvmrc', 'utf8')) as unknown as keyof typeof NODE_IMAGES]).toBeTruthy();
    expect(nodeMajor('v26.15.0\n')).toBe('26');
  });
});

describe('run-local CLI', () => {
  const cli = (args: string[], env: Record<string, string> = {}) => {
    const r = spawnSync(process.execPath, ['e2e/run-local.mjs', ...args, '--out', 'e2e-out/run-local-test'], {
      encoding: 'utf8',
      env: { ...process.env, PATH: '/nonexistent', ...env },
    });
    return { status: r.status, out: `${r.stdout}${r.stderr}` };
  };
  it('exits 2 with a clear message when Docker is missing, not a crash', () => {
    const r = cli(['--docker']);
    expect(r.status).toBe(2);
    expect(r.out).toContain('Docker is not installed');
    expect(r.out).not.toMatch(/Error|node:internal|\n\s+at /);
  });
  it('exits 2 when both routes are asked for', () => {
    const r = cli(['--docker', '--host']);
    expect(r.status).toBe(2);
    expect(r.out).toContain('not both');
  });
});
