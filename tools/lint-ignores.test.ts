import { readFileSync } from 'node:fs';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Every folder in .gitignore is local output or tooling (evidence/, e2e-out/, qb64/, ...).
// `npm run check` lints the whole tree, so a working checkout with these folders must not
// fail lint on files a clone never has (issue #236).
const gitignoredFolders = readFileSync('.gitignore', 'utf8')
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line.endsWith('/') && !line.startsWith('#') && !line.startsWith('!'));

describe('eslint ignores', () => {
  it('finds the folders in .gitignore', () => {
    expect(gitignoredFolders).toEqual(expect.arrayContaining(['evidence/', 'e2e-out/']));
  });

  it.each(gitignoredFolders)('ignores files under %s', async (folder) => {
    const eslint = new ESLint();
    for (const name of ['x.mjs', 'x.js', 'nested/x.ts']) {
      expect(await eslint.isPathIgnored(`${folder}${name}`), `${folder}${name}`).toBe(true);
    }
  });
});
