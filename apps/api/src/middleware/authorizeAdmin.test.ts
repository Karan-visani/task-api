import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import { authorizeAdmin } from './authorizeAdmin';

describe('authorizeAdmin middleware', () => {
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

  it('should allow admin users', () => {
    req.user = {
      id: 1,
      name: 'Admin',
      email: 'admin@example.com',
      role: 'admin',
    };

    authorizeAdmin(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });

  it('should deny regular users', () => {
    req.user = {
      id: 2,
      name: 'User',
      email: 'user@example.com',
      role: 'user',
    };

    authorizeAdmin(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Access denied',
    });

    expect(next).not.toHaveBeenCalled();
  });

  it('should deny requests when req.user is undefined', () => {
    authorizeAdmin(req as Request, res as Response, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Access denied',
    });

    expect(next).not.toHaveBeenCalled();
  });
});
