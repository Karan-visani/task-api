import { Resend } from 'resend';
import { env } from './env';

let resendClient: Resend | undefined;

export function getResendClient() {
  if (!env.RESEND_API_KEY) {
    throw new Error('RESEND_API_KEY is missing');
  }

  resendClient ??= new Resend(env.RESEND_API_KEY);
  return resendClient;
}
