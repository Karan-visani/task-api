import {
  CreateTaskInput,
  TaskQuerySchema,
  UpdateTaskInput,
  ReorderTasksInput,
} from '@task-api/shared';

import prisma from '../config/database';
import { BadRequestError, NotFoundError } from '../errors/appError';
import redis from '../config/redis';
import { logger } from '../config/logger';
import { syncTaskReminder } from './task-reminder.service';
import { publishTaskEvent } from './task-events.service';

async function invalidateDashboardCache(userId: number) {
  try {
    await redis.del([
      `dashboard:stats:user:${userId}`,
      'dashboard:stats:admin:all',
    ]);

    logger.info({ userId }, 'Dashboard cache invalidated');
  } catch (error) {
    // A cache failure should not make a successful database
    // mutation appear to have failed.
    logger.error(
      { err: error, userId },
      'Failed to invalidate dashboard cache',
    );
  }
}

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
  const { title, completed, priority, dueDate } = input;

  const task = await prisma.$transaction(async (tx) => {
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
        dueDate: dueDate ?? null,
        sortOrder: (lastTask?.sortOrder ?? 0) + 1,
      },
    });
  });

  await syncTaskReminder(task);

  await invalidateDashboardCache(userId);

  publishTaskEvent(userId, 'task-created', task);

  return task;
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

  const { title, completed, priority, dueDate } = input;

  const updatedTask = await prisma.task.update({
    where: { id: task.id },
    data: {
      title,
      completed,
      priority,
      ...(dueDate !== undefined ? { dueDate } : {}),
    },
  });

  await syncTaskReminder(updatedTask, task);

  await invalidateDashboardCache(task.userId);

  publishTaskEvent(task.userId, 'task-updated', updatedTask);

  return updatedTask;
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

  const deletedTask = await prisma.task.delete({
    where: { id: task.id },
  });

  await syncTaskReminder(null, task);

  await invalidateDashboardCache(task.userId);

  publishTaskEvent(task.userId, 'task-deleted', {
    id: deletedTask.id,
  });

  return deletedTask;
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

  // Perform all reorder operations inside a transaction.
  const { reorderedTasks, ownerId } = await prisma.$transaction(async (tx) => {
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

    const reorderedTasks = await tx.task.findMany({
      where: { userId: ownerId },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });

    return { reorderedTasks, ownerId };
  });

  // Invalidate cache only after the transaction successfully commits.
  await invalidateDashboardCache(ownerId);

  publishTaskEvent(ownerId, 'tasks-reordered', reorderedTasks);

  return reorderedTasks;
}

export async function getDashboardStats(user: {
  id: number;
  role: 'user' | 'admin';
}) {
  const cacheKey =
    user.role === 'admin'
      ? 'dashboard:stats:admin:all'
      : `dashboard:stats:user:${user.id}`;

  // 1. Check Redis first
  const cachedData = await redis.get(cacheKey);

  if (cachedData) {
    return {
      stats: JSON.parse(cachedData),
      cacheStatus: 'HIT' as const,
    };
  }

  // 2. Cache miss: fetch grouped statistics from PostgreSQL
  const groupedTasks = await prisma.task.groupBy({
    by: ['completed', 'priority'],
    where: user.role === 'admin' ? {} : { userId: user.id },
    _count: {
      _all: true,
    },
  });

  // 3. Calculate dashboard statistics
  const stats = {
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    highPriorityTasks: 0,
  };

  for (const group of groupedTasks) {
    const count = group._count._all;

    stats.totalTasks += count;

    if (group.completed) {
      stats.completedTasks += count;
    } else {
      stats.pendingTasks += count;
    }

    if (group.priority.toLowerCase() === 'high') {
      stats.highPriorityTasks += count;
    }
  }

  // 4. Store the result in Redis for 60 seconds
  await redis.set(cacheKey, JSON.stringify(stats), {
    EX: 60,
  });

  return {
    stats,
    cacheStatus: 'MISS' as const,
  };
}
