import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Job } from 'bullmq';
import type { TaskReminderJobData } from '../queues/task-reminder.queue';

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  getJob: vi.fn(),
  getJobs: vi.fn(),
  add: vi.fn(),
}));

vi.mock('../config/database', () => ({
  default: {
    task: {
      findMany: mocks.findMany,
    },
  },
}));

vi.mock('../queues/task-reminder.queue', () => ({
  taskReminderQueue: {
    getJob: mocks.getJob,
    getJobs: mocks.getJobs,
    add: mocks.add,
  },
}));

import {
  cancelTaskReminder,
  reconcileTaskReminders,
  scheduleTaskReminder,
  syncTaskReminder,
} from './task-reminder.service';

const now = new Date('2030-01-01T12:00:00.000Z');

function createJob(
  state: string,
  data: TaskReminderJobData,
  returnvalue?: unknown,
) {
  return {
    id: `task-reminder-${data.taskId}-${new Date(data.expectedDueDate).getTime()}`,
    data,
    returnvalue,
    getState: vi.fn().mockResolvedValue(state),
    remove: vi.fn().mockResolvedValue(undefined),
  } as unknown as Job<TaskReminderJobData>;
}

function createReminderData(taskId: number, dueDate: Date) {
  return {
    taskId,
    userId: 1,
    expectedDueDate: dueDate.toISOString(),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  vi.clearAllMocks();
  mocks.findMany.mockResolvedValue([]);
  mocks.getJob.mockResolvedValue(undefined);
  mocks.getJobs.mockResolvedValue([]);
  mocks.add.mockResolvedValue({ id: 'created-reminder' });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('scheduleTaskReminder', () => {
  it('schedules one hour before a future deadline with a stable job ID', async () => {
    const dueDate = new Date(now.getTime() + 3 * 60 * 60 * 1000);

    await scheduleTaskReminder({
      taskId: 5,
      userId: 1,
      dueDate,
    });

    expect(mocks.add).toHaveBeenCalledWith(
      'send-task-reminder',
      createReminderData(5, dueDate),
      {
        jobId: `task-reminder-5-${dueDate.getTime()}`,
        delay: 2 * 60 * 60 * 1000,
      },
    );
  });

  it('schedules immediately when the one-hour reminder time has passed but the deadline is future', async () => {
    const dueDate = new Date(now.getTime() + 30 * 60 * 1000);

    await scheduleTaskReminder({
      taskId: 5,
      userId: 1,
      dueDate,
    });

    expect(mocks.add).toHaveBeenCalledWith(
      'send-task-reminder',
      createReminderData(5, dueDate),
      expect.objectContaining({ delay: 0 }),
    );
  });

  it('does not schedule a reminder for a past deadline', async () => {
    const result = await scheduleTaskReminder({
      taskId: 5,
      userId: 1,
      dueDate: new Date(now.getTime() - 1000),
    });

    expect(result).toBeNull();
    expect(mocks.getJob).not.toHaveBeenCalled();
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it('does not add a duplicate pending reminder', async () => {
    const dueDate = new Date(now.getTime() + 3 * 60 * 60 * 1000);
    const existingJob = createJob('delayed', createReminderData(5, dueDate));
    mocks.getJob.mockResolvedValue(existingJob);

    await scheduleTaskReminder({
      taskId: 5,
      userId: 1,
      dueDate,
    });

    expect(mocks.add).not.toHaveBeenCalled();
    expect(existingJob.remove).not.toHaveBeenCalled();
  });

  it.each(['completed', 'failed'])(
    'replaces retained %s jobs when a reminder is explicitly rescheduled',
    async (state) => {
      const dueDate = new Date(now.getTime() + 3 * 60 * 60 * 1000);
      const existingJob = createJob(state, createReminderData(5, dueDate));
      mocks.getJob.mockResolvedValue(existingJob);

      await scheduleTaskReminder(
        {
          taskId: 5,
          userId: 1,
          dueDate,
        },
        { replaceTerminal: true },
      );

      expect(existingJob.remove).toHaveBeenCalledOnce();
      expect(mocks.add).toHaveBeenCalledOnce();
    },
  );
});

describe('cancelTaskReminder', () => {
  it.each(['waiting', 'delayed', 'completed', 'failed'])(
    'removes a %s job',
    async (state) => {
      const dueDate = new Date(now.getTime() + 3 * 60 * 60 * 1000);
      const job = createJob(state, createReminderData(5, dueDate));
      mocks.getJob.mockResolvedValue(job);

      await cancelTaskReminder(5, dueDate);

      expect(job.remove).toHaveBeenCalledOnce();
    },
  );

  it('leaves an active job for the worker to validate against current task state', async () => {
    const dueDate = new Date(now.getTime() + 3 * 60 * 60 * 1000);
    const job = createJob('active', createReminderData(5, dueDate));
    mocks.getJob.mockResolvedValue(job);

    await cancelTaskReminder(5, dueDate);

    expect(job.remove).not.toHaveBeenCalled();
  });
});

describe('syncTaskReminder', () => {
  const oldDueDate = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  const newDueDate = new Date(now.getTime() + 4 * 60 * 60 * 1000);
  const oldTask = {
    id: 5,
    userId: 1,
    completed: false,
    dueDate: oldDueDate,
  };

  it('cancels the old job and schedules a changed deadline', async () => {
    const oldJob = createJob('delayed', createReminderData(5, oldDueDate));
    mocks.getJob.mockResolvedValueOnce(oldJob).mockResolvedValueOnce(undefined);

    await syncTaskReminder({ ...oldTask, dueDate: newDueDate }, oldTask);

    expect(oldJob.remove).toHaveBeenCalledOnce();
    expect(mocks.add).toHaveBeenCalledWith(
      'send-task-reminder',
      createReminderData(5, newDueDate),
      expect.objectContaining({
        jobId: `task-reminder-5-${newDueDate.getTime()}`,
      }),
    );
  });

  it('cancels the old job when the deadline is cleared', async () => {
    const oldJob = createJob('delayed', createReminderData(5, oldDueDate));
    mocks.getJob.mockResolvedValue(oldJob);

    await syncTaskReminder({ ...oldTask, dueDate: null }, oldTask);

    expect(oldJob.remove).toHaveBeenCalledOnce();
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it('cancels reminders when a task is completed', async () => {
    const oldJob = createJob('delayed', createReminderData(5, oldDueDate));
    mocks.getJob.mockResolvedValue(oldJob);

    await syncTaskReminder({ ...oldTask, completed: true }, oldTask);

    expect(oldJob.remove).toHaveBeenCalledOnce();
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it('schedules a reminder when a task is reopened', async () => {
    const completedTask = { ...oldTask, completed: true };

    await syncTaskReminder(oldTask, completedTask);

    expect(mocks.add).toHaveBeenCalledWith(
      'send-task-reminder',
      createReminderData(5, oldDueDate),
      expect.objectContaining({
        jobId: `task-reminder-5-${oldDueDate.getTime()}`,
      }),
    );
  });

  it('does not reschedule for an unrelated update', async () => {
    await syncTaskReminder(oldTask, oldTask);

    expect(mocks.getJob).not.toHaveBeenCalled();
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it('logs reminder failures but does not roll back a committed task mutation', async () => {
    mocks.getJob.mockRejectedValue(new Error('Redis unavailable'));

    await expect(syncTaskReminder(null, oldTask)).resolves.toBeUndefined();
  });
});

describe('reconcileTaskReminders', () => {
  it('removes stale jobs and restores missing future reminders', async () => {
    const dueDate = new Date(now.getTime() + 3 * 60 * 60 * 1000);
    const staleJob = createJob('completed', createReminderData(99, dueDate));
    mocks.findMany.mockResolvedValue([
      {
        id: 5,
        userId: 1,
        completed: false,
        dueDate,
      },
    ]);
    mocks.getJobs.mockResolvedValue([staleJob]);

    await reconcileTaskReminders();

    expect(staleJob.remove).toHaveBeenCalledOnce();
    expect(mocks.add).toHaveBeenCalledWith(
      'send-task-reminder',
      createReminderData(5, dueDate),
      expect.objectContaining({
        jobId: `task-reminder-5-${dueDate.getTime()}`,
      }),
    );
  });
});
