import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from '@typescript-eslint/eslint-plugin';

// The browser and node globals are listed by hand because the `globals` package is not a declared
// dependency. shortcut: add `globals` as a devDependency if this list keeps growing.
const globals = Object.fromEntries(
  [
    'process',
    'console',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'URLSearchParams',
    'performance',
    'ImageData',
    'document',
    'HTMLCanvasElement',
    'HTMLDivElement',
    'window',
    'TextEncoder',
    'CanvasRenderingContext2D',
    'setTimeout',
    'KeyboardEvent',
  ].map((name) => [name, 'readonly']),
);

// src/sim must be deterministic, and src/render with it, since collision reads drawn pixels:
// no clock, no randomness, no DOM or host APIs, no import of the page, audio or CLI layers.
// Neither folder uses canvas or DOM types today; drawing goes into plain pixel buffers.
// Tests are exempt (they read fixtures from disk). tools/lint-determinism.test.ts proves each ban.
const deterministic = {
  globals: [
    'Date',
    'performance',
    'setTimeout',
    'setInterval',
    'setImmediate',
    'clearTimeout',
    'clearInterval',
    'queueMicrotask',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'window',
    'document',
    'navigator',
    'globalThis',
    'self',
    'crypto',
    'fetch',
    'localStorage',
    'sessionStorage',
    'process',
  ].map((name) => ({ name, message: 'src/sim and src/render are deterministic: no clock, randomness, DOM or host API.' })),
  properties: [
    { object: 'Math', property: 'random', message: 'Use the QBasic RNG in src/sim/rng.ts.' },
  ],
  imports: {
    patterns: [
      { group: ['**/ui/**', '**/audio/**', '**/demo/**', '**/tools/**'], message: 'src/sim and src/render must not import the page, audio or CLI layers.' },
      { group: ['node:*', 'react', 'react-dom', 'react/*', 'react-dom/*'], message: 'src/sim and src/render use no host or UI modules.' },
    ],
  },
};
const deterministicFiles = ['src/sim/**/*.ts', 'src/render/**/*.ts'];
const deterministicIgnores = ['**/*.test.ts'];

export default defineConfig([
  // Every folder in .gitignore: local output and tooling a clone does not have (evidence/,
  // e2e-out/, qb64/, ...). Keep in step with .gitignore; tools/lint-ignores.test.ts checks it.
  {
    ignores: [
      'node_modules/',
      'dist/',
      'coverage/',
      '.vscode/',
      '.idea/',
      'qb64/',
      'evidence/',
      'e2e-out/',
      'test-results/',
      '.stryker-tmp/',
      'mutation-out/',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs['flat/recommended']],
    languageOptions: { globals },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: deterministicFiles,
    ignores: deterministicIgnores,
    rules: {
      'no-restricted-globals': ['error', ...deterministic.globals],
      'no-restricted-properties': ['error', ...deterministic.properties],
      'no-restricted-imports': ['error', deterministic.imports],
    },
  },
  // The one documented clock read: timerSeed's `now = new Date()` default (RANDOMIZE TIMER).
  // Every other ban still applies to this file.
  {
    files: ['src/sim/game.ts'],
    rules: {
      'no-restricted-globals': ['error', ...deterministic.globals.filter((g) => g.name !== 'Date')],
    },
  },
]);
