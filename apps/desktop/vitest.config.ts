import { defineConfig } from 'vitest/config';
import { withCoverage } from '../../vitest.coverage';

export default defineConfig({
  test: withCoverage(
    {
      environment: 'node',
      environmentMatchGlobs: [['**/*.test.tsx', 'jsdom']],
      include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    },
    ['src/**/*.{ts,tsx}'],
  ),
});
