import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse, delay } from 'msw';
import { useState } from 'react';
import { vi } from 'vitest';

import { toast } from 'sonner';
import { EditTaskDialog } from './edit-task-dialog';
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

const originalTask = {
  id: 10,
  title: 'Learn React Testing',
  completed: false,
  priority: 'medium' as const,
  userId: 1,
  dueDate: null,
};

const updatedTask = {
  id: 10,
  title: 'Master React Testing',
  completed: true,
  priority: 'high' as const,
  userId: 1,
  dueDate: null,
};

// Harness allows us to test the dialog's open/close behaviour.
function TestHarness() {
  const [open, setOpen] = useState(true);

  return (
    <>
      <EditTaskDialog
        open={open}
        onOpenChange={setOpen}
        taskId={originalTask.id}
        initialTitle={originalTask.title}
        initialCompleted={originalTask.completed}
        initialPriority={originalTask.priority}
        initialDueDate={originalTask.dueDate}
      />
      {!open && <p>Dialog closed</p>}
    </>
  );
}

function renderEditDialog() {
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
      <TestHarness />
    </QueryClientProvider>,
  );

  return { queryClient, invalidateSpy };
}

describe('EditTaskDialog integration tests with MSW', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // 1. Prefilled form and successful update
  it('displays existing task values and sends the updated values to the API', async () => {
    const user = userEvent.setup();

    let receivedBody: Record<string, unknown> | undefined;
    let receivedUrl = '';

    server.use(
      http.put(`${API_URL}/api/v1/tasks/:id`, async ({ request }) => {
        receivedUrl = new URL(request.url).pathname;
        receivedBody = (await request.json()) as Record<string, unknown>;

        return HttpResponse.json({
          success: true,
          message: 'Task updated successfully',
          task: updatedTask,
        });
      }),
    );

    renderEditDialog();

    expect(screen.getByLabelText('Task title')).toHaveValue(
      'Learn React Testing',
    );

    expect(screen.getByLabelText('Priority')).toHaveValue('medium');
    expect(screen.getByLabelText('Completed')).not.toBeChecked();

    await user.clear(screen.getByLabelText('Task title'));
    await user.type(
      screen.getByLabelText('Task title'),
      'Master React Testing',
    );

    await user.selectOptions(screen.getByLabelText('Priority'), 'high');
    fireEvent.change(screen.getByLabelText('Deadline (optional)'), {
      target: { value: '2030-01-02T09:30' },
    });

    await user.click(screen.getByLabelText('Completed'));

    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => {
      expect(receivedUrl).toBe('/api/v1/tasks/10');
    });

    expect(receivedBody).toEqual({
      title: 'Master React Testing',
      priority: 'high',
      completed: true,
      dueDate: new Date('2030-01-02T09:30').toISOString(),
    });

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(
        'Operation completed successfully.',
      );
    });
  });

  // 2. Validation failure
  it('displays validation errors without sending an API request', async () => {
    const user = userEvent.setup();

    let requestReceived = false;

    server.use(
      http.put(`${API_URL}/api/v1/tasks/:id`, () => {
        requestReceived = true;

        return HttpResponse.json({
          success: true,
          message: 'Updated',
          task: updatedTask,
        });
      }),
    );

    renderEditDialog();

    await user.clear(screen.getByLabelText('Task title'));

    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(await screen.findByText('Title is required')).toBeInTheDocument();

    expect(requestReceived).toBe(false);
  });

  // 3. API failure
  it('displays an error and keeps the edit dialog open when the API fails', async () => {
    const user = userEvent.setup();

    server.use(
      http.put(`${API_URL}/api/v1/tasks/:id`, () => {
        return HttpResponse.json(
          { message: 'Database unavailable' },
          { status: 500 },
        );
      }),
    );

    renderEditDialog();

    await user.clear(screen.getByLabelText('Task title'));
    await user.type(screen.getByLabelText('Task title'), 'Updated task title');

    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(
      await screen.findByText('Something went wrong. Please try again.'),
    ).toBeInTheDocument();

    expect(screen.getByText('Edit Task')).toBeInTheDocument();

    expect(toast.error).toHaveBeenCalledWith(
      'Something went wrong. Please try again.',
    );
  });

  // 4. Pending state
  it('shows Saving while the update request is processing', async () => {
    const user = userEvent.setup();

    server.use(
      http.put(`${API_URL}/api/v1/tasks/:id`, async () => {
        await delay(300);

        return HttpResponse.json({
          success: true,
          message: 'Task updated successfully',
          task: updatedTask,
        });
      }),
    );

    renderEditDialog();

    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(
      await screen.findByRole('button', { name: 'Saving...' }),
    ).toBeDisabled();
  });

  // 5. Success side effects
  it('closes the dialog and invalidates task queries after a successful update', async () => {
    const user = userEvent.setup();

    server.use(
      http.put(`${API_URL}/api/v1/tasks/:id`, () => {
        return HttpResponse.json({
          success: true,
          message: 'Task updated successfully',
          task: updatedTask,
        });
      }),
    );

    const { invalidateSpy } = renderEditDialog();

    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(await screen.findByText('Dialog closed')).toBeInTheDocument();

    expect(screen.queryByText('Edit Task')).not.toBeInTheDocument();

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['tasks'],
    });

    expect(toast.success).toHaveBeenCalledWith(
      'Operation completed successfully.',
    );
  });
});
