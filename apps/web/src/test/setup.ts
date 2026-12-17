process.env.NEXT_PUBLIC_API_URL = 'http://localhost:4000';

import { server } from '@/mock/server';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';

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
