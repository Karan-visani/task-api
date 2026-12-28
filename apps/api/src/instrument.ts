import * as Sentry from '@sentry/node';
import { env } from './config/env';

Sentry.init({
  dsn: env.SENTRY_DSN,
  environment: process.env.NODE_ENV || 'development',
  dataCollection: {
    userInfo: false,
  },
});
