import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// tools/check-fixture-change.mjs reads the changed file names of a PR on stdin and fails when a
// parity-gate fixture or gate test changed, unless the PR has the `fixture-change` label.
function run(files: string[], label?: string) {
  const env = { ...process.env, FIXTURE_CHANGE_LABEL: label ?? '' };
  const r = spawnSync(process.execPath, ['tools/check-fixture-change.mjs'], { input: files.join('\n'), env, encoding: 'utf8' });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
}

const protectedFiles = [
  'src/demo/__fixtures__/oracle-a_crater.hashes',
  'src/render/__fixtures__/oracle-frame-2024.rle',
  'src/sim/__fixtures__/qbasic-banana.hex',
  'tools/dos/fixtures/qbasic-raster/ARC1.BIN.gz',
  'src/render/oracle-frame-gate.test.ts',
  'src/demo/midgame-oracle-gate.test.ts',
  'src/demo/dos-gate.test.ts',
  'src/sim/qbasic-banana.test.ts',
  'src/sim/timer-seed-edges.test.ts',
  'src/sim/timer-seed-qb64-edges.test.ts',
];

describe('check-fixture-change', () => {
  it.each(protectedFiles)('fails when %s changes without the label', (file) => {
    const r = run(['README.md', file]);
    expect(r.status).toBe(1);
    expect(r.out).toContain(file);
    expect(r.out).toContain('fixture-change');
  });

  it('passes with the label and names the files', () => {
    const r = run(protectedFiles, 'true');
    expect(r.status).toBe(0);
    expect(r.out).toContain(protectedFiles[0]);
  });

  it('passes when no gate file changed', () => {
    const r = run(['README.md', 'src/sim/play-shot.ts', 'src/demo/__fixtures__.md', '']);
    expect(r.status).toBe(0);
  });

  it('handles Windows line endings', () => {
    expect(run(['src/sim/__fixtures__/qb64-timer.txt\r']).status).toBe(1);
  });
});
