// Lint rules shared by the phone app and the website.
import tseslint from 'typescript-eslint';

import { rules } from './rules.mjs';

const code = ['**/*.{ts,tsx}'];
const tests = ['**/*.{test,spec}.{ts,tsx}', '**/test/**', '**/e2e/**'];

/** @param {string} appFolder the folder that holds the app's tsconfig.json */
export const bartrConfig = (appFolder) => [
  {
    name: 'bartr/shared',
    files: code,
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { projectService: true, tsconfigRootDir: appFolder },
    },
    plugins: { bartr: { rules }, ts: tseslint.plugin },
    rules: {
      ...Object.fromEntries(Object.keys(rules).map((name) => [`bartr/${name}`, 'error'])),
      // A forgotten "await" hides errors, which is dangerous with money. A Supabase call
      // without it never runs at all, and checkThenables is what catches that.
      'ts/no-floating-promises': ['error', { checkThenables: true }],
      'ts/no-misused-promises': 'error',
      'ts/no-explicit-any': 'error',
      'ts/ban-ts-comment': ['error', { minimumDescriptionLength: 10 }],
      'ts/switch-exhaustiveness-check': 'error',
      'no-console': 'error',
      eqeqeq: 'error',
    },
  },
  {
    name: 'bartr/tests',
    files: tests,
    rules: { 'bartr/no-raw-color': 'off' },
  },
];
