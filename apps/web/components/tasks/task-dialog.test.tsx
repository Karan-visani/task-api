import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TaskDialog } from './task-dialog';
import { createTaskAction } from '@/actions/task-actions';

// Create mocks that can be accessed by our tests.
const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

// Mock the Server Action.
vi.mock('@/actions/task-actions', () => ({
  createTaskAction: vi.fn(),
}));

// Mock toast notifications.
vi.mock('sonner', () => ({
  toast: {
    success: toastSuccess,
    error: toastError,
  },
}));

// Reusable test responses.
const successResponse = {
  success: true as const,
  message: 'Task created successfully.',
  data: {
    id: 1,
    title: 'Complete Week 12 Testing',
    completed: false,
    priority: 'high' as const,
    userId: 1,
    dueDate: null,
  },
  errors: {},
};

const failureResponse = {
  success: false as const,
  message: 'Invalid input.',
  data: null,
  errors: {
    title: ['Title is required'],
  },
};

// Helper to render TaskDialog with React Query.
function renderTaskDialog() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

  render(
    <QueryClientProvider client={queryClient}>
      <TaskDialog />
    </QueryClientProvider>,
  );

  return { queryClient, invalidateSpy };
}

// Helper to open the dialog.
async function openTaskDialog() {
  const user = userEvent.setup();

  await user.click(screen.getByRole('button', { name: /add task/i }));

  return user;
}

beforeEach(() => {
  vi.clearAllMocks();

  // Default response prevents undefined state after form submission.
  vi.mocked(createTaskAction).mockResolvedValue(failureResponse);
});

describe('TaskDialog', () => {
  // 1. Initial rendering
  it('renders the Add Task button', () => {
    renderTaskDialog();

    expect(
      screen.getByRole('button', { name: /add task/i }),
    ).toBeInTheDocument();
  });

  // 2. Opening the dialog
  it('opens the dialog and displays the task form', async () => {
    renderTaskDialog();

    await openTaskDialog();

    expect(
      await screen.findByRole('heading', { name: 'Create New Task' }),
    ).toBeInTheDocument();

    expect(screen.getByLabelText('Task title')).toBeInTheDocument();
    expect(screen.getByLabelText('Priority')).toBeInTheDocument();
  });

  // 3. Default priority
  it('selects medium priority by default', async () => {
    renderTaskDialog();

    await openTaskDialog();

    expect(screen.getByLabelText('Priority')).toHaveValue('medium');
  });

  // 4. Entering task details
  it('allows users to enter a title and select priority', async () => {
    renderTaskDialog();

    const user = await openTaskDialog();

    const titleInput = screen.getByLabelText('Task title');
    const priorityInput = screen.getByLabelText('Priority');

    await user.type(titleInput, 'Complete Week 12 Testing');
    await user.selectOptions(priorityInput, 'high');

    expect(titleInput).toHaveValue('Complete Week 12 Testing');
    expect(priorityInput).toHaveValue('high');
  });

  // 5. Client-side validation
  it('displays validation errors without calling the Server Action', async () => {
    vi.mocked(createTaskAction).mockResolvedValue(failureResponse);

    renderTaskDialog();

    const user = await openTaskDialog();

    await user.click(screen.getByRole('button', { name: 'Add Task' }));

    expect(await screen.findByText('Title is required')).toBeInTheDocument();

    expect(createTaskAction).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
  });

  // 6. Pending state
  it('disables the submit button and shows Creating while pending', async () => {
    let resolveAction!: (value: typeof failureResponse) => void;

    vi.mocked(createTaskAction).mockReturnValue(
      new Promise((resolve) => {
        resolveAction = resolve;
      }),
    );

    renderTaskDialog();

    const user = await openTaskDialog();

    await user.type(
      screen.getByLabelText('Task title'),
      'Complete Week 12 Testing',
    );

    await user.click(screen.getByRole('button', { name: 'Add Task' }));

    expect(screen.getByRole('button', { name: 'Creating...' })).toBeDisabled();

    // Resolve the action so the test finishes cleanly.
    resolveAction(failureResponse);
  });

  // 7. Successful submission
  it('shows success feedback, closes the dialog and resets the form', async () => {
    vi.mocked(createTaskAction).mockResolvedValue(successResponse);

    const { invalidateSpy } = renderTaskDialog();

    const user = await openTaskDialog();

    await user.type(
      screen.getByLabelText('Task title'),
      'Complete Week 12 Testing',
    );

    await user.selectOptions(screen.getByLabelText('Priority'), 'high');
    fireEvent.change(screen.getByLabelText('Deadline (optional)'), {
      target: { value: '2030-01-02T09:30' },
    });

    await user.click(screen.getByRole('button', { name: 'Add Task' }));

    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith('Task created successfully.');
    });

    expect(
      screen.queryByRole('heading', { name: 'Create New Task' }),
    ).not.toBeInTheDocument();

    // Reopen to verify that the form was reset.
    await user.click(screen.getByRole('button', { name: /add task/i }));

    expect(screen.getByLabelText('Task title')).toHaveValue('');
    expect(screen.getByLabelText('Priority')).toHaveValue('medium');
    expect(screen.getByLabelText('Deadline (optional)')).toHaveValue('');

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['tasks'],
    });
  });

  // 8. Failed submission
  it('displays an error message when task creation fails', async () => {
    vi.mocked(createTaskAction).mockResolvedValue(failureResponse);

    renderTaskDialog();

    const user = await openTaskDialog();

    await user.type(
      screen.getByLabelText('Task title'),
      'Complete Week 12 Testing',
    );

    await user.click(screen.getByRole('button', { name: 'Add Task' }));

    expect(await screen.findByText('Invalid input.')).toBeInTheDocument();

    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith('Invalid input.');
    });

    // Dialog should remain open after failure.
    expect(
      screen.getByRole('heading', { name: 'Create New Task' }),
    ).toBeInTheDocument();
  });

  // 9. Verify action submission
  it('submits the entered task details through the Server Action', async () => {
    vi.mocked(createTaskAction).mockResolvedValue(successResponse);

    renderTaskDialog();

    const user = await openTaskDialog();

    await user.type(
      screen.getByLabelText('Task title'),
      'Complete Week 12 Testing',
    );

    await user.selectOptions(screen.getByLabelText('Priority'), 'high');
    fireEvent.change(screen.getByLabelText('Deadline (optional)'), {
      target: { value: '2030-01-02T09:30' },
    });

    await user.click(screen.getByRole('button', { name: 'Add Task' }));

    await waitFor(() => {
      expect(createTaskAction).toHaveBeenCalled();
    });

    const submittedFormData = vi.mocked(createTaskAction).mock.calls[0]?.[1];

    expect(submittedFormData).toBeInstanceOf(FormData);

    expect(submittedFormData?.get('title')).toBe('Complete Week 12 Testing');

    expect(submittedFormData?.get('priority')).toBe('high');
    expect(submittedFormData?.get('dueDate')).toBe(
      new Date('2030-01-02T09:30').toISOString(),
    );
  });
});
