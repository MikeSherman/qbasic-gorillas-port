import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// The tooling is Node only (issue #279). A PowerShell script or analyser settings file must not come back.
describe('no PowerShell files', () => {
  it('tracks no .ps1 or .psd1 file', () => {
    const files = execFileSync('git', ['ls-files', '*.ps1', '*.psd1'], { encoding: 'utf8' })
      .split(/\r?\n/)
      .filter(Boolean);
    expect(files).toEqual([]);
  });
});
