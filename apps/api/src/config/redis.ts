import { createClient } from 'redis';
import { logger } from './logger';

const redis = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
});

redis.on('connect', () => {
  logger.info('Connecting to Redis...');
});

redis.on('ready', () => {
  logger.info('Redis connection established');
});

redis.on('error', (error) => {
  logger.error({ err: error }, 'Redis connection error');
});

redis.on('reconnecting', () => {
  logger.warn('Reconnecting to Redis...');
});

export default redis;
