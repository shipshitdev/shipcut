import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    exclude: ['.next/**', 'out/**'],
    include: ['**/*.test.ts', '**/*.test.tsx'],
  },
});
