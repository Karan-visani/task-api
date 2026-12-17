import { http, HttpResponse } from 'msw';

import { server } from '@/mock/server';
import {
  createTask,
  deleteTask,
  getMe,
  getTasks,
  login,
  logout,
  reorderTasks,
  signup,
  updateTask,
} from './api';

const API_URL = 'http://localhost:4000';

const task = {
  id: 1,
  title: 'Test task',
  completed: false,
  priority: 'medium' as const,
  userId: 7,
};

describe('task API client', () => {
  it('builds task list query parameters only for supplied filters', async () => {
    let requestUrl = '';
    server.use(
      http.get(`${API_URL}/api/v1/tasks`, ({ request }) => {
        requestUrl = request.url;
        return HttpResponse.json({ data: [], nextCursor: null });
      }),
    );

    await getTasks({
      status: 'pending',
      cursor: 9,
      limit: 5,
      order: 'desc',
    });

    expect(new URL(requestUrl).searchParams.toString()).toBe(
      'status=pending&cursor=9&limit=5&order=desc',
    );

    await getTasks();
    expect(new URL(requestUrl).searchParams.toString()).toBe('limit=10');
  });

  it('sends task mutations and parses their response schemas', async () => {
    const requests: { method: string; body: unknown }[] = [];
    server.use(
      http.post(`${API_URL}/api/v1/tasks`, async ({ request }) => {
        requests.push({
          method: request.method,
          body: await request.json(),
        });
        return HttpResponse.json({ success: true, task });
      }),
      http.put(`${API_URL}/api/v1/tasks/1`, async ({ request }) => {
        requests.push({
          method: request.method,
          body: await request.json(),
        });
        return HttpResponse.json({
          success: true,
          message: 'Task updated',
          task,
        });
      }),
      http.delete(`${API_URL}/api/v1/tasks/1`, () => {
        requests.push({ method: 'DELETE', body: null });
        return HttpResponse.json({
          success: true,
          message: 'Task deleted',
          tasks: task,
        });
      }),
      http.patch(`${API_URL}/api/v1/tasks/reorder`, async ({ request }) => {
        requests.push({
          method: request.method,
          body: await request.json(),
        });
        return HttpResponse.json({
          success: true,
          message: 'Tasks reordered',
        });
      }),
    );

    expect(
      await createTask(
        { title: 'Test task', completed: false, priority: 'medium' },
        { headers: { 'X-Test': 'custom-header' } },
      ),
    ).toEqual(task);
    expect(
      await updateTask({
        id: 1,
        input: { title: 'Test task', completed: false, priority: 'medium' },
      }),
    ).toEqual(task);
    expect(await deleteTask(1)).toEqual(task);
    expect(await reorderTasks({ taskIds: [1, 2] })).toEqual({
      success: true,
      message: 'Tasks reordered',
    });

    expect(requests).toEqual([
      {
        method: 'POST',
        body: { title: 'Test task', completed: false, priority: 'medium' },
      },
      {
        method: 'PUT',
        body: { title: 'Test task', completed: false, priority: 'medium' },
      },
      { method: 'DELETE', body: null },
      { method: 'PATCH', body: { taskIds: [1, 2] } },
    ]);
  });

  it('supports authentication endpoints with and without response schemas', async () => {
    server.use(
      http.post(`${API_URL}/api/v1/auth/login`, () =>
        HttpResponse.json({ success: true, message: 'Logged in' }),
      ),
      http.post(`${API_URL}/api/v1/auth/signup`, () =>
        HttpResponse.json({
          success: true,
          message: 'Signed up',
          user: {
            id: 7,
            name: 'Test User',
            email: 'test@example.com',
            role: 'user',
          },
        }),
      ),
      http.post(`${API_URL}/api/v1/auth/logout`, () =>
        HttpResponse.json({ success: true, message: 'Logged out' }),
      ),
      http.get(`${API_URL}/api/v1/auth/me`, () =>
        HttpResponse.json({
          success: true,
          user: {
            id: 7,
            name: 'Test User',
            email: 'test@example.com',
            role: 'user',
          },
        }),
      ),
    );

    expect(await login('test@example.com', 'password')).toEqual({
      success: true,
      message: 'Logged in',
    });
    expect(await signup('Test User', 'test@example.com', 'password')).toEqual({
      id: 7,
      name: 'Test User',
      email: 'test@example.com',
      role: 'user',
    });
    expect(await logout()).toEqual({ success: true, message: 'Logged out' });
    expect(await getMe()).toEqual({
      id: 7,
      name: 'Test User',
      email: 'test@example.com',
      role: 'user',
    });
  });

  it('normalizes unauthorized and other API errors', async () => {
    server.use(
      http.get(`${API_URL}/api/v1/tasks`, () =>
        HttpResponse.json({ message: 'Unauthorized' }, { status: 401 }),
      ),
    );
    await expect(getTasks()).rejects.toMatchObject({
      message: 'Session expired. Please login again.',
      status: 401,
    });

    server.use(
      http.get(`${API_URL}/api/v1/tasks`, () =>
        HttpResponse.json({ message: 'Access denied' }, { status: 403 }),
      ),
    );
    await expect(getTasks()).rejects.toMatchObject({
      message: 'Access denied',
      status: 403,
    });

    server.use(
      http.get(`${API_URL}/api/v1/tasks`, () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );
    await expect(getTasks()).rejects.toMatchObject({
      message: 'Something went wrong.',
      status: 500,
    });
  });

  it('reports a missing API URL only when a request is attempted', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');

    try {
      await expect(getTasks()).rejects.toThrow(
        'NEXT_PUBLIC_API_URL is not configured',
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
