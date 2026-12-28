import { beforeEach, describe, expect, it, vi } from 'vitest';
import prisma from '../config/database';
import { BadRequestError, NotFoundError } from '../errors/appError';
import { syncTaskReminder } from './task-reminder.service';

import {
  getTasks,
  getTask,
  createTask,
  putTask,
  deleteTask,
  reorderTasks,
} from './task.service';

vi.mock('../config/database', () => ({
  default: {
    $transaction: vi.fn(),
    task: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

vi.mock('../config/redis', () => ({
  default: {
    del: vi.fn().mockResolvedValue(0),
  },
}));

vi.mock('./task-reminder.service', () => ({
  syncTaskReminder: vi.fn().mockResolvedValue(undefined),
}));

const mockPrisma = vi.mocked(prisma, { deep: true });

const regularUser = {
  id: 1,
  role: 'user' as const,
};

const adminUser = {
  id: 2,
  role: 'admin' as const,
};

const sampleTask = {
  id: 10,
  title: 'Complete internship project',
  completed: false,
  priority: 'high' as const,
  userId: 1,
  dueDate: null,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getTasks', () => {
  it('should return tasks belonging to regular user', async () => {
    mockPrisma.task.findMany.mockResolvedValue([
      { ...sampleTask, user: { name: 'Karan' } },
    ] as never);

    const result = await getTasks(regularUser, {});

    expect(result.data).toHaveLength(1);
    expect(result.nextCursor).toBeNull();

    expect(mockPrisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 1 },
      }),
    );
  });

  it("should allow admin to fetch all users' tasks", async () => {
    mockPrisma.task.findMany.mockResolvedValue([] as never);

    await getTasks(adminUser, {});

    expect(mockPrisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {},
      }),
    );
  });

  it('should filter completed tasks', async () => {
    mockPrisma.task.findMany.mockResolvedValue([] as never);

    await getTasks(regularUser, { status: 'completed' });

    expect(mockPrisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 1,
          completed: true,
        },
      }),
    );
  });

  it('should handle pagination and next cursor', async () => {
    mockPrisma.task.findMany.mockResolvedValue([
      { id: 10 },
      { id: 11 },
      { id: 12 },
    ] as never);

    const result = await getTasks(regularUser, { limit: 2 });

    expect(result.data).toHaveLength(2);
    expect(result.nextCursor).toBe(11);
  });

  it('should apply descending cursor condition', async () => {
    mockPrisma.task.findMany.mockResolvedValue([] as never);

    await getTasks(regularUser, {
      cursor: 20,
      order: 'desc',
    });

    expect(mockPrisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 1 },
        cursor: { id: 20 },
        skip: 1,
        orderBy: [{ sortOrder: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('should reject invalid query parameters', async () => {
    await expect(getTasks(regularUser, { limit: 101 })).rejects.toThrow();
  });

  it('should apply ascending cursor condition', async () => {
    mockPrisma.task.findMany.mockResolvedValue([] as never);

    await getTasks(regularUser, {
      cursor: 20,
      order: 'asc',
    });

    expect(mockPrisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 1 },
        cursor: { id: 20 },
        skip: 1,
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      }),
    );
  });

  it('should filter pending tasks', async () => {
    mockPrisma.task.findMany.mockResolvedValue([] as never);

    await getTasks(regularUser, {
      status: 'pending',
    });

    expect(mockPrisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 1,
          completed: false,
        },
      }),
    );
  });

  it('should return null cursor when the last task has no id', async () => {
    mockPrisma.task.findMany.mockResolvedValue([
      { id: 10 },
      { id: 11 },
      {},
    ] as never);

    const result = await getTasks(regularUser, { limit: 2 });

    expect(result.data).toHaveLength(2);
    expect(result.nextCursor).toBe(11);
  });
});

describe('getTask', () => {
  it('should return a task for its owner', async () => {
    mockPrisma.task.findFirst.mockResolvedValue(sampleTask as never);

    const result = await getTask(10, regularUser);

    expect(result).toEqual(sampleTask);
    expect(mockPrisma.task.findFirst).toHaveBeenCalledWith({
      where: { id: 10, userId: 1 },
    });
  });

  it('should allow admin to access any task', async () => {
    mockPrisma.task.findFirst.mockResolvedValue(sampleTask as never);

    await getTask(10, adminUser);

    expect(mockPrisma.task.findFirst).toHaveBeenCalledWith({
      where: { id: 10 },
    });
  });

  it('should throw NotFoundError if task does not exist', async () => {
    mockPrisma.task.findFirst.mockResolvedValue(null);

    await expect(getTask(999, regularUser)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe('createTask', () => {
  it('should create a task for the given user', async () => {
    mockPrisma.task.findFirst.mockResolvedValue({ sortOrder: 3 } as never);
    mockPrisma.task.create.mockResolvedValue(sampleTask as never);
    mockPrisma.$transaction.mockImplementation((callback) =>
      callback(mockPrisma),
    );

    const input = {
      title: 'Complete internship project',
      completed: false,
      priority: 'high' as const,
    };

    const result = await createTask(input, 1);

    expect(result).toEqual(sampleTask);
    expect(mockPrisma.task.create).toHaveBeenCalledWith({
      data: {
        ...input,
        dueDate: null,
        userId: 1,
        sortOrder: 4,
      },
    });
    expect(syncTaskReminder).toHaveBeenCalledWith(sampleTask);
  });

  it('creates a task with a future deadline and syncs its reminder', async () => {
    const dueDate = new Date(Date.now() + 3_600_000);
    const task = { ...sampleTask, dueDate };
    mockPrisma.task.findFirst.mockResolvedValue({ sortOrder: 0 } as never);
    mockPrisma.task.create.mockResolvedValue(task as never);
    mockPrisma.$transaction.mockImplementation((callback) =>
      callback(mockPrisma),
    );

    await createTask(
      {
        title: task.title,
        completed: false,
        priority: task.priority,
        dueDate,
      },
      task.userId,
    );

    expect(syncTaskReminder).toHaveBeenCalledWith(task);
  });
});

describe('putTask', () => {
  it('preserves an existing deadline when updating task details', async () => {
    const dueDate = new Date('2030-01-01T16:00:00.000Z');
    const existingTask = { ...sampleTask, dueDate };
    const updatedTask = { ...existingTask, title: 'Updated task' };
    mockPrisma.task.findFirst.mockResolvedValue(existingTask as never);
    mockPrisma.task.update.mockResolvedValue({
      ...updatedTask,
    } as never);

    const input = {
      title: 'Updated task',
      completed: true,
      priority: 'medium' as const,
    };

    const result = await putTask(10, input, regularUser);

    expect(result.title).toBe('Updated task');
    expect(result.dueDate).toEqual(dueDate);

    expect(mockPrisma.task.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: input,
    });
    expect(syncTaskReminder).toHaveBeenCalledWith(updatedTask, existingTask);
  });

  it('preserves an existing deadline when only the priority changes', async () => {
    const dueDate = new Date('2030-01-01T16:00:00.000Z');
    const existingTask = { ...sampleTask, dueDate };
    const updatedTask = { ...existingTask, priority: 'low' as const };
    mockPrisma.task.findFirst.mockResolvedValue(existingTask as never);
    mockPrisma.task.update.mockResolvedValue(updatedTask as never);

    await putTask(
      10,
      {
        title: existingTask.title,
        completed: existingTask.completed,
        priority: 'low',
      },
      regularUser,
    );

    expect(mockPrisma.task.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: {
        title: existingTask.title,
        completed: existingTask.completed,
        priority: 'low',
      },
    });
    expect(syncTaskReminder).toHaveBeenCalledWith(updatedTask, existingTask);
  });

  it('should throw NotFoundError if task does not exist', async () => {
    mockPrisma.task.findFirst.mockResolvedValue(null);

    await expect(
      putTask(
        999,
        {
          title: 'Updated task',
          completed: true,
          priority: 'medium',
        },
        regularUser,
      ),
    ).rejects.toBeInstanceOf(NotFoundError);

    expect(mockPrisma.task.update).not.toHaveBeenCalled();
  });

  it('should allow admin to update any task', async () => {
    mockPrisma.task.findFirst.mockResolvedValue(sampleTask as never);

    mockPrisma.task.update.mockResolvedValue({
      ...sampleTask,
      title: 'Admin updated task',
    } as never);

    const input = {
      title: 'Admin updated task',
      completed: true,
      priority: 'medium' as const,
    };

    const result = await putTask(10, input, adminUser);

    expect(result.title).toBe('Admin updated task');

    expect(mockPrisma.task.findFirst).toHaveBeenCalledWith({
      where: { id: 10 },
    });
    expect(syncTaskReminder).toHaveBeenCalledWith(
      { ...sampleTask, title: 'Admin updated task' },
      sampleTask,
    );
  });
});

describe('deleteTask', () => {
  it('should delete an existing task', async () => {
    mockPrisma.task.findFirst.mockResolvedValue(sampleTask as never);
    mockPrisma.task.delete.mockResolvedValue(sampleTask as never);

    const result = await deleteTask(10, regularUser);

    expect(result).toEqual(sampleTask);

    expect(mockPrisma.task.delete).toHaveBeenCalledWith({
      where: { id: 10 },
    });
    expect(syncTaskReminder).toHaveBeenCalledWith(null, sampleTask);
  });

  it('should throw NotFoundError if task does not exist', async () => {
    mockPrisma.task.findFirst.mockResolvedValue(null);

    await expect(deleteTask(999, regularUser)).rejects.toBeInstanceOf(
      NotFoundError,
    );

    expect(mockPrisma.task.delete).not.toHaveBeenCalled();
  });

  it('should allow admin to delete any task', async () => {
    mockPrisma.task.findFirst.mockResolvedValue(sampleTask as never);
    mockPrisma.task.delete.mockResolvedValue(sampleTask as never);

    const result = await deleteTask(10, adminUser);

    expect(result).toEqual(sampleTask);

    expect(mockPrisma.task.findFirst).toHaveBeenCalledWith({
      where: { id: 10 },
    });

    expect(mockPrisma.task.delete).toHaveBeenCalledWith({
      where: { id: 10 },
    });
  });
});

describe('reorderTasks', () => {
  const taskA = { ...sampleTask, id: 10, sortOrder: 1 };
  const taskB = { ...sampleTask, id: 11, sortOrder: 2 };
  const taskC = { ...sampleTask, id: 12, sortOrder: 3 };

  beforeEach(() => {
    mockPrisma.$transaction.mockImplementation((callback) =>
      callback(mockPrisma),
    );
  });

  it('rejects an empty task list', async () => {
    await expect(
      reorderTasks({ taskIds: [] }, regularUser),
    ).rejects.toBeInstanceOf(BadRequestError);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects duplicate task IDs before opening a transaction', async () => {
    await expect(
      reorderTasks({ taskIds: [10, 10] }, regularUser),
    ).rejects.toBeInstanceOf(BadRequestError);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects missing or unowned task IDs', async () => {
    mockPrisma.task.findMany.mockResolvedValueOnce([] as never);

    await expect(
      reorderTasks({ taskIds: [999] }, regularUser),
    ).rejects.toBeInstanceOf(NotFoundError);

    expect(mockPrisma.task.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: [999] },
        userId: regularUser.id,
      },
    });
    expect(mockPrisma.task.update).not.toHaveBeenCalled();
  });

  it('allows admins to look up all owners but rejects mixed-owner lists', async () => {
    mockPrisma.task.findMany.mockResolvedValueOnce([
      taskA,
      { ...taskB, userId: 3 },
    ] as never);

    await expect(
      reorderTasks({ taskIds: [taskA.id, taskB.id] }, adminUser),
    ).rejects.toBeInstanceOf(BadRequestError);

    expect(mockPrisma.task.findMany).toHaveBeenCalledWith({
      where: { id: { in: [taskA.id, taskB.id] } },
    });
    expect(mockPrisma.task.update).not.toHaveBeenCalled();
  });

  it('reorders one owner while preserving unselected task positions', async () => {
    const reorderedTasks = [
      { ...taskC, sortOrder: 1 },
      taskB,
      { ...taskA, sortOrder: 3 },
    ];

    mockPrisma.task.findMany
      .mockResolvedValueOnce([taskA, taskC] as never)
      .mockResolvedValueOnce([taskA, taskB, taskC] as never)
      .mockResolvedValueOnce(reorderedTasks as never);
    mockPrisma.task.update.mockResolvedValue({} as never);

    const result = await reorderTasks(
      { taskIds: [taskC.id, taskA.id] },
      regularUser,
    );

    expect(result).toEqual(reorderedTasks);
    expect(mockPrisma.task.findMany).toHaveBeenNthCalledWith(1, {
      where: { id: { in: [taskC.id, taskA.id] }, userId: regularUser.id },
    });
    expect(mockPrisma.task.findMany).toHaveBeenNthCalledWith(2, {
      where: { userId: taskA.userId },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    expect(mockPrisma.task.update).toHaveBeenCalledTimes(3);
    expect(mockPrisma.task.update).toHaveBeenNthCalledWith(1, {
      where: { id: taskC.id },
      data: { sortOrder: 1 },
    });
    expect(mockPrisma.task.update).toHaveBeenNthCalledWith(2, {
      where: { id: taskB.id },
      data: { sortOrder: 2 },
    });
    expect(mockPrisma.task.update).toHaveBeenNthCalledWith(3, {
      where: { id: taskA.id },
      data: { sortOrder: 3 },
    });
  });

  it('rejects if a requested task disappears from the owner list before reordering', async () => {
    mockPrisma.task.findMany
      .mockResolvedValueOnce([taskA, taskC] as never)
      .mockResolvedValueOnce([taskA, taskB] as never);

    await expect(
      reorderTasks({ taskIds: [taskA.id, taskC.id] }, regularUser),
    ).rejects.toBeInstanceOf(NotFoundError);

    expect(mockPrisma.task.update).not.toHaveBeenCalled();
  });

  it('propagates a task update failure from the transaction', async () => {
    mockPrisma.task.findMany
      .mockResolvedValueOnce([taskA] as never)
      .mockResolvedValueOnce([taskA] as never);
    mockPrisma.task.update.mockRejectedValue(
      new Error('transaction update failed'),
    );

    await expect(
      reorderTasks({ taskIds: [taskA.id] }, regularUser),
    ).rejects.toThrow('transaction update failed');

    expect(mockPrisma.task.findMany).toHaveBeenCalledTimes(2);
    expect(mockPrisma.task.update).toHaveBeenCalledOnce();
  });
});
