import { defineConfig } from 'eslint/config';
import expo from 'eslint-config-expo/flat.js';

import { bartrConfig } from '../../tools/lint/config.mjs';

export default defineConfig([
  expo,
  bartrConfig(import.meta.dirname),
  { ignores: ['dist/*', 'dist-web/*', '.expo/*'] },
]);
