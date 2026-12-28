import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse, delay } from 'msw';
import { vi } from 'vitest';

import { TaskActions } from './task-actions';
import { toast } from 'sonner';
import { server } from '@/mock/server';

const toastMocks = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: vi.fn(() => ({
      value: 'test-token',
    })),
  })),
}));

vi.mock('sonner', () => ({
  toast: toastMocks,
}));

const API_URL = 'http://localhost:4000';

const task = {
  id: 10,
  title: 'Complete Delete Integration Testing',
  completed: false,
  priority: 'high' as const,
  userId: 1,
  dueDate: null,
};

function renderTaskActions() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });

  const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

  render(
    <QueryClientProvider client={queryClient}>
      <TaskActions
        taskId={task.id}
        title={task.title}
        completed={task.completed}
        priority={task.priority}
        dueDate={task.dueDate}
      />
    </QueryClientProvider>,
  );

  return { queryClient, invalidateSpy };
}

async function clickDelete(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Task actions' }));

  await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
}

describe('TaskActions delete integration tests with MSW', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // 1. Successful deletion and correct request
  it('sends a DELETE request for the correct task and displays success', async () => {
    const user = userEvent.setup();

    let receivedUrl = '';
    let receivedMethod = '';

    server.use(
      http.delete(`${API_URL}/api/v1/tasks/:id`, ({ request }) => {
        receivedUrl = new URL(request.url).pathname;
        receivedMethod = request.method;

        return HttpResponse.json({
          success: true,
          message: 'Task deleted successfully',
          tasks: task,
        });
      }),
    );

    renderTaskActions();

    await clickDelete(user);

    await waitFor(() => {
      expect(receivedMethod).toBe('DELETE');
      expect(receivedUrl).toBe('/api/v1/tasks/10');
    });

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Task deleted successfully!');
    });
  });

  // 2. Query invalidation
  it('invalidates task queries after successful deletion', async () => {
    const user = userEvent.setup();

    server.use(
      http.delete(`${API_URL}/api/v1/tasks/:id`, () => {
        return HttpResponse.json({
          success: true,
          message: 'Deleted',
          tasks: task,
        });
      }),
    );

    const { invalidateSpy } = renderTaskActions();

    await clickDelete(user);

    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: ['tasks'],
      });
    });
  });

  // 3. API failure
  it('displays an error when the delete request fails', async () => {
    const user = userEvent.setup();

    server.use(
      http.delete(`${API_URL}/api/v1/tasks/:id`, () => {
        return HttpResponse.json(
          { message: 'Database unavailable' },
          { status: 500 },
        );
      }),
    );

    renderTaskActions();

    await clickDelete(user);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        'Something went wrong. Please try again.',
      );
    });
  });

  // 4. Pending state
  it('shows Deleting while the delete request is processing', async () => {
    const user = userEvent.setup();

    server.use(
      http.delete(`${API_URL}/api/v1/tasks/:id`, async () => {
        await delay(500);

        return HttpResponse.json({
          success: true,
          message: 'Deleted',
          tasks: task,
        });
      }),
    );

    renderTaskActions();

    await clickDelete(user);

    await user.click(screen.getByRole('button', { name: 'Task actions' }));

    const deletingItem = await screen.findByRole('menuitem', {
      name: 'Deleting...',
    });

    expect(deletingItem).toHaveAttribute('aria-disabled', 'true');
  });
});
