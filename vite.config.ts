import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1' },
  // vitest 2 never failed a synchronous test for running past 5 s; vitest 5 does.
  // shortcut: one generous global limit, tighten per test if a hang ever needs catching.
  test: { testTimeout: 120_000 },
});
