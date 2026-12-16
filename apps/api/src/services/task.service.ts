import {
  CreateTaskInput,
  TaskQuerySchema,
  UpdateTaskInput,
} from '@task-api/shared';

import prisma from '../config/database';
import { NotFoundError } from '../errors/appError';

export async function getTasks(
  user: { id: number; role: 'user' | 'admin' },
  query: unknown,
) {
  const { status, cursor, limit, order } = TaskQuerySchema.parse(query);

  const cursorCondition = cursor
    ? {
        id: order === 'asc' ? { gt: cursor } : { lt: cursor },
      }
    : {};

  const where = {
    ...(user.role === 'admin' ? {} : { userId: user.id }),

    ...(status
      ? {
          completed: status === 'completed',
        }
      : {}),

    ...cursorCondition,
  };

  const tasks = await prisma.task.findMany({
    where,
    include: {
      user: {
        select: {
          name: true,
        },
      },
    },
    orderBy: {
      id: order,
    },
    take: limit + 1,
  });

  const hasNextPage = tasks.length > limit;

  if (hasNextPage) {
    tasks.pop();
  }

  const nextCursor = hasNextPage ? (tasks.at(-1)?.id ?? null) : null;

  return { data: tasks, nextCursor };
}

export async function getTask(
  id: number,
  user: { id: number; role: 'user' | 'admin' },
) {
  const task = await prisma.task.findFirst({
    where: user.role === 'admin' ? { id } : { id, userId: user.id },
  });

  if (!task) {
    throw new NotFoundError('Task not found');
  }

  return task;
}

export async function createTask(input: CreateTaskInput, userId: number) {
  const { title, completed, priority } = input;

  return prisma.task.create({
    data: {
      title,
      completed,
      priority,
      userId,
    },
  });
}

export async function putTask(
  id: number,
  input: UpdateTaskInput,
  user: { id: number; role: 'user' | 'admin' },
) {
  const task = await prisma.task.findFirst({
    where: user.role === 'admin' ? { id } : { id, userId: user.id },
  });

  if (!task) {
    throw new NotFoundError('Task not found');
  }

  const { title, completed, priority } = input;

  return prisma.task.update({
    where: { id: task.id },
    data: { title, completed, priority },
  });
}

export async function deleteTask(
  id: number,
  user: { id: number; role: 'user' | 'admin' },
) {
  const task = await prisma.task.findFirst({
    where: user.role === 'admin' ? { id } : { id, userId: user.id },
  });

  if (!task) {
    throw new NotFoundError('Task not found');
  }

  return prisma.task.delete({
    where: { id: task.id },
  });
}
