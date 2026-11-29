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
  { ignores: ['dist/', 'node_modules/', 'coverage/', 'qb64/'] },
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
