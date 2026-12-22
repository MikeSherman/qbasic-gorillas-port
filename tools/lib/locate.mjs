// Where the local-only inputs are. Each finder throws the message the .ps1 scripts gave.
/* global process */
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { evidenceDir, exeName, repoRoot } from './paths.mjs';

const isFile = (p) => existsSync(p) && statSync(p).isFile();

/** The original GORILLA.BAS: flag, then GORILLA_BAS, then evidence/oracle/GORILLA.BAS. */
export function findGorillaBas({ flag, env = process.env, root = repoRoot() } = {}) {
  const file = flag || env.GORILLA_BAS || path.join(evidenceDir(root), 'oracle', 'GORILLA.BAS');
  if (!isFile(file)) throw new Error(`original GORILLA.BAS not found: ${file} (pass --source or set GORILLA_BAS; see tools/oracle/README.md)`);
  return file;
}

/** QB64: flag, then QB64_EXE, then <root>/qb64/qb64[.exe]. */
export function findQb64({ flag, env = process.env, root = repoRoot(), platform = process.platform } = {}) {
  const file = flag || env.QB64_EXE || path.join(root, 'qb64', exeName('qb64', platform));
  if (!isFile(file)) throw new Error(`${exeName('qb64', platform)} not found: ${file} (set QB64_EXE)`);
  return file;
}

/** DOSBox-X: flag, then DOSBOX_X, then dosbox-x on PATH, then the Homebrew path on macOS. */
export function findDosBoxX({ flag, env = process.env, platform = process.platform } = {}) {
  if (flag || env.DOSBOX_X) {
    const file = flag || env.DOSBOX_X;
    if (!isFile(file)) throw new Error(`DOSBox-X not found: ${file}`);
    return file;
  }
  const name = exeName('dosbox-x', platform);
  const dirs = (env.PATH ?? '').split(path.delimiter).filter(Boolean);
  if (platform === 'darwin') dirs.push('/opt/homebrew/bin', '/usr/local/bin');
  for (const dir of dirs) if (isFile(path.join(dir, name))) return path.join(dir, name);
  throw new Error('DOSBox-X not configured: set DOSBOX_X or pass --dosbox');
}

/** QBASIC.EXE: flag, then QBASIC_EXE, then evidence/dos/QBASIC.EXE. */
export function findQBasic({ flag, env = process.env, root = repoRoot() } = {}) {
  const file = flag || env.QBASIC_EXE || path.join(evidenceDir(root), 'dos', 'QBASIC.EXE');
  if (!isFile(file)) throw new Error(`QBASIC.EXE not found: ${file} (set QBASIC_EXE)`);
  return file;
}
