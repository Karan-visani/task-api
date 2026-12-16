'use server';

import { deleteTask } from '@/lib/api';
import { z } from 'zod';
import { safeAction } from './safeAction';
import type { ActionResult } from './action-types';

const DeleteTaskSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type DeleteTaskActionState = ActionResult<{
  id: number;
}>;

export async function deleteTaskAction(
  _previousState: DeleteTaskActionState,
  formData: FormData,
): Promise<DeleteTaskActionState> {
  const input = {
    id: formData.get('id'),
  };

  return safeAction({
    schema: DeleteTaskSchema,
    input,
    handler: async ({ input, token }) => {
      await deleteTask(input.id, {
        headers: {
          Cookie: `token=${token}`,
        },
      });

      return { id: input.id };
    },
  });
}
