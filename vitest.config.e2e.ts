import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    setupFiles: ['./test/vitest-setup.ts'],
    env: {
      JWT_SECRET: 'test-jwt-secret-key-for-e2e-tests',
    },
  },
});
