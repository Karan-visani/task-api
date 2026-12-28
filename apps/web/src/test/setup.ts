import { vi } from 'vitest';
import { server } from '@/mock/server';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';

process.env.NEXT_PUBLIC_API_URL = 'http://localhost:4000';

vi.stubGlobal(
  'EventSource',
  class {
    onerror: ((event: Event) => void) | null = null;

    addEventListener() {}

    close() {}
  },
);

beforeAll(() => {
  server.listen();
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});
