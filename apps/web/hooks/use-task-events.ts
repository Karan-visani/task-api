'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

export function useTaskEvents() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const eventSource = new EventSource('/api/v1/tasks/events', {
      withCredentials: true,
    });

    const handleTaskEvent = () => {
      void queryClient.invalidateQueries({
        queryKey: ['tasks'],
      });
    };

    eventSource.addEventListener('task-created', handleTaskEvent);
    eventSource.addEventListener('task-updated', handleTaskEvent);
    eventSource.addEventListener('task-deleted', handleTaskEvent);
    eventSource.addEventListener('tasks-reordered', handleTaskEvent);

    eventSource.onerror = (error) => {
      console.error('SSE connection error:', error);
    };

    return () => {
      eventSource.close();
    };
  }, [queryClient]);
}
