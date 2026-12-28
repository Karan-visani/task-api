import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { useReorderTasks } from './use-reorder-tasks';

const { reorderTasksMock } = vi.hoisted(() => ({
  reorderTasksMock: vi.fn(),
}));

vi.mock('@/lib/api', () => ({
  reorderTasks: reorderTasksMock,
}));

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe('useReorderTasks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reorders selected tasks without moving other owners' tasks", async () => {
    const queryClient = new QueryClient();
    const queryKey = ['tasks', { cursor: undefined }];

    queryClient.setQueryData(queryKey, {
      data: [
        {
          id: 1,
          title: 'Owner one task A',
          completed: false,
          priority: 'medium',
          userId: 1,
          dueDate: null,
          user: { name: 'Owner one' },
        },
        {
          id: 2,
          title: 'Owner two task',
          completed: false,
          priority: 'low',
          userId: 2,
          dueDate: null,
          user: { name: 'Owner two' },
        },
        {
          id: 3,
          title: 'Owner one task B',
          completed: false,
          priority: 'high',
          userId: 1,
          dueDate: null,
          user: { name: 'Owner one' },
        },
      ],
      nextCursor: null,
    });

    reorderTasksMock.mockResolvedValue({
      success: true,
      message: 'Tasks reordered successfully',
    });

    const { result } = renderHook(() => useReorderTasks(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ taskIds: [3, 1] });
    });

    expect(
      queryClient
        .getQueryData<{ data: { id: number }[] }>(queryKey)
        ?.data.map((task) => task.id),
    ).toEqual([3, 2, 1]);
  });
});
