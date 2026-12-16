import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import { errorHandler } from './errorHandler';
import { AppError, ValidationError } from '../errors/appError';
import z from 'zod';

describe('errorHandler middleware', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    req = {};

    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };

    next = vi.fn();
  });

  it('should handle Zod validation errors', () => {
    const schema = z.object({
      title: z.string().min(1),
    });

    const result = schema.safeParse({ title: '' });

    if (result.success) {
      throw new Error('Expected validation to fail');
    }

    const err = result.error;

    errorHandler(err, req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Validation failed',
      errors: [
        {
          field: 'title',
          message: expect.any(String),
        },
      ],
    });
  });

  it('should handle custom ValidationError', () => {
    const err = new ValidationError('Invalid input', [
      { field: 'title', message: 'Title is required' },
    ]);

    errorHandler(err, req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(err.statusCode);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Invalid input',
      errors: [{ field: 'title', message: 'Title is required' }],
    });
  });

  it('should handle other AppError instances', () => {
    const err = new AppError('Task not found', 404);

    errorHandler(err, req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Task not found',
    });
  });

  it('should handle request body too large errors', () => {
    const err = Object.assign(new Error('Payload too large'), {
      type: 'entity.too.large',
    });

    errorHandler(err, req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(413);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Request body is too large',
    });
  });

  it('should handle generic JavaScript errors', () => {
    const err = new Error('Something went wrong');

    errorHandler(err, req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Internal Server Error',
    });
  });

  it('should handle unknown error values', () => {
    const err = 'Unexpected error';

    errorHandler(err, req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Internal Server Error',
    });
  });
});
