import { describe, it, expect } from 'vitest';

import {
  UserSchema,
  TaskSchema,
  TaskWithUserSchema,
  CreateTaskInputSchema,
  UpdateTaskInputSchema,
  TaskQuerySchema,
  TaskListResponseSchema,
  DeleteTaskResponseSchema,
  LoginResponseSchema,
  SignupResponseSchema,
  CreateTaskResponseSchema,
  UpdateTaskResponseSchema,
  MeResponseSchema,
} from './index';

const validUser = {
  id: 1,
  name: 'Karan',
  email: 'karan@example.com',
  role: 'user' as const,
};

const validTask = {
  id: 1,
  title: 'Complete internship project',
  completed: false,
  priority: 'high' as const,
  userId: 1,
  dueDate: null,
};

describe('UserSchema', () => {
  it('accepts valid user', () => {
    expect(UserSchema.safeParse(validUser).success).toBe(true);
  });

  it('rejects invalid email', () => {
    expect(
      UserSchema.safeParse({ ...validUser, email: 'invalid' }).success,
    ).toBe(false);
  });

  it('rejects invalid role', () => {
    expect(
      UserSchema.safeParse({ ...validUser, role: 'manager' }).success,
    ).toBe(false);
  });
});

describe('TaskSchema', () => {
  it('accepts valid task', () => {
    expect(TaskSchema.safeParse(validTask).success).toBe(true);
  });

  it('rejects empty title', () => {
    expect(TaskSchema.safeParse({ ...validTask, title: '   ' }).success).toBe(
      false,
    );
  });

  it('rejects invalid priority', () => {
    expect(
      TaskSchema.safeParse({ ...validTask, priority: 'urgent' }).success,
    ).toBe(false);
  });

  it('trims whitespace from title', () => {
    const result = TaskSchema.parse({
      ...validTask,
      title: '  Learn Vitest  ',
    });

    expect(result.title).toBe('Learn Vitest');
  });
});

describe('Task input schemas', () => {
  const input = {
    title: 'Learn testing',
    completed: false,
    priority: 'medium',
    dueDate: null,
  };

  it('accepts valid create input', () => {
    expect(CreateTaskInputSchema.safeParse(input).success).toBe(true);
  });

  it('rejects create input with missing title', () => {
    expect(
      CreateTaskInputSchema.safeParse({
        completed: false,
        priority: 'medium',
      }).success,
    ).toBe(false);
  });

  it('accepts valid update input', () => {
    expect(UpdateTaskInputSchema.safeParse(input).success).toBe(true);
  });
});

describe('TaskQuerySchema', () => {
  it('applies default limit and order', () => {
    expect(TaskQuerySchema.parse({})).toEqual({
      limit: 10,
      order: 'asc',
    });
  });

  it('coerces cursor and limit to numbers', () => {
    const result = TaskQuerySchema.parse({
      cursor: '5',
      limit: '20',
      order: 'desc',
    });

    expect(result.cursor).toBe(5);
    expect(result.limit).toBe(20);
  });

  it('rejects limit greater than 100', () => {
    expect(TaskQuerySchema.safeParse({ limit: '101' }).success).toBe(false);
  });

  it('rejects invalid status', () => {
    expect(TaskQuerySchema.safeParse({ status: 'all' }).success).toBe(false);
  });
});

describe('TaskWithUserSchema', () => {
  it('accepts task with user information', () => {
    expect(
      TaskWithUserSchema.safeParse({
        ...validTask,
        user: { name: 'Karan' },
      }).success,
    ).toBe(true);
  });
});

describe('API response schemas', () => {
  it('validates task list response', () => {
    expect(
      TaskListResponseSchema.safeParse({
        data: [{ ...validTask, user: { name: 'Karan' } }],
        nextCursor: null,
      }).success,
    ).toBe(true);
  });

  it('validates delete response', () => {
    expect(
      DeleteTaskResponseSchema.safeParse({
        success: true,
        message: 'Deleted',
        tasks: validTask,
      }).success,
    ).toBe(true);
  });

  it('validates login response', () => {
    expect(
      LoginResponseSchema.safeParse({
        success: true,
        message: 'Login successful',
      }).success,
    ).toBe(true);
  });

  it('validates signup response', () => {
    expect(
      SignupResponseSchema.safeParse({
        success: true,
        message: 'Signup successful',
        user: validUser,
      }).success,
    ).toBe(true);
  });

  it('validates create task response', () => {
    expect(
      CreateTaskResponseSchema.safeParse({
        success: true,
        task: validTask,
      }).success,
    ).toBe(true);
  });

  it('validates update task response', () => {
    expect(
      UpdateTaskResponseSchema.safeParse({
        success: true,
        message: 'Updated',
        task: validTask,
      }).success,
    ).toBe(true);
  });

  it('validates current user response', () => {
    expect(
      MeResponseSchema.safeParse({
        success: true,
        user: validUser,
      }).success,
    ).toBe(true);
  });
});
