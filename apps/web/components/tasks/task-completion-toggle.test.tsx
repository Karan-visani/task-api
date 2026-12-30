import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

const mocks = vi.hoisted(() => ({
  updateTaskAction: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/actions/updateTaskAction', () => ({
  updateTaskAction: mocks.updateTaskAction,
  initialUpdateTaskState: {
    success: false,
    message: '',
    data: null,
    errors: {},
  },
}));

vi.mock('sonner', () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}));

import { TaskCompletionToggle } from './task-completion-toggle';

const task = {
  id: 5,
  title: 'Finish the report',
  completed: false,
  priority: 'high' as const,
  userId: 1,
  dueDate: '2030-01-01T16:00:00.000Z',
};

function renderToggle() {
  const queryClient = new QueryClient();

  return render(
    <QueryClientProvider client={queryClient}>
      <TaskCompletionToggle
        taskId={task.id}
        title={task.title}
        completed={task.completed}
        priority={task.priority}
        dueDate={task.dueDate}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.updateTaskAction.mockResolvedValue({
    success: true,
    message: 'Updated',
    data: { ...task, completed: true },
    errors: {},
  });
});

describe('TaskCompletionToggle', () => {
  it('submits the existing task fields and deadline when changing status', async () => {
    const user = userEvent.setup();
    renderToggle();

    await user.click(screen.getByRole('checkbox'));

    await waitFor(() => {
      expect(mocks.updateTaskAction).toHaveBeenCalledOnce();
    });

    const formData = mocks.updateTaskAction.mock.calls[0]?.[1] as FormData;
    expect(formData.get('id')).toBe(String(task.id));
    expect(formData.get('title')).toBe(task.title);
    expect(formData.get('priority')).toBe(task.priority);
    expect(formData.get('completed')).toBe('on');
    expect(formData.get('dueDate')).toBe(task.dueDate);
  });

  it('has no accessibility violations', async () => {
    const { container } = renderToggle();

    const results = await axe(container);

    expect(results.violations).toHaveLength(0);
  });
});
