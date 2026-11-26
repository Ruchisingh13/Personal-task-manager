import { NextResponse } from 'next/server';

const ALLOWED_LOCAL_ORIGINS = new Set([
  'http://localhost:3000',
  'http://localhost:8081',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:8081',
]);

function isAllowedOrigin(origin: string): boolean {
  if (ALLOWED_LOCAL_ORIGINS.has(origin) || origin.startsWith('mobile://')) {
    return true;
  }
  if (process.env.NODE_ENV !== 'production') {
    return /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(
      origin
    );
  }
  return false;
}

export function getCorsHeaders(request?: Request): Record<string, string> {
  const origin = request?.headers.get('origin');
  const headers: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers':
      'Content-Type, Authorization, Cookie, Idempotency-Key, expo-origin, x-skip-oauth-proxy',
  };

  if (origin && isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
  }

  return headers;
}

export function jsonResponse(
  data: unknown,
  status = 200,
  request?: Request
): NextResponse {
  return NextResponse.json(data, { status, headers: getCorsHeaders(request) });
}

export function errorResponse(
  message: string,
  status: number,
  errors?: Record<string, string>,
  request?: Request,
  code?: string
): NextResponse {
  return NextResponse.json(
    {
      error: message,
      ...(code ? { code } : {}),
      ...(errors ? { errors } : {}),
    },
    { status, headers: getCorsHeaders(request) }
  );
}

export function corsOptionsResponse(request?: Request): NextResponse {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request) });
}

export async function parseJsonBody(
  request: Request
): Promise<{ ok: true; data: unknown } | { ok: false }> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}
