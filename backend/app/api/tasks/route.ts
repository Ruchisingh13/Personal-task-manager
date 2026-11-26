import type { NextRequest } from 'next/server';

import {
  corsOptionsResponse,
  errorResponse,
  jsonResponse,
  parseJsonBody,
} from '@/lib/api-response';
import { requireAuthSession } from '@/lib/auth-session';
import { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import {
  normalizeStatus,
  validateCreateTask,
  validateIdempotencyKey,
  type TaskStatus,
} from '@/lib/task-validation';

/**
 * GET /api/tasks
 * Returns tasks belonging to the authenticated user, optionally filtered by ?status=PENDING|IN_PROGRESS|COMPLETED.
 */
export async function GET(request: NextRequest) {
  const authResult = await requireAuthSession(request);
  if (!authResult.ok) {
    return authResult.response;
  }

  const statusParam = request.nextUrl.searchParams.get('status');

  let status: TaskStatus | undefined;
  if (statusParam !== null) {
    const normalized = normalizeStatus(statusParam);
    if (!normalized) {
      return errorResponse(
        'Invalid query parameter.',
        400,
        { status: 'status must be one of: PENDING, IN_PROGRESS, COMPLETED.' },
        request
      );
    }
    status = normalized;
  }

  try {
    const tasks = await prisma.task.findMany({
      where: {
        userId: authResult.user.id,
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    return jsonResponse({ tasks, count: tasks.length }, 200, request);
  } catch (error) {
    console.error('GET /api/tasks failed:', error);
    return errorResponse('Failed to fetch tasks from database.', 500, undefined, request);
  }
}

/**
 * POST /api/tasks
 * Creates a new task owned by the authenticated user with idempotency-key duplicate prevention.
 */
export async function POST(request: NextRequest) {
  const authResult = await requireAuthSession(request);
  if (!authResult.ok) {
    return authResult.response;
  }

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) {
    return errorResponse('Invalid JSON payload.', 400, undefined, request);
  }

  const headerKeyRaw = request.headers.get('idempotency-key');
  const headerKey = headerKeyRaw !== null ? validateIdempotencyKey(headerKeyRaw) : undefined;
  if (headerKey === null) {
    return errorResponse(
      'Validation failed.',
      400,
      { idempotencyKey: 'Idempotency-Key header must be a non-empty string up to 128 characters.' },
      request
    );
  }

  const validation = validateCreateTask(parsed.data);
  if (!validation.ok) {
    return errorResponse('Validation failed.', 400, validation.errors, request);
  }

  const idempotencyKey = headerKey ?? validation.data.idempotencyKey;
  const userId = authResult.user.id;

  try {
    if (idempotencyKey) {
      const existing = await prisma.task.findUnique({
        where: {
          userId_idempotencyKey: { userId, idempotencyKey },
        },
      });
      if (existing) {
        return jsonResponse({ task: existing, deduplicated: true }, 200, request);
      }
    }

    const task = await prisma.task.create({
      data: {
        title: validation.data.title,
        description: validation.data.description,
        status: validation.data.status,
        userId,
        ...(idempotencyKey ? { idempotencyKey } : {}),
      },
    });

    return jsonResponse({ task, deduplicated: false }, 201, request);
  } catch (error) {
    if (
      idempotencyKey &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const existing = await prisma.task.findUnique({
        where: {
          userId_idempotencyKey: { userId, idempotencyKey },
        },
      });
      if (existing) {
        return jsonResponse({ task: existing, deduplicated: true }, 200, request);
      }
    }

    console.error('POST /api/tasks failed:', error);
    return errorResponse('Failed to create task in database.', 500, undefined, request);
  }
}

export function OPTIONS(request: Request) {
  return corsOptionsResponse(request);
}
