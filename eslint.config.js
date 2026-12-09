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
]);
