import { Queue } from 'bullmq';
import { bullmqConnection } from '../config/bullmq';

export interface TaskReminderJobData {
  taskId: number;
  userId: number;
  expectedDueDate: string;
}

export const TASK_REMINDER_QUEUE = 'task-reminders';

export const TASK_REMINDER_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'exponential' as const,
    delay: 5000,
  },
  removeOnComplete: {
    age: 24 * 60 * 60,
    count: 1000,
  },
  removeOnFail: {
    age: 7 * 24 * 60 * 60,
  },
};

export const taskReminderQueue = new Queue<TaskReminderJobData>(
  TASK_REMINDER_QUEUE,
  {
    connection: bullmqConnection,
    defaultJobOptions: TASK_REMINDER_JOB_OPTIONS,
  },
);
