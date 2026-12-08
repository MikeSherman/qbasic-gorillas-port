import { execFileSync } from 'node:child_process';

/** Writes e2e-out/expected-<target>.json from the headless ui-frames path before any browser starts. */
export default function globalSetup(): void {
  execFileSync('npx', ['tsx', 'e2e/make-expected.ts', 'e2e-out'], { stdio: 'inherit', env: { ...process.env, TZ: 'UTC' } });
}
