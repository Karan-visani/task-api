import { beforeEach, describe, expect, it, vi } from 'vitest';
import prisma from '../config/database';
import { NotFoundError } from '../errors/appError';

import {
  getTasks,
  getTask,
  createTask,
  putTask,
  deleteTask,
} from './task.service';

vi.mock('../config/database', () => ({
  default: {
    task: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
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
        where: {
          userId: 1,
          id: { lt: 20 },
        },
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
        where: {
          userId: 1,
          id: { gt: 20 },
        },
        orderBy: { id: 'asc' },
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
    mockPrisma.task.create.mockResolvedValue(sampleTask as never);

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
        userId: 1,
      },
    });
  });
});

describe('putTask', () => {
  it('should update an existing task', async () => {
    mockPrisma.task.findFirst.mockResolvedValue(sampleTask as never);
    mockPrisma.task.update.mockResolvedValue({
      ...sampleTask,
      title: 'Updated task',
    } as never);

    const input = {
      title: 'Updated task',
      completed: true,
      priority: 'medium' as const,
    };

    const result = await putTask(10, input, regularUser);

    expect(result.title).toBe('Updated task');

    expect(mockPrisma.task.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: input,
    });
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
