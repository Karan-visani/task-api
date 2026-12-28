import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  updateTask: vi.fn(),
  cookies: vi.fn(async () => ({
    get: vi.fn(() => ({ value: 'test-token' })),
  })),
}));

vi.mock('@/lib/api', () => ({
  updateTask: mocks.updateTask,
}));

vi.mock('next/headers', () => ({
  cookies: mocks.cookies,
}));

import type { Task } from '@task-api/shared';
import { updateTask } from '@/lib/api';
import {
  updateTaskAction,
  type UpdateTaskActionState,
} from './updateTaskAction';

const task: Task = {
  id: 5,
  title: 'Keep the existing deadline',
  completed: false,
  priority: 'medium',
  userId: 1,
  dueDate: '2030-01-01T16:00:00.000Z',
};

const previousState: UpdateTaskActionState = {
  success: false,
  message: '',
  data: null,
  errors: {},
};

function createFormData() {
  const formData = new FormData();
  formData.set('id', '5');
  formData.set('title', task.title);
  formData.set('priority', task.priority);
  formData.set('completed', 'off');
  return formData;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(updateTask).mockResolvedValue(task);
});

describe('updateTaskAction deadline handling', () => {
  it('omits a missing deadline so the backend preserves the current value', async () => {
    await updateTaskAction(previousState, createFormData());

    const updateInput = vi.mocked(updateTask).mock.calls[0]?.[0].input;
    expect(updateInput?.dueDate).toBeUndefined();
  });

  it('converts an explicitly empty deadline to null', async () => {
    const formData = createFormData();
    formData.set('dueDate', '');

    await updateTaskAction(previousState, formData);

    const updateInput = vi.mocked(updateTask).mock.calls[0]?.[0].input;
    expect(updateInput?.dueDate).toBeNull();
  });

  it('parses a valid deadline string into a Date', async () => {
    const formData = createFormData();
    const dueDate = '2030-02-03T10:15:00.000Z';
    formData.set('dueDate', dueDate);

    await updateTaskAction(previousState, formData);

    const updateInput = vi.mocked(updateTask).mock.calls[0]?.[0].input;
    expect(updateInput?.dueDate).toEqual(new Date(dueDate));
  });
});
