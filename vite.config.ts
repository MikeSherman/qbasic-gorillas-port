import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1' },
  // vitest 2 never failed a synchronous test for running past 5 s; vitest 5 does.
  // shortcut: one generous global limit, tighten per test if a hang ever needs catching.
  // coverage is collected only by `npm run test:coverage` (--coverage); `npm test` and `npm run check` do not.
  // No threshold: the figures are published, not gated.
  test: {
    testTimeout: 120_000,
    // Stryker's sandbox copies (npm run test:mutation) are not tests of this checkout.
    exclude: [...configDefaults.exclude, '.stryker-tmp/**'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      reporter: ['text-summary', 'json-summary', 'html'],
      reportsDirectory: 'coverage',
    },
  },
});
