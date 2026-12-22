// Run a child process with a time limit, and wait for a file. Replaces Start-Process ... WaitForExit + Kill().
/* global process, setTimeout, clearTimeout */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { sleep } from './sleep.mjs';

/**
 * Run cmd with args, no shell. On timeout the whole process tree is killed
 * (POSIX: the process group; Windows: taskkill /T /F).
 * @returns {Promise<{code: number|null, signal: string|null, timedOut: boolean, ms: number}>}
 */
export function runProcess(cmd, args = [], { cwd, env, timeoutMs, stdio = 'inherit', platform = process.platform } = {}) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const child = spawn(cmd, args, { cwd, env, stdio, windowsHide: true, detached: platform !== 'win32' });
    let timedOut = false;
    const timer =
      timeoutMs === undefined
        ? undefined
        : setTimeout(() => {
            timedOut = true;
            killTree(child.pid, platform);
          }, timeoutMs);
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal, timedOut, ms: Date.now() - start });
    });
  });
}

export function killTree(pid, platform = process.platform) {
  if (pid === undefined) return;
  try {
    if (platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true });
    else process.kill(-pid, 'SIGKILL');
  } catch {
    // already gone
  }
}

/** Poll until the file exists. Returns true, or false after timeoutMs. */
export async function waitForFile(file, { timeoutMs, pollMs = 200, sleepFn = sleep, now = Date.now } = {}) {
  const end = now() + timeoutMs;
  while (!existsSync(file)) {
    if (now() >= end) return false;
    await sleepFn(pollMs);
  }
  return true;
}
