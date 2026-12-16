import { describe, it, expect } from 'vitest';
import {
  AppError,
  NotFoundError,
  BadRequestError,
  ValidationError,
} from './appError';

describe('AppError', () => {
  it('should create an AppError with message and status code', () => {
    const error = new AppError('Something went wrong', 500);

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('AppError');
    expect(error.message).toBe('Something went wrong');
    expect(error.statusCode).toBe(500);
  });
});

describe('NotFoundError', () => {
  it('should create a 404 error', () => {
    const error = new NotFoundError('Task not found');

    expect(error).toBeInstanceOf(AppError);
    expect(error.name).toBe('NotFoundError');
    expect(error.statusCode).toBe(404);
    expect(error.message).toBe('Task not found');
  });
});

describe('BadRequestError', () => {
  it('should create a 400 error', () => {
    const error = new BadRequestError('Invalid request');

    expect(error).toBeInstanceOf(AppError);
    expect(error.name).toBe('BadRequestError');
    expect(error.statusCode).toBe(400);
    expect(error.message).toBe('Invalid request');
  });
});

describe('ValidationError', () => {
  it('should use the default message when only errors are provided', () => {
    const errors = [{ field: 'title', message: 'Title is required' }];

    const error = new ValidationError(errors);

    expect(error).toBeInstanceOf(AppError);
    expect(error.name).toBe('ValidationError');
    expect(error.message).toBe('Validation failed');
    expect(error.statusCode).toBe(400);
    expect(error.errors).toEqual(errors);
  });

  it('should use a custom message when provided', () => {
    const errors = [{ field: 'email', message: 'Invalid email' }];

    const error = new ValidationError('Invalid input', errors);

    expect(error.message).toBe('Invalid input');
    expect(error.statusCode).toBe(400);
    expect(error.errors).toEqual(errors);
  });

  it('should use an empty errors array when custom message is provided without errors', () => {
    const error = new ValidationError('Invalid input');

    expect(error.message).toBe('Invalid input');
    expect(error.errors).toEqual([]);
  });
});
