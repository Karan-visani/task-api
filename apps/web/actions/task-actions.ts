'use server';

import { createTask } from '@/lib/api';
import { CreateTaskInputSchema } from '@task-api/shared';
import { safeAction } from './safeAction';
import type { Task } from '@task-api/shared';
import type { ActionResult } from './action-types';

export type CreateTaskActionState = ActionResult<Task>;
export const createTaskAction = async (
  _previousState: CreateTaskActionState,
  formData: FormData,
): Promise<ActionResult<Task>> => {
  const titleValue = formData.get('title');
  const priorityValue = formData.get('priority');
  const dueDateValue = formData.get('dueDate');

  const input = {
    title: typeof titleValue === 'string' ? titleValue : '',
    priority: typeof priorityValue === 'string' ? priorityValue : '',
    completed: formData.get('completed') === 'on',
    dueDate:
      typeof dueDateValue === 'string' && dueDateValue
        ? dueDateValue
        : undefined,
  };

  return safeAction({
    schema: CreateTaskInputSchema,
    input,
    handler: async ({ input, token }) => {
      const task = await createTask(input, {
        headers: {
          Cookie: `token=${token}`,
        },
      });
      return task;
    },
  });
};
