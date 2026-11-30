import { defineConfig } from 'vitest/config';
import { withCoverage } from '../../vitest.coverage';

export default defineConfig({
  test: withCoverage(
    {
      environment: 'node',
      exclude: ['.next/**', 'out/**', '**/node_modules/**'],
      include: ['**/*.test.ts', '**/*.test.tsx'],
    },
    ['**/*.{ts,tsx}'],
  ),
});
