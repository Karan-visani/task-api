import express, { Request, Response } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../controller/task.controller', () => ({
  createTask: vi.fn(),
  deleteTask: vi.fn(),
  getDashboardStats: vi.fn((_req: Request, res: Response) =>
    res.status(200).json({ route: 'dashboard-stats' }),
  ),
  getTask: vi.fn((_req: Request, res: Response) =>
    res.status(500).json({ route: 'get-task' }),
  ),
  getTaskEvents: vi.fn(),
  getTasks: vi.fn(),
  putTask: vi.fn(),
  reorderTasks: vi.fn(),
}));

import { getDashboardStats, getTask } from '../controller/task.controller';
import { taskRouter } from './task.routes';

describe('task routes', () => {
  it('matches dashboard stats before the task id route', async () => {
    const app = express();
    app.use('/api/v1/tasks', taskRouter);

    const response = await request(app).get('/api/v1/tasks/dashboard-stats');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ route: 'dashboard-stats' });
    expect(getDashboardStats).toHaveBeenCalledOnce();
    expect(getTask).not.toHaveBeenCalled();
  });
});
