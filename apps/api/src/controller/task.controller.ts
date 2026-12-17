import { Request, Response } from 'express';
import {
  CreateTaskInput,
  ReorderTasksInput,
  UpdateTaskInput,
} from '@task-api/shared';

import * as taskService from '../services/task.service';

export const getTasks = async (req: Request, res: Response) => {
  const result = await taskService.getTasks(req.user!, req.query);
  res.json(result);
};

export const getTask = async (req: Request<{ id: string }>, res: Response) => {
  const task = await taskService.getTask(Number(req.params.id), req.user!);

  res.json({ success: true, task });
};

export const createTask = async (
  req: Request<Record<string, never>, unknown, CreateTaskInput>,
  res: Response,
) => {
  const task = await taskService.createTask(req.body, req.user!.id);

  res.status(201).json({ success: true, task });
};

export const putTask = async (
  req: Request<{ id: string }, unknown, UpdateTaskInput>,
  res: Response,
) => {
  const task = await taskService.putTask(
    Number(req.params.id),
    req.body,
    req.user!,
  );

  res.status(200).json({
    success: true,
    message: 'Task updated successfully',
    task,
  });
};

export const deleteTask = async (
  req: Request<{ id: string }>,
  res: Response,
) => {
  const task = await taskService.deleteTask(Number(req.params.id), req.user!);

  res.status(200).json({
    success: true,
    message: 'Task deleted successfully',
    tasks: task,
  });
};

export const reorderTasks = async (
  req: Request<Record<string, never>, unknown, ReorderTasksInput>,
  res: Response,
) => {
  const tasks = await taskService.reorderTasks(req.body, req.user!);

  res.json({
    success: true,
    message: 'Tasks reordered successfully',
    tasks,
  });
};
