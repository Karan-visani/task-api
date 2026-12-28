import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  workerOn: vi.fn(),
  workerWaitUntilReady: vi.fn(),
  workerClose: vi.fn(),
  reconcileTaskReminders: vi.fn(),
  workerRun: vi.fn(),
}));

vi.mock('bullmq', () => ({
  Worker: class {
    on = mocks.workerOn;
    waitUntilReady = mocks.workerWaitUntilReady;
    run = mocks.workerRun;
    close = mocks.workerClose;
  },
}));

vi.mock('../config/logger', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('../queues/task-reminder.queue', () => ({
  TASK_REMINDER_QUEUE: 'task-reminders',
}));

vi.mock('../services/task-reminder.service', () => ({
  reconcileTaskReminders: mocks.reconcileTaskReminders,
}));

let workerLifecycle: {
  startTaskReminderWorker: () => Promise<void>;
  stopTaskReminderWorker: () => Promise<void>;
};

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  mocks.workerWaitUntilReady.mockResolvedValue(undefined);
  mocks.workerClose.mockResolvedValue(undefined);
  mocks.reconcileTaskReminders.mockResolvedValue(undefined);
  workerLifecycle = await import('./task-reminder.worker.js');
  mocks.workerRun.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('task reminder worker lifecycle', () => {
  it('waits for readiness and closes its interval and worker only once', async () => {
    const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval');

    await workerLifecycle.startTaskReminderWorker();
    await workerLifecycle.stopTaskReminderWorker();
    await workerLifecycle.stopTaskReminderWorker();

    expect(mocks.workerWaitUntilReady).toHaveBeenCalledOnce();
    expect(mocks.reconcileTaskReminders).toHaveBeenCalledOnce();
    expect(clearIntervalSpy).toHaveBeenCalledOnce();
    expect(mocks.workerClose).toHaveBeenCalledOnce();
  });

  it('propagates worker readiness errors for startup handling', async () => {
    const startupError = new Error('Redis unavailable');
    mocks.workerWaitUntilReady.mockRejectedValue(startupError);

    await expect(workerLifecycle.startTaskReminderWorker()).rejects.toBe(
      startupError,
    );
  });
});
