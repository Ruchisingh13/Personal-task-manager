import { toNextJsHandler } from 'better-auth/next-js';
import { NextResponse } from 'next/server';

import { corsOptionsResponse, getCorsHeaders } from '@/lib/api-response';
import { auth } from '@/lib/auth';

const handler = toNextJsHandler(auth);

async function withCors(
  request: Request,
  fn: (req: Request) => Promise<Response>
): Promise<Response> {
  const response = await fn(request);
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(getCorsHeaders(request))) {
    headers.set(key, value);
  }
  return new NextResponse(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function GET(request: Request) {
  return withCors(request, handler.GET);
}

export async function POST(request: Request) {
  return withCors(request, handler.POST);
}

export function OPTIONS(request: Request) {
  return corsOptionsResponse(request);
}
