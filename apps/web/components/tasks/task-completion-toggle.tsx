'use client';

import { updateTaskAction } from '@/actions/updateTaskAction';
import { initialUpdateTaskState } from '@/actions/updateTaskTypes';

import { useQueryClient } from '@tanstack/react-query';
import { TaskListResponseSchema } from '@task-api/shared';

import { useOptimistic, useTransition } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';

type TaskCompletedToggleProps = {
  taskId: number;
  title: string;
  completed: boolean;
  priority: 'low' | 'medium' | 'high';
  dueDate: string | null;
};

type TaskListResponse = z.infer<typeof TaskListResponseSchema>;

export const TaskCompletionToggle = ({
  taskId,
  title,
  completed,
  priority,
  dueDate,
}: TaskCompletedToggleProps) => {
  const queryClient = useQueryClient();

  const [optimisticCompleted, setOptimisticCompleted] =
    useOptimistic(completed);

  const [isPending, startTransition] = useTransition();

  const onChange = () => {
    const nextCompleted = !optimisticCompleted;

    startTransition(async () => {
      setOptimisticCompleted(nextCompleted);

      const formData = new FormData();

      formData.append('id', String(taskId));
      formData.append('title', title);
      formData.append('priority', priority);
      formData.append('completed', nextCompleted ? 'on' : 'off');
      formData.append('dueDate', dueDate ?? '');

      const result = await updateTaskAction(initialUpdateTaskState, formData);

      if (result.success && result.data) {
        queryClient.setQueriesData<TaskListResponse>(
          { queryKey: ['tasks'] },
          (oldData) => {
            if (!oldData) return oldData;

            return {
              ...oldData,
              data: oldData.data.map((task) =>
                task.id === result.data.id ? { ...task, ...result.data } : task,
              ),
            };
          },
        );

        toast.success('Task status updated successfully!');
      } else {
        toast.error(result.message || 'Failed to update task.');
      }
    });
  };

  return (
    <div>
      <input
        type="checkbox"
        disabled={isPending}
        onChange={onChange}
        checked={optimisticCompleted}
        name="completed"
        id={`completed-${taskId}`}
      />

      <label htmlFor={`completed-${taskId}`}>Complete task: {title}</label>

      <span>{optimisticCompleted ? ' Completed' : ' Pending'}</span>
    </div>
  );
};
