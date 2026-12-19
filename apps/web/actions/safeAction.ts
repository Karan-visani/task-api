import { z } from 'zod';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ActionResult } from './action-types';
import { ApiError } from '@/lib/api-error';

type SafeActionOptions<TSchema extends z.ZodType, TResult> = {
  schema: TSchema;
  input: unknown;
  handler: (context: {
    input: z.output<TSchema>;
    token: string;
  }) => Promise<TResult>;
};

function mapError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 401:
        return 'Session expired. Please login again.';
      case 403:
        return "You don't have permission to perform this action.";
      case 404:
        return 'Requested resource was not found.';
      case 500:
        return 'Something went wrong. Please try again.';
      default:
        return error.message;
    }
  }

  return 'An unexpected error occurred.';
}

export async function safeAction<TSchema extends z.ZodType, TResult>(
  options: SafeActionOptions<TSchema, TResult>,
): Promise<ActionResult<TResult>> {
  const cookieStore = await cookies();
  const token = cookieStore.get('token');

  if (!token) {
    redirect('/login');
  }

  const validation = options.schema.safeParse(options.input);

  if (!validation.success) {
    return {
      success: false,
      message: 'Invalid input.',
      data: null,
      errors: validation.error.flatten().fieldErrors,
    };
  }

  try {
    const result = await options.handler({
      input: validation.data,
      token: token.value,
    });

    return {
      success: true,
      message: 'Operation completed successfully.',
      data: result,
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect('/login?session=expired');
    }

    const message = mapError(error);

    return {
      success: false,
      message,
      data: null,
      errors: {
        general: [message],
      },
    };
  }
}
