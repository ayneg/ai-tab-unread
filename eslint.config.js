import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'dist-dev/**', 'node_modules/**', 'poc/poc.js'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: { console: 'readonly', process: 'readonly', Buffer: 'readonly', URL: 'readonly', performance: 'readonly' } },
  },
  {
    files: ['scripts/discover-selectors.js'],
    languageOptions: {
      globals: Object.fromEntries(
        ['console', 'document', 'location', 'performance', 'URLSearchParams', 'setTimeout', 'clearTimeout', 'MutationObserver'].map((g) => [g, 'readonly']),
      ),
    },
  },
  {
    rules: {
      'no-restricted-globals': ['error', 'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'],
      'no-restricted-properties': [
        'error',
        { object: 'navigator', property: 'sendBeacon' },
        { object: 'document', property: 'cookie' },
      ],
    },
  },
);
