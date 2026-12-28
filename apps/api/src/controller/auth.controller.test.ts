import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Request, Response } from 'express';

vi.mock('../config/database', () => ({
  default: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock('bcrypt', () => ({
  default: {
    compare: vi.fn(),
    hash: vi.fn(),
  },
}));

vi.mock('jsonwebtoken', () => ({
  default: {
    sign: vi.fn(),
  },
}));

import prisma from '../config/database';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { login, signup, logout, getMe } from './auth.controller';

describe('Auth Controller Unit Tests', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  const originalCookieSecure = env.COOKIE_SECURE;

  beforeEach(() => {
    vi.clearAllMocks();

    req = {
      body: {},
    };

    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      cookie: vi.fn().mockReturnThis(),
      clearCookie: vi.fn().mockReturnThis(),
    };
  });

  afterEach(() => {
    env.COOKIE_SECURE = originalCookieSecure;
    vi.unstubAllEnvs();
  });

  describe('login', () => {
    it('should return 401 if user does not exist', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

      req.body = {
        email: 'unknown@example.com',
        password: 'password123',
      };

      await login(req as Request, res as Response);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Invalid email or password',
      });
    });

    it('should return 401 if password is incorrect', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        role: 'user',
        createdAt: null,
      });

      vi.mocked(bcrypt.compare).mockResolvedValue(false as never);

      req.body = {
        email: 'test@example.com',
        password: 'wrong-password',
      };

      await login(req as Request, res as Response);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Invalid email or password',
      });
    });

    it('should login successfully and set authentication cookie', async () => {
      vi.stubEnv('NODE_ENV', 'production');
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        role: 'user',
        createdAt: null,
      });

      vi.mocked(bcrypt.compare).mockResolvedValue(true as never);
      vi.mocked(jwt.sign).mockReturnValue('mock-jwt-token' as never);

      req.body = {
        email: 'test@example.com',
        password: 'password123',
      };

      await login(req as Request, res as Response);

      expect(jwt.sign).toHaveBeenCalled();
      expect(res.cookie).toHaveBeenCalledWith(
        'token',
        'mock-jwt-token',
        expect.objectContaining({
          httpOnly: true,
          secure: true,
          sameSite: 'lax',
          maxAge: 60 * 60 * 1000,
        }),
      );
      expect(jwt.sign).toHaveBeenCalledWith(
        {
          id: 1,
          email: 'test@example.com',
          role: 'user',
        },
        expect.any(String),
        { expiresIn: '1h' },
      );

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Login Successful',
      });
    });

    it('allows local HTTP cookies when explicitly configured in production mode', async () => {
      env.COOKIE_SECURE = false;
      vi.stubEnv('NODE_ENV', 'production');
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        id: 1,
        name: 'Test User',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        role: 'user',
        createdAt: null,
      });
      vi.mocked(bcrypt.compare).mockResolvedValue(true as never);
      vi.mocked(jwt.sign).mockReturnValue('mock-jwt-token' as never);

      req.body = {
        email: 'test@example.com',
        password: 'password123',
      };

      await login(req as Request, res as Response);

      expect(res.cookie).toHaveBeenCalledWith(
        'token',
        'mock-jwt-token',
        expect.objectContaining({
          httpOnly: true,
          secure: false,
          sameSite: 'lax',
        }),
      );
    });
  });

  describe('signup', () => {
    it('should return 409 if email already exists', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        id: 1,
        name: 'Existing User',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        role: 'user',
        createdAt: null,
      });

      req.body = {
        name: 'Test User',
        email: 'test@example.com',
        password: 'password123',
      };

      await signup(req as Request, res as Response);

      expect(res.status).toHaveBeenCalledWith(409);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('should create a new user successfully', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
      vi.mocked(bcrypt.hash).mockResolvedValue('new-hashed-password' as never);

      vi.mocked(prisma.user.create).mockResolvedValue({
        id: 2,
        name: 'New User',
        email: 'new@example.com',
        passwordHash: 'new-hashed-password',
        role: 'user',
        createdAt: null,
      });

      req.body = {
        name: 'New User',
        email: 'new@example.com',
        password: 'password123',
      };

      await signup(req as Request, res as Response);

      expect(bcrypt.hash).toHaveBeenCalledWith('password123', 10);
      expect(prisma.user.create).toHaveBeenCalled();

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Signup successful',
        user: {
          id: 2,
          name: 'New User',
          email: 'new@example.com',
          role: 'user',
        },
      });
    });
  });

  describe('logout', () => {
    it('should clear authentication cookie and return success', async () => {
      await logout(req as Request, res as Response);

      expect(res.clearCookie).toHaveBeenCalledWith(
        'token',
        expect.objectContaining({
          httpOnly: true,
          sameSite: 'lax',
        }),
      );

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Logout successful',
      });
    });
  });

  describe('getMe', () => {
    it('should return the authenticated user', async () => {
      req.user = {
        id: 1,
        name: 'test',
        email: 'test@example.com',
        role: 'user',
      };

      await getMe(req as Request, res as Response);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        user: req.user,
      });
    });
  });
});
