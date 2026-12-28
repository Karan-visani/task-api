import './instrument';
import { once } from 'node:events';
import { type Server } from 'node:http';
import app from './app';
import prisma from './config/database';
import redis from './config/redis';
import { logger } from './config/logger';
import { taskReminderQueue } from './queues/task-reminder.queue';
import {
  startTaskReminderWorker,
  stopTaskReminderWorker,
} from './workers/task-reminder.worker';

const PORT = Number(process.env.PORT || 4000);

let httpServer: Server | undefined;
let shutdownRequested = false;
let shutdownPromise: Promise<void> | undefined;

function shutdown(signal?: NodeJS.Signals) {
  if (shutdownPromise) return shutdownPromise;

  shutdownRequested = true;
  if (signal) {
    logger.info({ signal }, 'Shutdown signal received');
  }

  shutdownPromise = (async () => {
    let shutdownFailed = false;

    const closeResource = async (
      resource: string,
      close: () => Promise<unknown>,
    ) => {
      try {
        await close();
      } catch (error) {
        shutdownFailed = true;
        logger.error({ err: error, resource }, 'Failed to close resource');
      }
    };

    if (httpServer?.listening) {
      await closeResource(
        'HTTP server',
        () =>
          new Promise<void>((resolve, reject) => {
            httpServer!.close((error) => {
              if (error) {
                reject(error);
              } else {
                resolve();
              }
            });
          }),
      );
    }

    await closeResource('task reminder worker', stopTaskReminderWorker);
    await closeResource('task reminder queue', () => taskReminderQueue.close());

    await closeResource('Redis cache', async () => {
      if (!redis.isOpen) return;

      if (!redis.isReady) {
        redis.destroy();
        return;
      }

      try {
        await redis.quit();
      } catch (error) {
        redis.destroy();
        throw error;
      }
    });

    await closeResource('Prisma client', () => prisma.$disconnect());

    if (shutdownFailed) {
      process.exitCode = 1;
    }

    logger.info('API shutdown complete');
  })();

  return shutdownPromise;
}

const startServer = async () => {
  try {
    await prisma.$connect();
    if (shutdownRequested) return;

    await redis.connect();
    if (shutdownRequested) return;

    await taskReminderQueue.waitUntilReady();
    if (shutdownRequested) return;

    await startTaskReminderWorker();
    if (shutdownRequested) return;

    httpServer = app.listen(PORT, '0.0.0.0');
    await once(httpServer, 'listening');
    if (!shutdownRequested) {
      logger.info(`Server is running on port ${PORT}`);
    }
  } catch (error) {
    if (!shutdownRequested) {
      logger.error({ err: error }, 'Failed to start server');
      process.exitCode = 1;
    }

    await shutdown();
  }
};

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

void startServer();
