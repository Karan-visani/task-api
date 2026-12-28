import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

describe('same-origin API proxy', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.test');
    vi.stubEnv('API_INTERNAL_URL', '');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('forwards the request cookie and preserves the authentication Set-Cookie', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        status: 201,
        headers: {
          'content-type': 'application/json',
          'set-cookie': 'token=signed-token; Path=/; HttpOnly; SameSite=Lax',
          'x-cache': 'HIT',
          'x-response-time': '12.34ms',
        },
      }),
    );

    const request = new NextRequest(
      'https://frontend.example.test/api/v1/auth/login',
      {
        method: 'POST',
        headers: {
          origin: 'https://frontend.example.test',
          'content-type': 'application/json',
          cookie: 'token=existing-token; theme=dark',
        },
        body: JSON.stringify({ email: 'user@example.com', password: 'pass' }),
      },
    );

    const response = await POST(request);
    const [, options] = fetchMock.mock.calls[0] as [URL, RequestInit];

    expect(fetchMock).toHaveBeenCalledWith(
      new URL('https://api.example.test/api/v1/auth/login'),
      expect.any(Object),
    );
    expect(new Headers(options.headers).get('cookie')).toBe(
      'token=existing-token',
    );
    expect(response.status).toBe(201);
    expect(response.headers.get('set-cookie')).toContain('HttpOnly');
    expect(response.headers.get('set-cookie')).toContain('SameSite=Lax');
    expect(response.headers.get('x-cache')).toBe('HIT');
    expect(response.headers.get('x-response-time')).toBe('12.34ms');
  });

  it('uses the runtime internal API URL when configured', async () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api:4000');
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await POST(
      new NextRequest('http://frontend.example.test/api/v1/auth/login', {
        method: 'POST',
        headers: { origin: 'http://frontend.example.test' },
        body: JSON.stringify({ email: 'user@example.com', password: 'pass' }),
      }),
    );

    expect(fetchMock).toHaveBeenCalledWith(
      new URL('http://api:4000/api/v1/auth/login'),
      expect.any(Object),
    );
  });

  it('rejects cross-origin state-changing requests', async () => {
    const request = new NextRequest(
      'https://frontend.example.test/api/v1/auth/logout',
      {
        method: 'POST',
        headers: {
          origin: 'https://attacker.example.test',
        },
      },
    );

    const response = await POST(request);

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns an explicit gateway error when the backend cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    const request = new NextRequest(
      'https://frontend.example.test/api/v1/auth/me',
      {
        method: 'POST',
        headers: { origin: 'https://frontend.example.test' },
      },
    );

    const response = await POST(request);

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toMatchObject({
      message: 'Unable to reach the API server. Please try again.',
    });
  });
});
