import { useQuery } from '@tanstack/react-query';
import { getTasks } from '@/lib/api';

export function useTasks(cursor?: number) {
  return useQuery({
    queryKey: ['tasks', { cursor }],
    queryFn: () =>
      getTasks({
        cursor,
        limit: 10,
      }),
    staleTime: 30_000,
    retry: false,
  });
}
