import { defineConfig } from 'vitest/config';
import dotenv from 'dotenv';
import { existsSync } from 'node:fs';
import path from 'node:path';

const testEnvPath = path.resolve(__dirname, '.env.test');

if (process.env.CI !== 'true' && existsSync(testEnvPath)) {
  const result = dotenv.config({ path: testEnvPath });

  if (result.error) {
    throw new Error('Could not load apps/api/.env.test');
  }
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('Test DATABASE_URL is missing');
}

const databaseName = new URL(databaseUrl).pathname.slice(1);

if (databaseName !== 'task_api_test_db') {
  throw new Error(
    `Unsafe test database: ${databaseName}. Expected task_api_test_db.`,
  );
}

export default defineConfig({
  test: {
    fileParallelism: false,
    globalSetup: ['./src/tests/global-setup.ts'],

    exclude: ['**/node_modules/**', '**/dist/**'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.test.ts',
        'src/tests/**',
        'src/generated/**',
        'src/server.ts',
        'src/test-prisma.ts',
        'src/middleware/authorize.ts',
      ],
      thresholds: {
        statements: 65,
        branches: 55,
        functions: 60,
        lines: 65,
      },
    },
  },
});
