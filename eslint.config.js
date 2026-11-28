import js from '@eslint/js';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsparser from '@typescript-eslint/parser';

export default [
  { ignores: ['dist/', 'node_modules/', 'coverage/', 'qb64/'] },
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parser: tsparser,
      parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
      globals: {
        process: 'readonly',
        console: 'readonly',
        requestAnimationFrame: 'readonly',
      URLSearchParams: 'readonly',
        performance: 'readonly',
        ImageData: 'readonly',
        document: 'readonly',
        HTMLCanvasElement: 'readonly',
        window: 'readonly',
        TextEncoder: 'readonly',
        CanvasRenderingContext2D: 'readonly',
        setTimeout: 'readonly',
        KeyboardEvent: 'readonly',
        HTMLDivElement: 'readonly',
        cancelAnimationFrame: 'readonly',
      },
    },
    plugins: { '@typescript-eslint': tseslint },
    rules: {
      ...tseslint.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
];
