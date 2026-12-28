import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(1, 'JWT_SECRET is required'),
  FRONTEND_URL: z
    .string()
    .transform((value) => value.split(',').map((origin) => origin.trim()))
    .pipe(z.array(z.url('FRONTEND_URL entries must be valid URLs')).min(1)),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
  SENTRY_DSN: z.url('SENTRY_DSN must be a valid URL').optional(),

  RESEND_API_KEY: z.string().min(1).optional(),

  EMAIL_FROM: z.string().email().optional(),
});

export const env = envSchema.parse(process.env);

export const isCookieSecure = () =>
  env.COOKIE_SECURE ?? process.env.NODE_ENV === 'production';
