import { useMutation, useQueryClient } from '@tanstack/react-query';
import { reorderTasks } from '@/lib/api';
import { TaskListResponseSchema } from '@task-api/shared';
import type { ReorderTasksInput } from '@task-api/shared';
import { toast } from 'sonner';
import { z } from 'zod';

type TaskListResponse = z.infer<typeof TaskListResponseSchema>;

export function useReorderTasks(cursor?: number) {
  const queryClient = useQueryClient();

  const queryKey = ['tasks', { cursor }];

  return useMutation({
    mutationFn: (input: ReorderTasksInput) => reorderTasks(input),

    onMutate: async ({ taskIds }) => {
      // Stop any ongoing fetch that could overwrite our optimistic update.
      await queryClient.cancelQueries({ queryKey });

      // Save the current page so we can restore it if the API fails.
      const previousTasks =
        queryClient.getQueryData<TaskListResponse>(queryKey);

      // Immediately update the task order in the cache.
      queryClient.setQueryData<TaskListResponse>(queryKey, (oldData) => {
        if (!oldData) return oldData;

        const reorderedTaskIds = new Set(taskIds);
        const positions = oldData.data.flatMap((task, index) =>
          reorderedTaskIds.has(task.id) ? [index] : [],
        );
        const tasksById = new Map(oldData.data.map((task) => [task.id, task]));
        const tasksInNewOrder = taskIds.flatMap((id) => {
          const task = tasksById.get(id);
          return task ? [task] : [];
        });
        const data = [...oldData.data];

        positions.forEach((position, index) => {
          const task = tasksInNewOrder[index];
          if (task) data[position] = task;
        });

        return {
          ...oldData,
          data,
        };
      });

      return { previousTasks };
    },

    onError: (_error, _variables, context) => {
      // Roll back if the request fails.
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }

      toast.error('Failed to reorder tasks. Your previous order was restored.');
    },

    onSuccess: () => {
      toast.success('Tasks reordered successfully!');
    },

    onSettled: async () => {
      // Other pages may also be affected by the new ordering.
      await queryClient.invalidateQueries({
        queryKey: ['tasks'],
      });
    },
  });
}
