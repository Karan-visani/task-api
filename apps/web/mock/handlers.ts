import { http, HttpResponse } from 'msw';
import { TaskListResponseSchema } from '@task-api/shared';

export const mockTasksResponse = TaskListResponseSchema.parse({
  data: [
    {
      id: 1,
      title: 'Complete MSW Integration',
      completed: false,
      priority: 'high',
      userId: 1,
      dueDate: null,
      user: { name: 'Test User' },
    },
    {
      id: 2,
      title: 'Learn Supertest',
      completed: false,
      priority: 'medium',
      userId: 1,
      dueDate: null,
      user: { name: 'Test User' },
    },
  ],
  nextCursor: null,
});

export const handlers = [
  http.get('http://localhost:4000/api/v1/tasks', () => {
    return HttpResponse.json(mockTasksResponse);
  }),
];
