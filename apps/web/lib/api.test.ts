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

const API_URL = window.location.origin;

const task = {
  id: 1,
  title: 'Test task',
  completed: false,
  priority: 'medium' as const,
  userId: 7,
  dueDate: null,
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

  it('preserves invalid-login messages instead of treating them as expired sessions', async () => {
    server.use(
      http.post(`${API_URL}/api/v1/auth/login`, () =>
        HttpResponse.json(
          { success: false, message: 'Invalid email or password' },
          { status: 401 },
        ),
      ),
    );

    await expect(
      login('test@example.com', 'wrong-password'),
    ).rejects.toMatchObject({
      message: 'Invalid email or password',
      status: 401,
    });
  });

  it('distinguishes missing authentication cookies from expired sessions', async () => {
    const unauthorized = vi.fn();
    window.addEventListener('auth:unauthorized', unauthorized, { once: true });

    server.use(
      http.get(`${API_URL}/api/v1/tasks`, () =>
        HttpResponse.json(
          { success: false, message: 'Invalid or expired token' },
          { status: 401 },
        ),
      ),
    );

    await expect(getTasks()).rejects.toMatchObject({
      message: 'Session expired. Please login again.',
      status: 401,
    });
    expect(unauthorized).toHaveBeenCalledOnce();
    const unauthorizedEvent = unauthorized.mock.calls[0]?.[0];
    if (!(unauthorizedEvent instanceof CustomEvent)) {
      throw new Error('Session handler did not receive an unauthorized event');
    }
    expect(unauthorizedEvent.detail).toEqual({ reason: 'expired' });

    server.use(
      http.get(`${API_URL}/api/v1/auth/me`, () =>
        HttpResponse.json(
          { success: false, message: 'Authentication cookie is missing' },
          { status: 401 },
        ),
      ),
    );
    await expect(getMe()).rejects.toMatchObject({
      message: 'You must be logged in.',
      status: 401,
    });
  });

  it('normalizes other API errors', async () => {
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
      message: 'The server is temporarily unavailable. Please try again.',
      status: 500,
    });
  });

  it('reports a useful message when the API cannot be reached', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(getTasks()).rejects.toMatchObject({
      message: 'Unable to connect to the server. Please try again.',
      status: 0,
    });

    vi.unstubAllGlobals();
  });
});
