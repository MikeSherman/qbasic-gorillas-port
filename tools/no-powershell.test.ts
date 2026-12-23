import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const isPowerShell = (name: string): boolean => /\.(ps1|psd1)$/.test(name);

// The folders in .gitignore (node_modules/, evidence/, ...) hold local output, as in tools/lint-ignores.test.ts.
function ignoredFolders(root: string): Set<string> {
  const lines = existsSync(join(root, '.gitignore')) ? readFileSync(join(root, '.gitignore'), 'utf8').split(/\r?\n/) : [];
  const names = lines
    .map((line) => line.trim())
    .filter((line) => line.endsWith('/') && !line.startsWith('#') && !line.startsWith('!'))
    .map((line) => line.replace(/^\/|\/$/g, ''));
  return new Set(['.git', ...names]);
}

function walk(root: string, dir: string, skip: Set<string>, found: string[]): void {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const path = dir === '' ? entry.name : `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      if (!skip.has(entry.name) && !skip.has(path)) walk(root, path, skip, found);
    } else if (isPowerShell(entry.name)) {
      found.push(path);
    }
  }
}

// A git checkout lists the tracked files. A copy without .git (the one `npm run test:browser:local`
// checks, see e2e/run-local.sh) has no index, so it walks the tree and skips the .gitignore folders.
function powerShellFiles(root: string): string[] {
  if (existsSync(join(root, '.git'))) {
    return execFileSync('git', ['ls-files', '*.ps1', '*.psd1'], { cwd: root, encoding: 'utf8' })
      .split(/\r?\n/)
      .filter(Boolean);
  }
  const found: string[] = [];
  walk(root, '', ignoredFolders(root), found);
  return found.sort();
}

// The tooling is Node only (issue #279). A PowerShell script or analyser settings file must not come back.
describe('no PowerShell files', () => {
  it('tracks no .ps1 or .psd1 file', () => {
    expect(powerShellFiles('.')).toEqual([]);
  });

  it('finds .ps1 and .psd1 files in a copy without .git, and skips .gitignore folders', () => {
    const root = mkdtempSync(join(tmpdir(), 'nops-'));
    writeFileSync(join(root, '.gitignore'), 'node_modules/\n# note/\n');
    for (const dir of ['node_modules/p', 'tools/x', 'note']) mkdirSync(join(root, dir), { recursive: true });
    for (const file of ['a.ps1', 'tools/x/B.PSD1.psd1', 'node_modules/p/c.ps1', 'note/d.ps1', 'ok.mjs']) {
      writeFileSync(join(root, file), '');
    }
    expect(powerShellFiles(root)).toEqual(['a.ps1', 'note/d.ps1', 'tools/x/B.PSD1.psd1']);
  });

  it('finds a tracked .ps1 file in a git checkout', () => {
    const root = mkdtempSync(join(tmpdir(), 'nops-git-'));
    execFileSync('git', ['init', '-q'], { cwd: root });
    writeFileSync(join(root, 'bad.ps1'), '');
    writeFileSync(join(root, 'ok.mjs'), '');
    execFileSync('git', ['add', 'bad.ps1', 'ok.mjs'], { cwd: root });
    expect(powerShellFiles(root)).toEqual(['bad.ps1']);
  });
});
