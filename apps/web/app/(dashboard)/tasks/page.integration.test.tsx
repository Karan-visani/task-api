import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse, delay } from 'msw';

import TasksPage from './page';
import { server } from '@/mock/server';
import { mockTasksResponse } from '@/mock/handlers';

// Keep unrelated child components isolated.
vi.mock('@/components/tasks/task-dialog', () => ({
  TaskDialog: () => <button>Add Task</button>,
}));

vi.mock('@/components/tasks/task-actions', () => ({
  TaskActions: () => <div data-testid="task-actions" />,
}));

vi.mock('@/components/tasks/task-completion-toggle', () => ({
  TaskCompletionToggle: () => <div data-testid="task-completion-toggle" />,
}));

const API_URL = 'http://localhost:4000';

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

describe('TasksPage integration tests with MSW', () => {
  // 1. Loading state
  it('displays loading state while the API request is pending', async () => {
    server.use(
      http.get(`${API_URL}/api/v1/tasks`, async () => {
        await delay(100);
        return HttpResponse.json(mockTasksResponse);
      }),
    );

    renderTasksPage();

    expect(screen.getByText('Loading tasks...')).toBeInTheDocument();

    expect(
      await screen.findByText('Complete MSW Integration'),
    ).toBeInTheDocument();
  });

  // 2. Successful API response
  it('displays tasks returned by the API', async () => {
    server.use(
      http.get(`${API_URL}/api/v1/tasks`, () => {
        return HttpResponse.json(mockTasksResponse);
      }),
    );

    renderTasksPage();

    expect(
      await screen.findByText('Complete MSW Integration'),
    ).toBeInTheDocument();

    expect(screen.getByText('Learn Supertest')).toBeInTheDocument();

    expect(screen.getByText('Priority: high')).toBeInTheDocument();
    expect(screen.getByText('Priority: medium')).toBeInTheDocument();

    expect(screen.getAllByTestId('task-actions')).toHaveLength(2);

    expect(screen.getAllByTestId('task-completion-toggle')).toHaveLength(2);
  });

  // 3. Empty state
  it('displays the empty state when the API returns no tasks', async () => {
    server.use(
      http.get(`${API_URL}/api/v1/tasks`, () => {
        return HttpResponse.json({
          data: [],
          nextCursor: null,
        });
      }),
    );

    renderTasksPage();

    expect(await screen.findByText('No tasks yet')).toBeInTheDocument();

    expect(
      screen.getByText('Create your first task to get started.'),
    ).toBeInTheDocument();
  });

  // 4. API error
  it('displays an error when the API returns a server error', async () => {
    server.use(
      http.get(`${API_URL}/api/v1/tasks`, () => {
        return HttpResponse.json(
          { message: 'Network connection failed' },
          { status: 500 },
        );
      }),
    );

    renderTasksPage();

    expect(
      await screen.findByText('Failed to load tasks.'),
    ).toBeInTheDocument();

    expect(screen.getByText('Network connection failed')).toBeInTheDocument();
  });

  // 5. Pagination button
  it('shows Next when the API provides a next cursor', async () => {
    server.use(
      http.get(`${API_URL}/api/v1/tasks`, () => {
        return HttpResponse.json({
          ...mockTasksResponse,
          nextCursor: 2,
        });
      }),
    );

    renderTasksPage();

    expect(
      await screen.findByRole('button', { name: 'Next' }),
    ).toBeInTheDocument();
  });

  // 6. Pagination interaction
  it('fetches the next page when Next is clicked', async () => {
    const user = userEvent.setup();

    server.use(
      http.get(`${API_URL}/api/v1/tasks`, ({ request }) => {
        const url = new URL(request.url);
        const cursor = url.searchParams.get('cursor');

        if (cursor === '2') {
          return HttpResponse.json({
            data: [
              {
                id: 3,
                title: 'Complete Playwright Testing',
                completed: false,
                priority: 'low',
                userId: 1,
                dueDate: null,
                user: { name: 'Test User' },
              },
            ],
            nextCursor: null,
          });
        }

        return HttpResponse.json({
          ...mockTasksResponse,
          nextCursor: 2,
        });
      }),
    );

    renderTasksPage();

    const nextButton = await screen.findByRole('button', {
      name: 'Next',
    });

    await user.click(nextButton);

    expect(
      await screen.findByText('Complete Playwright Testing'),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: 'Next' }),
      ).not.toBeInTheDocument();
    });
  });
});
