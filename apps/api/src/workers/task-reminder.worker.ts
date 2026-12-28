import { Worker } from 'bullmq';

import { bullmqConnection } from '../config/bullmq';
import { logger } from '../config/logger';
import {
  TASK_REMINDER_QUEUE,
  type TaskReminderJobData,
} from '../queues/task-reminder.queue';
import { reconcileTaskReminders } from '../services/task-reminder.service';
import { processTaskReminder } from './task-reminder.processor';

export const taskReminderWorker = new Worker<TaskReminderJobData>(
  TASK_REMINDER_QUEUE,
  processTaskReminder,
  {
    connection: {
      ...bullmqConnection,
      maxRetriesPerRequest: null,
    },
    concurrency: 5,
    autorun: false,
  },
);

let startPromise: Promise<void> | undefined;
let stopPromise: Promise<void> | undefined;
let reconciliationInterval: NodeJS.Timeout | undefined;
let reconciliationPromise: Promise<void> | undefined;

taskReminderWorker.on('completed', (job, result) => {
  logger.info({ jobId: job.id, result }, 'Task reminder job completed');
});

taskReminderWorker.on('failed', (job, error) => {
  logger.error({ err: error, jobId: job?.id }, 'Task reminder job failed');
});

taskReminderWorker.on('error', (error) => {
  logger.error({ err: error }, 'Task reminder worker error');
});

async function reconcileReminders() {
  try {
    await reconcileTaskReminders();
  } catch (error) {
    logger.error({ err: error }, 'Task reminder reconciliation failed');
  }
}

function runReconciliation() {
  if (!reconciliationPromise) {
    reconciliationPromise = reconcileReminders().finally(() => {
      reconciliationPromise = undefined;
    });
  }

  return reconciliationPromise;
}

export function startTaskReminderWorker() {
  if (stopPromise) {
    return Promise.reject(
      new Error('Cannot start the task reminder worker after shutdown'),
    );
  }

  if (!startPromise) {
    startPromise = (async () => {
      await taskReminderWorker.waitUntilReady();

      if (stopPromise) return;

      reconciliationInterval = setInterval(() => {
        void runReconciliation();
      }, 60_000);

      reconciliationInterval.unref();
      void runReconciliation();

      void taskReminderWorker.run().catch((error) => {
        logger.error({ err: error }, 'Task reminder worker processing failed');
      });
    })();
  }

  return startPromise;
}

export function stopTaskReminderWorker() {
  if (!stopPromise) {
    stopPromise = (async () => {
      if (reconciliationInterval) {
        clearInterval(reconciliationInterval);
        reconciliationInterval = undefined;
      }

      await reconciliationPromise;
      await taskReminderWorker.close();
    })();
  }

  return stopPromise;
}
