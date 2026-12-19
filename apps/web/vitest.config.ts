import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
  test: {
    environment: 'jsdom',
    environmentOptions: {
      jsdom: {
        url: 'http://localhost:4000',
      },
    },
    globals: true,
    include: ['**/*.test.ts', '**/*.test.tsx'],
    setupFiles: ['./src/test/setup.ts'],
    exclude: ['**/node_modules/**', '**/dist/**'],
    coverage: {
      provider: 'v8',
      include: [
        'actions/safeAction.ts',
        'actions/deleteTaskAction.ts',
        'actions/task-actions.ts',
        'actions/updateTaskAction.ts',
        'app/(dashboard)/tasks/page.tsx',
        'components/tasks/edit-task-dialog.tsx',
        'components/tasks/task-actions.tsx',
        'components/tasks/task-dialog.tsx',
        'hooks/use-tasks.ts',
        'lib/api.ts',
        'lib/api-error.ts',
      ],
      exclude: ['**/*.test.ts', '**/*.test.tsx', 'src/test/**', 'mocks/**'],
      thresholds: {
        statements: 83,
        branches: 80,
        functions: 67,
        lines: 83,
      },
    },
  },
});
