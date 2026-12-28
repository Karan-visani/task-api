'use server';

import { updateTask } from '@/lib/api';
import { UpdateTaskInputSchema } from '@task-api/shared';
import { z } from 'zod';
import { safeAction } from './safeAction';
import type { ActionResult } from './action-types';
import type { Task } from '@task-api/shared';

const UpdateTaskActionSchema = z.object({
  id: z.coerce.number().int().positive(),
  title: UpdateTaskInputSchema.shape.title,
  priority: UpdateTaskInputSchema.shape.priority,
  completed: UpdateTaskInputSchema.shape.completed,
  dueDate: UpdateTaskInputSchema.shape.dueDate,
});

export type UpdateTaskActionState = ActionResult<Task>;

export async function updateTaskAction(
  _previousState: UpdateTaskActionState,
  formData: FormData,
): Promise<UpdateTaskActionState> {
  const dueDateValue = formData.get('dueDate');
  const input = {
    id: formData.get('id'),
    title: formData.get('title'),
    priority: formData.get('priority'),
    completed: formData.get('completed') === 'on',
    ...(formData.has('dueDate')
      ? { dueDate: dueDateValue === '' ? null : dueDateValue }
      : {}),
  };

  return safeAction({
    schema: UpdateTaskActionSchema,
    input,

    handler: async ({ input, token }) => {
      const { id, ...taskInput } = input;

      return updateTask(
        {
          id,
          input: taskInput,
        },
        {
          headers: {
            Cookie: `token=${token}`,
          },
        },
      );
    },
  });
}
