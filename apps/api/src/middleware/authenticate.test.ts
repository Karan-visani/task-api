import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Request, Response, NextFunction } from 'express';

vi.mock('jsonwebtoken', () => ({
  default: {
    verify: vi.fn(),
  },
}));

vi.mock('../config/database', () => ({
  default: {
    user: {
      findUnique: vi.fn(),
    },
  },
}));

import jwt from 'jsonwebtoken';
import prisma from '../config/database';
import { authenticate } from './authenticate';

describe('authenticate middleware edge cases', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    vi.clearAllMocks();

    req = {
      cookies: {
        token: 'mock-token',
      },
    };

    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      clearCookie: vi.fn().mockReturnThis(),
    };

    next = vi.fn();
  });

  it('should reject a token with an invalid payload', async () => {
    vi.mocked(jwt.verify).mockReturnValue('invalid-payload' as never);

    await authenticate(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Invalid token payload',
    });

    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it('should reject a token when the user no longer exists', async () => {
    vi.mocked(jwt.verify).mockReturnValue({
      id: 999,
      email: 'deleted@example.com',
      role: 'user',
    } as never);

    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

    await authenticate(req as Request, res as Response, next);

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 999 },
    });

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'User no longer exists',
    });

    expect(next).not.toHaveBeenCalled();
  });
});
