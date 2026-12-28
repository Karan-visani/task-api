import type { Job } from 'bullmq';

import prisma from '../config/database';
import { logger } from '../config/logger';
import type { TaskReminderJobData } from '../queues/task-reminder.queue';
import { sendTaskReminderEmail } from '../services/email.service';

type TaskReminderJob = Pick<Job<TaskReminderJobData>, 'data'>;

export async function processTaskReminder(job: TaskReminderJob) {
  const { taskId, userId, expectedDueDate } = job.data;
  const expectedDueDateTimestamp = Date.parse(expectedDueDate);

  if (!Number.isFinite(expectedDueDateTimestamp)) {
    return { skipped: true, reason: 'INVALID_DUE_DATE' };
  }

  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      userId,
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });

  if (!task) {
    logger.info({ taskId }, 'Skipping reminder for deleted task');
    return { skipped: true, reason: 'TASK_NOT_FOUND' };
  }

  if (task.completed) {
    logger.info({ taskId }, 'Skipping reminder for completed task');
    return { skipped: true, reason: 'TASK_COMPLETED' };
  }

  if (!task.dueDate) {
    logger.info({ taskId }, 'Skipping reminder for task without a deadline');
    return { skipped: true, reason: 'NO_DUE_DATE' };
  }

  if (task.dueDate.getTime() !== expectedDueDateTimestamp) {
    logger.info({ taskId }, 'Skipping reminder for changed task deadline');
    return { skipped: true, reason: 'DUE_DATE_CHANGED' };
  }

  if (task.dueDate.getTime() <= Date.now()) {
    logger.info({ taskId }, 'Skipping reminder for past task deadline');
    return { skipped: true, reason: 'DEADLINE_PASSED' };
  }

  const emailResult = await sendTaskReminderEmail({
    to: task.user.email,
    userName: task.user.name,
    taskTitle: task.title,
    dueDate: task.dueDate,
  });

  logger.info(
    { taskId, emailId: emailResult?.id },
    'Task reminder email accepted by Resend',
  );

  return {
    success: true,
    taskId,
  };
}
