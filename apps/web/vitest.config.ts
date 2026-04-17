import { defineConfig } from 'vitest/config';
import { withCoverage } from '../../vitest.coverage';

export default defineConfig({
  test: withCoverage(
    {
      include: ['**/*.test.ts', '**/*.test.tsx'],
      exclude: ['node_modules/**', '.next/**', 'out/**'],
    },
    ['app/**/*.{ts,tsx}'],
  ),
});
