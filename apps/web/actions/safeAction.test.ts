import { cookies } from 'next/headers';
import { z } from 'zod';
import { safeAction } from './safeAction';
import { ApiError } from '@/lib/api-error';

const { mockRedirect } = vi.hoisted(() => ({
  mockRedirect: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: mockRedirect,
}));

const TestSchema = z.object({
  name: z.string().min(3, 'Name must contain at least 3 characters'),
});

const mockGet = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  mockRedirect.mockImplementation((destination: string) => {
    throw new Error(`NEXT_REDIRECT:${destination}`);
  });

  vi.mocked(cookies).mockResolvedValue({
    get: mockGet,
  } as never);

  mockGet.mockReturnValue({ value: 'test-token' });
});

describe('safeAction', () => {
  it('should execute handler with validated input and token', async () => {
    const handler = vi.fn(async ({ input, token }) => ({
      name: input.name,
      token,
    }));

    const result = await safeAction({
      schema: TestSchema,
      input: { name: 'Karan' },
      handler,
    });

    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      name: 'Karan',
      token: 'test-token',
    });
    expect(handler).toHaveBeenCalledOnce();
  });

  it('should return validation errors for invalid input', async () => {
    const handler = vi.fn();

    const result = await safeAction({
      schema: TestSchema,
      input: { name: 'Ka' },
      handler,
    });

    expect(result.success).toBe(false);

    if (result.success) {
      throw new Error('Expected the action to fail.');
    }

    expect(result.message).toBe('Invalid input.');
    expect(result.errors.name).toContain(
      'Name must contain at least 3 characters',
    );
    expect(handler).not.toHaveBeenCalled();
  });

  it('redirects unauthenticated requests to login', async () => {
    mockGet.mockReturnValue(undefined);

    const handler = vi.fn();

    await expect(
      safeAction({
        schema: TestSchema,
        input: { name: 'Karan' },
        handler,
      }),
    ).rejects.toThrow('NEXT_REDIRECT:/login');
    expect(mockRedirect).toHaveBeenCalledWith('/login');
    expect(handler).not.toHaveBeenCalled();
  });

  it('should return a generic error if the handler throws', async () => {
    const handler = vi
      .fn()
      .mockRejectedValue(new Error('Database connection failed'));

    const result = await safeAction({
      schema: TestSchema,
      input: { name: 'Karan' },
      handler,
    });

    expect(result.success).toBe(false);

    if (result.success) {
      throw new Error('Expected the action to fail.');
    }

    expect(result.message).toBe('An unexpected error occurred.');
    expect(result.errors.general).toContain('An unexpected error occurred.');

    expect(result.message).not.toContain('Database connection failed');
  });

  it('redirects to login when the API session has expired', async () => {
    const handler = vi
      .fn()
      .mockRejectedValue(new ApiError('Invalid or expired token', 401));

    await expect(
      safeAction({
        schema: TestSchema,
        input: { name: 'Karan' },
        handler,
      }),
    ).rejects.toThrow('NEXT_REDIRECT:/login?session=expired');

    expect(mockRedirect).toHaveBeenCalledWith('/login?session=expired');
  });

  it.each([
    [403, "You don't have permission to perform this action."],
    [404, 'Requested resource was not found.'],
    [500, 'Something went wrong. Please try again.'],
  ])(
    'should map API error status %i correctly',
    async (status, expectedMessage) => {
      const handler = vi
        .fn()
        .mockRejectedValue(new ApiError('API request failed', status));

      const result = await safeAction({
        schema: TestSchema,
        input: { name: 'Karan' },
        handler,
      });

      expect(result.success).toBe(false);

      if (result.success) {
        throw new Error('Expected the action to fail.');
      }

      expect(result.message).toBe(expectedMessage);
      expect(result.errors.general).toContain(expectedMessage);
    },
  );
});
