import { NextRequest, NextResponse } from 'next/server';

async function proxyRequest(request: NextRequest) {
  const origin = request.headers.get('origin');
  const forwardedHost = request.headers
    .get('x-forwarded-host')
    ?.split(',')[0]
    ?.trim();
  const host = forwardedHost || request.headers.get('host');
  const forwardedProtocol = request.headers
    .get('x-forwarded-proto')
    ?.split(',')[0]
    ?.trim();
  const protocol = forwardedProtocol
    ? `${forwardedProtocol.replace(/:$/, '')}:`
    : request.nextUrl.protocol;
  const expectedOrigin = host ? `${protocol}//${host}` : request.nextUrl.origin;

  if (
    request.method !== 'GET' &&
    request.method !== 'HEAD' &&
    origin !== expectedOrigin
  ) {
    return NextResponse.json(
      { success: false, message: 'Invalid request origin' },
      { status: 403 },
    );
  }

  const apiUrl =
    process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) {
    return NextResponse.json(
      { success: false, message: 'The API server is not configured.' },
      { status: 500 },
    );
  }

  const targetUrl = new URL(
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
    apiUrl,
  );
  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  const accept = request.headers.get('accept');
  const token = request.cookies.get('token')?.value;

  if (contentType) headers.set('content-type', contentType);
  if (accept) headers.set('accept', accept);
  if (token) headers.set('cookie', `token=${token}`);

  let upstream: Response;
  try {
    const requestOptions: RequestInit = {
      method: request.method,
      headers,
      cache: 'no-store',
      redirect: 'manual',
    };

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      requestOptions.body = await request.arrayBuffer();
    }

    upstream = await fetch(targetUrl, requestOptions);
  } catch (error) {
    if (error instanceof TypeError) {
      return NextResponse.json(
        {
          success: false,
          message: 'Unable to reach the API server. Please try again.',
        },
        { status: 502 },
      );
    }

    throw error;
  }

  const responseHeaders = new Headers();
  const responseContentType = upstream.headers.get('content-type');
  const setCookie = upstream.headers.get('set-cookie');
  const cacheStatus = upstream.headers.get('x-cache');
  const responseTime = upstream.headers.get('x-response-time');

  if (responseContentType) {
    responseHeaders.set('content-type', responseContentType);
  }
  if (setCookie) {
    responseHeaders.set('set-cookie', setCookie);
  }
  if (cacheStatus) {
    responseHeaders.set('x-cache', cacheStatus);
  }
  if (responseTime) {
    responseHeaders.set('x-response-time', responseTime);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
