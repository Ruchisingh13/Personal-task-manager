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
import { validateUpdateTask } from '@/lib/task-validation';

interface RouteContextParams {
  params: Promise<{ id: string }>;
}

function isNotFoundPrismaError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2025'
  );
}

/**
 * GET /api/tasks/[id]
 * Fetches a single task owned by the authenticated user.
 */
export async function GET(request: NextRequest, { params }: RouteContextParams) {
  const authResult = await requireAuthSession(request);
  if (!authResult.ok) {
    return authResult.response;
  }

  const { id } = await params;

  try {
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) {
      return errorResponse(`Task "${id}" not found.`, 404, undefined, request);
    }
    if (task.userId !== authResult.user.id) {
      return errorResponse(
        'You do not have permission to access this task.',
        403,
        undefined,
        request
      );
    }
    return jsonResponse({ task }, 200, request);
  } catch (error) {
    console.error(`GET /api/tasks/${id} failed:`, error);
    return errorResponse('Failed to fetch task from database.', 500, undefined, request);
  }
}

/**
 * PATCH /api/tasks/[id]
 * Updates a task owned by the authenticated user.
 */
export async function PATCH(request: NextRequest, { params }: RouteContextParams) {
  const authResult = await requireAuthSession(request);
  if (!authResult.ok) {
    return authResult.response;
  }

  const { id } = await params;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) {
    return errorResponse('Invalid JSON payload.', 400, undefined, request);
  }

  const validation = validateUpdateTask(parsed.data);
  if (!validation.ok) {
    return errorResponse('Validation failed.', 400, validation.errors, request);
  }

  try {
    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse(`Task "${id}" not found.`, 404, undefined, request);
    }
    if (existing.userId !== authResult.user.id) {
      return errorResponse(
        'You do not have permission to update this task.',
        403,
        undefined,
        request
      );
    }

    const updated = await prisma.task.update({
      where: { id },
      data: validation.data,
    });

    return jsonResponse({ task: updated }, 200, request);
  } catch (error) {
    if (isNotFoundPrismaError(error)) {
      return errorResponse(`Task "${id}" not found.`, 404, undefined, request);
    }
    console.error(`PATCH /api/tasks/${id} failed:`, error);
    return errorResponse('Failed to update task in database.', 500, undefined, request);
  }
}

/**
 * DELETE /api/tasks/[id]
 * Deletes a task owned by the authenticated user.
 */
export async function DELETE(request: NextRequest, { params }: RouteContextParams) {
  const authResult = await requireAuthSession(request);
  if (!authResult.ok) {
    return authResult.response;
  }

  const { id } = await params;

  try {
    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse(`Task "${id}" not found.`, 404, undefined, request);
    }
    if (existing.userId !== authResult.user.id) {
      return errorResponse(
        'You do not have permission to delete this task.',
        403,
        undefined,
        request
      );
    }

    await prisma.task.delete({ where: { id } });
    return jsonResponse(
      { message: 'Task deleted successfully.', deletedId: id },
      200,
      request
    );
  } catch (error) {
    if (isNotFoundPrismaError(error)) {
      return errorResponse(`Task "${id}" not found.`, 404, undefined, request);
    }
    console.error(`DELETE /api/tasks/${id} failed:`, error);
    return errorResponse('Failed to delete task in database.', 500, undefined, request);
  }
}

export function OPTIONS(request: Request) {
  return corsOptionsResponse(request);
}
