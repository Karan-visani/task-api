import { describe, expect, it, vi } from 'vitest';

vi.mock('bullmq', () => ({
  Queue: class {
    opts: unknown;

    constructor(_name: string, options: unknown) {
      this.opts = options;
    }
  },
}));

import {
  TASK_REMINDER_JOB_OPTIONS,
  taskReminderQueue,
} from './task-reminder.queue';

describe('task reminder queue', () => {
  it('configures three exponential retries for delivery failures', () => {
    expect(TASK_REMINDER_JOB_OPTIONS).toMatchObject({
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
    });
    expect(taskReminderQueue.opts).toMatchObject({
      defaultJobOptions: TASK_REMINDER_JOB_OPTIONS,
    });
  });
});
