// Free memory in MB, meaning "available without paging". os.freemem() on macOS leaves out reclaimable pages
// (914 MB on a 32 GB Mac with 16 GB reclaimable), so macOS reads vm_stat and Linux reads MemAvailable.
/* global process */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import os from 'node:os';

/** MB from `vm_stat` output: (free + inactive + speculative) pages times the page size. undefined if it does not parse. */
export function parseVmStat(text) {
  const size = /page size of (\d+) bytes/.exec(text)?.[1];
  const get = (label) => new RegExp(`^Pages ${label}:\\s+(\\d+)\\.`, 'm').exec(text)?.[1];
  const parts = [get('free'), get('inactive'), get('speculative')];
  if (size === undefined || parts.some((p) => p === undefined)) return undefined;
  return (parts.reduce((a, p) => a + Number(p), 0) * Number(size)) / (1024 * 1024);
}

/** MB from /proc/meminfo text (`MemAvailable`, in kB). undefined if it does not parse. */
export function parseMemInfo(text) {
  const kb = /^MemAvailable:\s+(\d+)\s+kB/m.exec(text)?.[1];
  return kb === undefined ? undefined : Number(kb) / 1024;
}

export function freeMB({
  platform = process.platform,
  exec = (cmd) => execFileSync(cmd, { encoding: 'utf8' }),
  readFile = (p) => readFileSync(p, 'utf8'),
  freemem = os.freemem,
} = {}) {
  let mb;
  try {
    if (platform === 'darwin') mb = parseVmStat(exec('vm_stat'));
    else if (platform === 'linux') mb = parseMemInfo(readFile('/proc/meminfo'));
  } catch {
    mb = undefined;
  }
  return mb ?? freemem() / (1024 * 1024);
}
