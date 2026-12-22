// A temporary folder that is removed afterwards, whatever happens. Replaces the `_run-<guid>` folders and try/finally Remove-Item.
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';

export async function withScratch(parentDir, prefix, fn) {
  mkdirSync(parentDir, { recursive: true });
  const dir = mkdtempSync(path.join(parentDir, `${prefix}-`));
  try {
    return await fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
