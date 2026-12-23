import { defineConfig, devices } from '@playwright/test';

/**
 * Browser tests (e2e/*.pw.ts). CI runs them in the pinned Playwright image. Locally: directly on a macOS or
 * Linux host (npx playwright install chromium), or in the same image in Docker (npm run test:browser:local -- --docker),
 * which is the only route on a Windows host. No test loads the live site.
 *
 * Modes:
 *   PR check (default):  serves dist/ with `vite preview` on 127.0.0.1:4173 (base /)
 *   Pages pre-upload:    PW_BASE=/qbasic-gorillas-port/ after `npm run build -- --base=/qbasic-gorillas-port/`
 *   oracle (local only): ORACLE_DIR=<evidence dir> also runs e2e/oracle.pw.ts against the oracle frames
 */
// e2e/oracle.pw.ts needs TZ=UTC (CI and e2e/run-local.sh set it). Set it here so a host run passes whatever the
// shell has (unset or another zone); the test workers inherit it.
process.env.TZ = 'UTC';

const base = process.env.PW_BASE ?? '/';

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.pw.ts', // not *.spec.ts / *.test.ts, so vitest (npm run check) never picks these up
  workers: 1,
  retries: 0,
  timeout: 120_000,
  // a hung run fails the CI job long before its 15-minute limit; the local oracle mode (9 matches) needs longer
  globalTimeout: (process.env.ORACLE_DIR ? 25 : 10) * 60_000,
  reporter: [['list'], ['json', { outputFile: 'e2e-out/report.json' }]],
  globalSetup: './e2e/global-setup.ts',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://127.0.0.1:4173${base}`,
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    timezoneId: 'UTC',
    locale: 'en-GB',
    launchOptions: { args: ['--disable-gpu', '--force-color-profile=srgb'] },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium' }],
  webServer: {
    // node, not npx: under npx the preview server outlived the run, and Vite 8's command lock then refused the next run
    command: `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort --base ${base}`,
    url: `http://127.0.0.1:4173${base}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
