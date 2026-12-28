import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse, delay } from 'msw';
import { vi } from 'vitest';

import { toast } from 'sonner';

import { TaskDialog } from './task-dialog';
import { server } from '@/mock/server';
import { mockTasksResponse } from '@/mock/handlers';

// Supply a test authentication cookie.
// We mock only the Next.js request-context API.
vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: vi.fn(() => ({
      value: 'test-token',
    })),
  })),
}));

// Keep toast calls observable.
const toastMocks = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: toastMocks,
}));

const API_URL = 'http://localhost:4000';

function renderTaskDialog() {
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
      <TaskDialog />
    </QueryClientProvider>,
  );

  return { queryClient, invalidateSpy };
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: '+ Add Task' }));

  expect(await screen.findByText('Create New Task')).toBeInTheDocument();
}

describe('TaskDialog integration tests with MSW', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // 1. Successful task creation
  it('creates a task through the real API helper', async () => {
    const user = userEvent.setup();

    let receivedBody: Record<string, unknown> | undefined;

    server.use(
      http.post(`${API_URL}/api/v1/tasks`, async ({ request }) => {
        receivedBody = (await request.json()) as Record<string, unknown>;

        return HttpResponse.json({
          success: true,
          task: {
            ...mockTasksResponse.data[0],
            id: 10,
            title: 'Complete MSW Testing',
            priority: 'high',
          },
        });
      }),
    );

    renderTaskDialog();

    await openDialog(user);

    await user.type(
      screen.getByLabelText('Task title'),
      'Complete MSW Testing',
    );

    await user.selectOptions(screen.getByLabelText('Priority'), 'high');
    fireEvent.change(screen.getByLabelText('Deadline (optional)'), {
      target: { value: '2030-01-02T09:30' },
    });

    await user.click(screen.getByRole('button', { name: 'Add Task' }));

    await waitFor(() => {
      expect(receivedBody).toEqual({
        title: 'Complete MSW Testing',
        priority: 'high',
        completed: false,
        dueDate: new Date('2030-01-02T09:30').toISOString(),
      });
    });

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(
        'Operation completed successfully.',
      );
    });
  });

  // 2. Invalid input validation
  it('displays client-side validation errors without sending an API request', async () => {
    const user = userEvent.setup();

    let requestReceived = false;

    server.use(
      http.post(`${API_URL}/api/v1/tasks`, () => {
        requestReceived = true;

        return HttpResponse.json({
          success: true,
          task: mockTasksResponse.data[0],
        });
      }),
    );

    renderTaskDialog();

    await openDialog(user);

    await user.click(screen.getByRole('button', { name: 'Add Task' }));

    expect(await screen.findByText('Title is required')).toBeInTheDocument();

    expect(requestReceived).toBe(false);
  });

  // 3. API failure
  it('displays an error and keeps the dialog open when creation fails', async () => {
    const user = userEvent.setup();

    server.use(
      http.post(`${API_URL}/api/v1/tasks`, () => {
        return HttpResponse.json(
          { message: 'Database unavailable' },
          { status: 500 },
        );
      }),
    );

    renderTaskDialog();

    await openDialog(user);

    await user.type(screen.getByLabelText('Task title'), 'Task that will fail');

    await user.click(screen.getByRole('button', { name: 'Add Task' }));

    expect(
      await screen.findByText('Something went wrong. Please try again.'),
    ).toBeInTheDocument();

    expect(screen.getByText('Create New Task')).toBeInTheDocument();

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        'Something went wrong. Please try again.',
      );
    });
  });

  // 4. Pending submission
  it('displays pending state while the API request is processing', async () => {
    const user = userEvent.setup();

    server.use(
      http.post(`${API_URL}/api/v1/tasks`, async () => {
        await delay(300);

        return HttpResponse.json({
          success: true,
          task: mockTasksResponse.data[0],
        });
      }),
    );

    renderTaskDialog();

    await openDialog(user);

    await user.type(screen.getByLabelText('Task title'), 'Pending task');

    await user.click(screen.getByRole('button', { name: 'Add Task' }));

    expect(
      await screen.findByRole('button', { name: 'Creating...' }),
    ).toBeDisabled();
  });

  // 5. Success side effects
  it('closes the dialog, resets the form and invalidates task queries after success', async () => {
    const user = userEvent.setup();

    server.use(
      http.post(`${API_URL}/api/v1/tasks`, () => {
        return HttpResponse.json({
          success: true,
          task: {
            ...mockTasksResponse.data[0],
            id: 11,
            title: 'Reset form test',
          },
        });
      }),
    );

    const { invalidateSpy } = renderTaskDialog();

    await openDialog(user);

    const titleInput = screen.getByLabelText('Task title');

    await user.type(titleInput, 'Reset form test');

    await user.click(screen.getByRole('button', { name: 'Add Task' }));

    await waitFor(() => {
      expect(screen.queryByText('Create New Task')).not.toBeInTheDocument();
    });

    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: ['tasks'],
      });
    });

    await openDialog(user);

    expect(screen.getByLabelText('Task title')).toHaveValue('');
    expect(screen.getByLabelText('Priority')).toHaveValue('medium');
  });
});
