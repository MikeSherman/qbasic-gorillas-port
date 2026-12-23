import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';

test('ui-screens writes all 14 screens and exits 0 (issue: hung after 07)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ui-screens-'));
  try {
    const r = spawnSync(process.execPath, ['--import', 'tsx', 'src/demo/ui-screens.ts', dir], { timeout: 60_000, encoding: 'utf8' });
    expect(r.error).toBeUndefined();
    expect(r.status).toBe(0);
    expect(readdirSync(dir).filter((f) => f.endsWith('.png'))).toHaveLength(14);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 90_000);
