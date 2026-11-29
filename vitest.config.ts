import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    testTimeout: 20000,
    hookTimeout: 20000,
    env: {
      DATABASE_URL: 'mongodb://127.0.0.1:27017/buscatunido_unit',
      SQL_DATABASE_URL: 'postgresql://127.0.0.1:5432/buscatunido_unit',
      SKIP_DB_CONNECT: 'true',
      NODE_ENV: 'test',
      JWT_SECRET: 'test-jwt-secret-key-for-unit-tests',
      PUBLIC_JWT_EXPIRATION: '7d',
      PUBLIC_PORT: '4000',
      PUBLIC_CORS_ORIGIN: 'http://localhost:3000',
    },
  },
});
