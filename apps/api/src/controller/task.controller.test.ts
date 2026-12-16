import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Request, Response } from 'express';

vi.mock('../services/task.service', () => ({
  getTasks: vi.fn(),
  getTask: vi.fn(),
  createTask: vi.fn(),
  putTask: vi.fn(),
  deleteTask: vi.fn(),
}));

import * as taskService from '../services/task.service';
import { getTasks } from './task.controller';

describe('Task Controller Unit Tests', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;

  beforeEach(() => {
    vi.clearAllMocks();

    req = {
      user: {
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
        role: 'user',
      },
      query: {
        limit: '10',
      },
    };

    res = {
      json: vi.fn().mockReturnThis(),
    };
  });

  it('should get tasks and return the result', async () => {
    const mockResult = {
      data: [
        {
          id: 1,
          title: 'Complete testing',
          completed: false,
          priority: 'high',
          userId: 1,
          user: { name: 'Test User' },
        },
      ],
      nextCursor: null,
    };

    vi.mocked(taskService.getTasks).mockResolvedValue(mockResult as never);

    await getTasks(req as Request, res as Response);

    expect(taskService.getTasks).toHaveBeenCalledWith(req.user, req.query);

    expect(res.json).toHaveBeenCalledWith(mockResult);
  });
});
