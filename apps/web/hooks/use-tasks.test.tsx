import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';

import { useTasks } from './use-tasks';
import { server } from '@/mock/server';
import { mockTasksResponse } from '@/mock/handlers';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe('useTasks integration tests', () => {
  it('fetches and returns tasks successfully', async () => {
    const { result } = renderHook(() => useTasks(), {
      wrapper: createWrapper(),
    });

    expect(result.current.isLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data?.data).toHaveLength(2);
    expect(result.current.data?.data[0]?.title).toBe(
      'Complete MSW Integration',
    );
  });

  it('handles an empty task list', async () => {
    server.use(
      http.get('http://localhost:4000/api/v1/tasks', () => {
        return HttpResponse.json({
          data: [],
          nextCursor: null,
        });
      }),
    );

    const { result } = renderHook(() => useTasks(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data?.data).toHaveLength(0);
  });

  it('handles server errors correctly', async () => {
    server.use(
      http.get('http://localhost:4000/api/v1/tasks', () => {
        return HttpResponse.json(
          { message: 'Internal server error' },
          { status: 500 },
        );
      }),
    );

    const { result } = renderHook(() => useTasks(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBeDefined();
    expect(result.current.error?.message).toBe('Internal server error');
  });

  it('sends the cursor when fetching the next page', async () => {
    const requestSpy = vi.fn();

    server.use(
      http.get('http://localhost:4000/api/v1/tasks', ({ request }) => {
        const url = new URL(request.url);

        requestSpy({
          cursor: url.searchParams.get('cursor'),
          limit: url.searchParams.get('limit'),
        });

        return HttpResponse.json(mockTasksResponse);
      }),
    );

    const { result } = renderHook(() => useTasks(2), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(requestSpy).toHaveBeenCalledWith({
      cursor: '2',
      limit: '10',
    });
  });
});
