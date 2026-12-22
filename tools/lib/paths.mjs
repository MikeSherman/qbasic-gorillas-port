// Repo paths and platform file names shared by the Node tools. Replaces `Join-Path $PSScriptRoot '..\..'` and hard-coded `.exe`.
/* global process */
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/** The repository root (this file is tools/lib/paths.mjs). */
export function repoRoot() {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
}

export function evidenceDir(root = repoRoot()) {
  return path.join(root, 'evidence');
}

/** `base` with `.exe` on Windows only. */
export function exeName(base, platform = process.platform) {
  return platform === 'win32' ? `${base}.exe` : base;
}
