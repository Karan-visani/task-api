import type { Job } from 'bullmq';

import prisma from '../config/database';
import { logger } from '../config/logger';
import {
  taskReminderQueue,
  type TaskReminderJobData,
} from '../queues/task-reminder.queue';

interface ScheduleTaskReminderInput {
  taskId: number;
  userId: number;
  dueDate: Date;
}

type TaskReminderState = {
  id: number;
  userId: number;
  completed: boolean;
  dueDate: Date | null;
};

const ONE_HOUR_MS = 60 * 60 * 1000;
const REMINDER_JOB_STATES = [
  'active',
  'waiting',
  'delayed',
  'prioritized',
  'waiting-children',
  'completed',
  'failed',
] as const;

function getReminderJobId(taskId: number, dueDate: Date) {
  return `task-reminder-${taskId}-${dueDate.getTime()}`;
}

function wasSkipped(returnValue: unknown) {
  return (
    typeof returnValue === 'object' &&
    returnValue !== null &&
    'skipped' in returnValue &&
    returnValue.skipped === true
  );
}

async function removeJobIfInactive(job: Job<TaskReminderJobData>) {
  const jobId = job.id;

  if (!jobId) {
    throw new Error('Cannot remove a task reminder without a job ID');
  }

  if ((await job.getState()) === 'active') {
    return false;
  }

  try {
    await job.remove();
    return true;
  } catch (error) {
    let currentJob: Job<TaskReminderJobData> | undefined;

    try {
      currentJob = await taskReminderQueue.getJob(jobId);
    } catch {
      throw error;
    }

    if (!currentJob) {
      return true;
    }

    if ((await currentJob.getState()) === 'active') {
      return false;
    }

    throw error;
  }
}

export async function scheduleTaskReminder(
  { taskId, userId, dueDate }: ScheduleTaskReminderInput,
  options: { replaceTerminal?: boolean } = {},
) {
  const dueDateTimestamp = dueDate.getTime();

  if (!Number.isFinite(dueDateTimestamp) || dueDateTimestamp <= Date.now()) {
    return null;
  }

  const jobId = getReminderJobId(taskId, dueDate);
  const existingJob = await taskReminderQueue.getJob(jobId);

  if (existingJob) {
    const state = await existingJob.getState();

    if (state === 'active') {
      return existingJob;
    }

    const hasMatchingDueDate =
      existingJob.data.expectedDueDate === dueDate.toISOString();

    if (
      hasMatchingDueDate &&
      ['waiting', 'delayed', 'paused', 'prioritized'].includes(state)
    ) {
      return existingJob;
    }

    if (
      hasMatchingDueDate &&
      (state === 'completed' || state === 'failed') &&
      !options.replaceTerminal &&
      !(state === 'completed' && wasSkipped(existingJob.returnvalue))
    ) {
      return existingJob;
    }

    await removeJobIfInactive(existingJob);
  }

  const delay = Math.max(0, dueDateTimestamp - ONE_HOUR_MS - Date.now());

  return taskReminderQueue.add(
    'send-task-reminder',
    {
      taskId,
      userId,
      expectedDueDate: dueDate.toISOString(),
    },
    {
      jobId,
      delay,
    },
  );
}

export async function cancelTaskReminder(taskId: number, dueDate: Date | null) {
  if (!dueDate) return;

  const job = await taskReminderQueue.getJob(getReminderJobId(taskId, dueDate));

  if (job) {
    await removeJobIfInactive(job);
  }
}

export async function syncTaskReminder(
  task: TaskReminderState | null,
  previousTask?: TaskReminderState | null,
) {
  const dueDateChanged =
    previousTask?.dueDate?.getTime() !== task?.dueDate?.getTime();

  const shouldCancel =
    Boolean(previousTask?.dueDate) &&
    (!task || task.completed || !task.dueDate || dueDateChanged);

  if (shouldCancel && previousTask?.dueDate) {
    try {
      await cancelTaskReminder(previousTask.id, previousTask.dueDate);
    } catch (error) {
      logger.error(
        { err: error, taskId: previousTask.id },
        'Failed to cancel task reminder; reconciliation will retry',
      );
    }
  }

  const shouldSchedule =
    Boolean(task?.dueDate) &&
    !task?.completed &&
    (!previousTask ||
      previousTask.completed ||
      !previousTask.dueDate ||
      dueDateChanged);

  if (shouldSchedule && task?.dueDate) {
    try {
      await scheduleTaskReminder(
        {
          taskId: task.id,
          userId: task.userId,
          dueDate: task.dueDate,
        },
        { replaceTerminal: true },
      );
    } catch (error) {
      logger.error(
        { err: error, taskId: task.id },
        'Failed to schedule task reminder; reconciliation will retry',
      );
    }
  }
}

export async function reconcileTaskReminders() {
  const tasks = await prisma.task.findMany({
    where: { dueDate: { not: null } },
    select: {
      id: true,
      userId: true,
      completed: true,
      dueDate: true,
    },
  });
  const tasksById = new Map(tasks.map((task) => [task.id, task]));
  const jobs = await taskReminderQueue.getJobs([...REMINDER_JOB_STATES], 0, -1);
  const now = Date.now();

  for (const job of jobs) {
    const task = tasksById.get(job.data.taskId);
    const expectedDueDate = Date.parse(job.data.expectedDueDate);
    const isCurrentReminder =
      task &&
      !task.completed &&
      task.dueDate &&
      task.dueDate.getTime() > now &&
      task.dueDate.getTime() === expectedDueDate;

    if (!isCurrentReminder) {
      try {
        await removeJobIfInactive(job);
      } catch (error) {
        logger.error(
          { err: error, jobId: job.id, taskId: job.data.taskId },
          'Failed to remove stale task reminder during reconciliation',
        );
      }
    }
  }

  for (const task of tasks) {
    if (task.completed || !task.dueDate || task.dueDate.getTime() <= now) {
      continue;
    }

    try {
      await scheduleTaskReminder({
        taskId: task.id,
        userId: task.userId,
        dueDate: task.dueDate,
      });
    } catch (error) {
      logger.error(
        { err: error, taskId: task.id },
        'Failed to restore task reminder during reconciliation',
      );
    }
  }
}
