import { z } from 'zod';
import {
  CreateTaskInput,
  CreateTaskInputSchema,
  CreateTaskResponseSchema,
  DeleteTaskResponseSchema,
  LoginResponseSchema,
  MeResponseSchema,
  type ReorderTasksInput,
  ReorderTasksInputSchema,
  SignupResponseSchema,
  Task,
  TaskListResponseSchema,
  UpdateTaskInput,
  UpdateTaskInputSchema,
  UpdateTaskResponseSchema,
  type TaskQuery,
} from '@task-api/shared';
import { ApiError } from './api-error';
import {
  ReorderTasksResponse,
  ReorderTasksResponseSchema,
} from '@task-api/shared/src';

// type ApiError = {
//   success: false;
//   message: string;
//   errors?: {
//     field?: string;
//     message: string;
//   }[];
// };

async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
  schema?: z.ZodType<T>,
): Promise<T> {
  const apiUrl =
    process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL;
  const isBrowser = typeof window !== 'undefined';

  if (!isBrowser && !apiUrl) {
    throw new Error('NEXT_PUBLIC_API_URL is not configured');
  }

  const requestUrl = isBrowser
    ? `${window.location.origin}${endpoint}`
    : `${apiUrl}${endpoint}`;

  let response: Response;

  try {
    response = await fetch(requestUrl, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiError(
        'Unable to connect to the server. Please try again.',
        0,
      );
    }

    throw error;
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    if (response.ok) {
      throw new ApiError(
        'The server returned an invalid response.',
        response.status,
      );
    }
    data = null;
  }

  const errorMessage =
    typeof data === 'object' &&
    data !== null &&
    'message' in data &&
    typeof data.message === 'string'
      ? data.message
      : undefined;

  if (response.status === 401) {
    if (endpoint.endsWith('/auth/login')) {
      throw new ApiError(errorMessage || 'Invalid email or password', 401);
    }

    const isUnauthenticated =
      errorMessage === 'Authentication cookie is missing';
    const reason = isUnauthenticated ? 'unauthenticated' : 'expired';

    if (isBrowser) {
      window.dispatchEvent(
        new CustomEvent('auth:unauthorized', {
          detail: { reason },
        }),
      );
    }

    throw new ApiError(
      isUnauthenticated
        ? 'You must be logged in.'
        : 'Session expired. Please login again.',
      401,
    );
  }

  if (!response.ok) {
    throw new ApiError(
      errorMessage ||
        (response.status >= 500
          ? 'The server is temporarily unavailable. Please try again.'
          : 'Something went wrong.'),
      response.status,
    );
  }

  if (schema) {
    return schema.parse(data);
  }

  return data as T;
}

const GetTaskResponseSchema = z.object({
  success: z.literal(true),
  task: z.object({
    id: z.number(),
    title: z.string(),
    completed: z.boolean(),
    priority: z.enum(['low', 'medium', 'high']),
    userId: z.number(),
    dueDate: z.string().nullable(),
  }),
});

export async function login(
  email: string,
  password: string,
): Promise<z.infer<typeof LoginResponseSchema>> {
  return apiFetch(
    '/api/v1/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({
        email,
        password,
      }),
    },
    LoginResponseSchema,
  );
}

export async function getTasks(
  query: Partial<TaskQuery> = {},
): Promise<z.infer<typeof TaskListResponseSchema>> {
  const params = new URLSearchParams();

  if (query?.status) {
    params.set('status', query.status);
  }

  if (query?.cursor !== undefined) {
    params.set('cursor', String(query.cursor));
  }

  params.set('limit', String(query?.limit ?? 10));

  if (query?.order) {
    params.set('order', query.order);
  }
  const queryString = params.toString();

  return apiFetch(
    `/api/v1/tasks${queryString ? `?${queryString}` : ''}`,
    {},
    TaskListResponseSchema,
  );
}

export async function getTask(id: number): Promise<Task> {
  const response = await apiFetch(
    `/api/v1/tasks/${id}`,
    {},
    GetTaskResponseSchema,
  );

  return response.task;
}

export async function createTask(
  input: CreateTaskInput,
  options: RequestInit = {},
): Promise<Task> {
  const validatedInput = CreateTaskInputSchema.parse(input);

  const response = await apiFetch(
    '/api/v1/tasks',
    {
      ...options,
      method: 'POST',
      body: JSON.stringify(validatedInput),
    },
    CreateTaskResponseSchema,
  );

  return response.task;
}

export async function updateTask(
  {
    id,
    input,
  }: {
    id: number;
    input: UpdateTaskInput;
  },
  options: RequestInit = {},
): Promise<Task> {
  const validatedInput = UpdateTaskInputSchema.parse(input);

  const response = await apiFetch(
    `/api/v1/tasks/${id}`,
    {
      ...options,
      method: 'PUT',
      body: JSON.stringify(validatedInput),
    },
    UpdateTaskResponseSchema,
  );

  return response.task;
}

export async function deleteTask(
  id: number,
  options: RequestInit = {},
): Promise<z.infer<typeof DeleteTaskResponseSchema>['tasks']> {
  const response = await apiFetch(
    `/api/v1/tasks/${id}`,
    {
      ...options,
      method: 'DELETE',
    },
    DeleteTaskResponseSchema,
  );

  return response.tasks;
}

export async function signup(name: string, email: string, password: string) {
  const response = await apiFetch(
    '/api/v1/auth/signup',
    {
      method: 'POST',
      body: JSON.stringify({
        name,
        email,
        password,
      }),
    },
    SignupResponseSchema,
  );

  return response.user;
}

export async function logout() {
  return apiFetch('/api/v1/auth/logout', {
    method: 'POST',
  });
}

export async function getMe() {
  const response = await apiFetch('/api/v1/auth/me', {}, MeResponseSchema);

  return response.user;
}

export async function reorderTasks(
  input: ReorderTasksInput,
): Promise<ReorderTasksResponse> {
  const validatedInput = ReorderTasksInputSchema.parse(input);

  return apiFetch(
    '/api/v1/tasks/reorder',
    {
      method: 'PATCH',
      body: JSON.stringify(validatedInput),
    },
    ReorderTasksResponseSchema,
  );
}
