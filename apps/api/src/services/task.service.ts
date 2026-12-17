import {
  CreateTaskInput,
  TaskQuerySchema,
  UpdateTaskInput,
  ReorderTasksInput,
} from '@task-api/shared';

import prisma from '../config/database';
import { BadRequestError, NotFoundError } from '../errors/appError';

export async function getTasks(
  user: { id: number; role: 'user' | 'admin' },
  query: unknown,
) {
  const { status, cursor, limit, order } = TaskQuerySchema.parse(query);

  const tasks = await prisma.task.findMany({
    where: {
      ...(user.role === 'admin' ? {} : { userId: user.id }),
      ...(status
        ? {
            completed: status === 'completed',
          }
        : {}),
    },
    include: {
      user: {
        select: {
          name: true,
        },
      },
    },
    orderBy: [{ sortOrder: order }, { id: order }],
    ...(cursor
      ? {
          cursor: { id: cursor },
          skip: 1,
        }
      : {}),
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

  return prisma.$transaction(async (tx) => {
    const lastTask = await tx.task.findFirst({
      where: { userId },
      orderBy: [{ sortOrder: 'desc' }, { id: 'desc' }],
      select: {
        sortOrder: true,
      },
    });

    return tx.task.create({
      data: {
        title,
        completed,
        priority,
        userId,
        sortOrder: (lastTask?.sortOrder ?? 0) + 1,
      },
    });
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

export async function reorderTasks(
  input: ReorderTasksInput,
  user: { id: number; role: 'user' | 'admin' },
) {
  const { taskIds } = input;

  if (taskIds.length === 0) {
    throw new BadRequestError('At least one task ID is required');
  }

  // Prevent duplicate IDs in the request.
  if (new Set(taskIds).size !== taskIds.length) {
    throw new BadRequestError('Duplicate task IDs are not allowed');
  }

  return prisma.$transaction(async (tx) => {
    const requestedTasks = await tx.task.findMany({
      where: {
        id: { in: taskIds },
        ...(user.role === 'admin' ? {} : { userId: user.id }),
      },
    });

    if (requestedTasks.length !== taskIds.length) {
      throw new NotFoundError('One or more tasks were not found');
    }

    // All reordered tasks must belong to the same user.
    const ownerId = requestedTasks[0]!.userId;

    if (requestedTasks.some((task) => task.userId !== ownerId)) {
      throw new BadRequestError('Tasks must belong to the same user');
    }

    // Retrieve the owner's complete task list.
    const allTasks = await tx.task.findMany({
      where: { userId: ownerId },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });

    // Preserve positions occupied by tasks outside the reordered page.
    const reorderedSet = new Set(taskIds);
    let requestedIndex = 0;

    const finalOrder = allTasks.map((task) => {
      if (!reorderedSet.has(task.id)) {
        return task.id;
      }

      return taskIds[requestedIndex++]!;
    });

    if (requestedIndex !== taskIds.length) {
      throw new NotFoundError('One or more tasks were not found');
    }

    // Assign unique sequential positions.
    for (const [index, id] of finalOrder.entries()) {
      await tx.task.update({
        where: { id },
        data: { sortOrder: index + 1 },
      });
    }

    return tx.task.findMany({
      where: { userId: ownerId },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
  });
}
