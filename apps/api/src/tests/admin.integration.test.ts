import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../app';

describe('Admin API Integration Tests', () => {
  it('should allow admin users to access admin routes', async () => {
    const agent = request.agent(app);

    await agent.post('/api/v1/auth/login').send({
      email: 'admin@example.com',
      password: 'admin12345',
    });

    const response = await agent.get('/api/v1/admin/test');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      message: 'Admin access granted',
      user: {
        email: 'admin@example.com',
        role: 'admin',
      },
    });
  });

  it('should deny regular users access to admin routes', async () => {
    const agent = request.agent(app);

    await agent.post('/api/v1/auth/login').send({
      email: 'newuser@example.com',
      password: 'password123',
    });

    const response = await agent.get('/api/v1/admin/test');

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({
      success: false,
      message: 'Access denied',
    });
  });

  it('should reject requests without authentication', async () => {
    const response = await request(app).get('/api/v1/admin/test');

    expect(response.status).toBe(401);
  });
});
