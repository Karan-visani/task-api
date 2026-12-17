import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Request, Response } from 'express';
import type { ReorderTasksInput } from '@task-api/shared';

vi.mock('../services/task.service', () => ({
  getTasks: vi.fn(),
  getTask: vi.fn(),
  createTask: vi.fn(),
  putTask: vi.fn(),
  deleteTask: vi.fn(),
  reorderTasks: vi.fn(),
}));

import * as taskService from '../services/task.service';
import {
  getTasks,
  reorderTasks as reorderTaskController,
} from './task.controller';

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

  it('should reorder tasks and return the service result', async () => {
    const tasks = [
      {
        id: 2,
        title: 'Second task',
        completed: false,
        priority: 'medium',
        userId: 1,
      },
      {
        id: 1,
        title: 'First task',
        completed: false,
        priority: 'high',
        userId: 1,
      },
    ];
    req.body = { taskIds: [2, 1] };
    vi.mocked(taskService.reorderTasks).mockResolvedValue(tasks as never);

    await reorderTaskController(
      req as Request<Record<string, never>, unknown, ReorderTasksInput>,
      res as Response,
    );

    expect(taskService.reorderTasks).toHaveBeenCalledWith(req.body, req.user);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: 'Tasks reordered successfully',
      tasks,
    });
  });

  it('should propagate reorder service errors to the error middleware', async () => {
    req.body = { taskIds: [1] };
    vi.mocked(taskService.reorderTasks).mockRejectedValue(
      new Error('Reorder failed'),
    );

    await expect(
      reorderTaskController(
        req as Request<Record<string, never>, unknown, ReorderTasksInput>,
        res as Response,
      ),
    ).rejects.toThrow('Reorder failed');

    expect(res.json).not.toHaveBeenCalled();
  });
});
