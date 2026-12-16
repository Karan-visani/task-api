import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import TasksPage from './page';
import { getTasks } from '@/lib/api';

// Mock API
vi.mock('@/lib/api', () => ({
  getTasks: vi.fn(),
}));

// Mock child components to isolate TasksPage
vi.mock('@/components/tasks/task-dialog', () => ({
  TaskDialog: () => <button>Add Task</button>,
}));

vi.mock('@/components/tasks/task-actions', () => ({
  TaskActions: () => <div data-testid="task-actions" />,
}));

vi.mock('@/components/tasks/task-completion-toggle', () => ({
  TaskCompletionToggle: () => <div data-testid="task-completion-toggle" />,
}));

// Reusable successful response
const mockTasksResponse = {
  data: [
    {
      id: 1,
      title: 'Complete RTL Testing',
      completed: false,
      priority: 'high' as const,
      userId: 1,
      user: { name: 'Test User' },
    },
    {
      id: 2,
      title: 'Complete MSW Integration',
      completed: false,
      priority: 'medium' as const,
      userId: 1,
      user: { name: 'Test User' },
    },
  ],
  nextCursor: null,
};

// Helper to render with a fresh React Query client
function renderTasksPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <TasksPage />
    </QueryClientProvider>,
  );

  return queryClient;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('TasksPage', () => {
  // 1. Loading state
  it('displays loading state while tasks are being fetched', () => {
    vi.mocked(getTasks).mockReturnValue(new Promise(() => {}));

    renderTasksPage();

    expect(screen.getByText('Loading tasks...')).toBeInTheDocument();
  });

  // 2. Error state
  it('displays an error message when fetching tasks fails', async () => {
    vi.mocked(getTasks).mockRejectedValue(
      new Error('Network connection failed'),
    );

    renderTasksPage();

    expect(
      await screen.findByText('Failed to load tasks.'),
    ).toBeInTheDocument();

    expect(screen.getByText('Network connection failed')).toBeInTheDocument();
  });

  // 3. Empty state
  it('displays an empty state when there are no tasks', async () => {
    vi.mocked(getTasks).mockResolvedValue({
      data: [],
      nextCursor: null,
    });

    renderTasksPage();

    expect(await screen.findByText('No tasks yet')).toBeInTheDocument();

    expect(
      screen.getByText('Create your first task to get started.'),
    ).toBeInTheDocument();
  });

  // 4. Successful task rendering
  it('displays tasks with their titles and priorities', async () => {
    vi.mocked(getTasks).mockResolvedValue(mockTasksResponse);

    renderTasksPage();

    expect(await screen.findByText('Complete RTL Testing')).toBeInTheDocument();

    expect(screen.getByText('Complete MSW Integration')).toBeInTheDocument();

    expect(screen.getByText('Priority: high')).toBeInTheDocument();
    expect(screen.getByText('Priority: medium')).toBeInTheDocument();

    expect(screen.getAllByTestId('task-actions')).toHaveLength(2);
    expect(screen.getAllByTestId('task-completion-toggle')).toHaveLength(2);
  });

  // 5. Pagination button
  it('displays Next button when another page is available', async () => {
    vi.mocked(getTasks).mockResolvedValue({
      ...mockTasksResponse,
      nextCursor: 2,
    });

    renderTasksPage();

    expect(
      await screen.findByRole('button', { name: 'Next' }),
    ).toBeInTheDocument();
  });

  // 6. Pagination interaction
  it('fetches the next page when Next is clicked', async () => {
    const user = userEvent.setup();

    vi.mocked(getTasks)
      .mockResolvedValueOnce({
        ...mockTasksResponse,
        nextCursor: 2,
      })
      .mockResolvedValueOnce({
        data: [
          {
            id: 3,
            title: 'Complete Playwright Testing',
            completed: false,
            priority: 'low',
            userId: 1,
            user: { name: 'Test User' },
          },
        ],
        nextCursor: null,
      });

    renderTasksPage();

    const nextButton = await screen.findByRole('button', {
      name: 'Next',
    });

    await user.click(nextButton);

    await waitFor(() => {
      expect(getTasks).toHaveBeenCalledTimes(2);
    });

    expect(getTasks).toHaveBeenLastCalledWith({
      cursor: 2,
      limit: 10,
    });

    expect(
      await screen.findByText('Complete Playwright Testing'),
    ).toBeInTheDocument();
  });
});
