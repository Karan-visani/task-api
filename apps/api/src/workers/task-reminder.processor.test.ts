import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TaskReminderJobData } from '../queues/task-reminder.queue';

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  sendTaskReminderEmail: vi.fn(),
}));

vi.mock('../config/database', () => ({
  default: {
    task: {
      findFirst: mocks.findFirst,
    },
  },
}));

vi.mock('../services/email.service', () => ({
  sendTaskReminderEmail: mocks.sendTaskReminderEmail,
}));

import prisma from '../config/database';
import { sendTaskReminderEmail } from '../services/email.service';
import { processTaskReminder } from './task-reminder.processor';

const dueDate = new Date('2030-01-01T16:00:00.000Z');
const jobData: TaskReminderJobData = {
  taskId: 5,
  userId: 1,
  expectedDueDate: dueDate.toISOString(),
};

const task = {
  id: 5,
  userId: 1,
  title: 'Submit the project',
  completed: false,
  dueDate,
  user: {
    id: 1,
    name: 'Test User',
    email: 'test@example.com',
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.task.findFirst).mockResolvedValue(task as never);
  vi.mocked(sendTaskReminderEmail).mockResolvedValue({
    id: 'email-1',
  } as never);
});

describe('processTaskReminder', () => {
  it('skips deleted tasks without sending email', async () => {
    vi.mocked(prisma.task.findFirst).mockResolvedValue(null);

    await expect(processTaskReminder({ data: jobData })).resolves.toMatchObject(
      {
        skipped: true,
        reason: 'TASK_NOT_FOUND',
      },
    );

    expect(sendTaskReminderEmail).not.toHaveBeenCalled();
  });

  it('skips completed tasks without sending email', async () => {
    vi.mocked(prisma.task.findFirst).mockResolvedValue({
      ...task,
      completed: true,
    } as never);

    await expect(processTaskReminder({ data: jobData })).resolves.toMatchObject(
      {
        skipped: true,
        reason: 'TASK_COMPLETED',
      },
    );

    expect(sendTaskReminderEmail).not.toHaveBeenCalled();
  });

  it('skips tasks whose deadline no longer matches the job', async () => {
    vi.mocked(prisma.task.findFirst).mockResolvedValue({
      ...task,
      dueDate: new Date(dueDate.getTime() + 60_000),
    } as never);

    await expect(processTaskReminder({ data: jobData })).resolves.toMatchObject(
      {
        skipped: true,
        reason: 'DUE_DATE_CHANGED',
      },
    );

    expect(sendTaskReminderEmail).not.toHaveBeenCalled();
  });

  it('sends a reminder for a matching incomplete task', async () => {
    await expect(processTaskReminder({ data: jobData })).resolves.toMatchObject(
      {
        success: true,
        taskId: task.id,
      },
    );

    expect(sendTaskReminderEmail).toHaveBeenCalledWith({
      to: task.user.email,
      userName: task.user.name,
      taskTitle: task.title,
      dueDate,
    });
  });

  it('propagates email delivery errors so BullMQ can retry the job', async () => {
    const deliveryError = new Error('Resend unavailable');
    vi.mocked(sendTaskReminderEmail).mockRejectedValue(deliveryError);

    await expect(processTaskReminder({ data: jobData })).rejects.toBe(
      deliveryError,
    );
  });
});
