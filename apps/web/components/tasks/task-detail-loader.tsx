'use client';

import { useQuery } from '@tanstack/react-query';

import { getTask } from '@/lib/api';
import { TaskDetail } from '@/components/tasks/task-detail';

type TaskDetailLoaderProps = {
  taskId: number;
};

export function TaskDetailLoader({ taskId }: TaskDetailLoaderProps) {
  const {
    data: task,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['task', taskId],
    queryFn: () => getTask(taskId),
    enabled: Number.isInteger(taskId) && taskId > 0,
    retry: false,
  });

  if (isLoading) {
    return <p className="p-4 text-sm text-muted-foreground">Loading task...</p>;
  }

  if (isError) {
    return (
      <p className="p-4 text-sm text-destructive">
        Failed to load task: {error.message}
      </p>
    );
  }

  if (!task) {
    return <p className="p-4 text-sm text-muted-foreground">Task not found.</p>;
  }

  return <TaskDetail task={task} />;
}
