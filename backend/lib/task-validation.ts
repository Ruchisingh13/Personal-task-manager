export const TASK_STATUSES = ['PENDING', 'IN_PROGRESS', 'COMPLETED'] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export interface CreateTaskInput {
  title: string;
  description: string | null;
  status: TaskStatus;
  idempotencyKey?: string;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; errors: Record<string, string> };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function normalizeStatus(value: unknown): TaskStatus | null {
  if (typeof value !== 'string') return null;
  const upper = value.trim().toUpperCase();
  return (TASK_STATUSES as readonly string[]).includes(upper)
    ? (upper as TaskStatus)
    : null;
}

export function validateIdempotencyKey(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 128) return null;
  return trimmed;
}

export function validateCreateTask(body: unknown): ValidationResult<CreateTaskInput> {
  if (!isRecord(body)) {
    return { ok: false, errors: { body: 'Request body must be a JSON object.' } };
  }

  const errors: Record<string, string> = {};

  let title = '';
  if (typeof body.title !== 'string') {
    errors.title = 'Title is required and must be a string.';
  } else {
    title = body.title.trim();
    if (title.length < 2 || title.length > 120) {
      errors.title = 'Title must be between 2 and 120 characters.';
    }
  }

  let description: string | null = null;
  if (body.description !== undefined && body.description !== null) {
    if (typeof body.description !== 'string') {
      errors.description = 'Description must be a string or null.';
    } else {
      const trimmed = body.description.trim();
      if (trimmed.length > 1000) {
        errors.description = 'Description cannot exceed 1000 characters.';
      } else {
        description = trimmed.length > 0 ? trimmed : null;
      }
    }
  }

  let status: TaskStatus = 'PENDING';
  if (body.status !== undefined) {
    const normalized = normalizeStatus(body.status);
    if (!normalized) {
      errors.status = 'Status must be one of: PENDING, IN_PROGRESS, COMPLETED.';
    } else {
      status = normalized;
    }
  }

  const validatedKey = validateIdempotencyKey(body.idempotencyKey);
  if (validatedKey === null) {
    errors.idempotencyKey = 'idempotencyKey must be a non-empty string up to 128 characters.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      title,
      description,
      status,
      ...(validatedKey ? { idempotencyKey: validatedKey } : {}),
    },
  };
}

export function validateUpdateTask(body: unknown): ValidationResult<UpdateTaskInput> {
  if (!isRecord(body)) {
    return { ok: false, errors: { body: 'Request body must be a JSON object.' } };
  }

  const errors: Record<string, string> = {};
  const data: UpdateTaskInput = {};
  let hasAtLeastOneField = false;

  if (body.title !== undefined) {
    hasAtLeastOneField = true;
    if (typeof body.title !== 'string') {
      errors.title = 'Title must be a string.';
    } else {
      const trimmed = body.title.trim();
      if (trimmed.length < 2 || trimmed.length > 120) {
        errors.title = 'Title must be between 2 and 120 characters.';
      } else {
        data.title = trimmed;
      }
    }
  }

  if (body.description !== undefined) {
    hasAtLeastOneField = true;
    if (body.description === null) {
      data.description = null;
    } else if (typeof body.description !== 'string') {
      errors.description = 'Description must be a string or null.';
    } else {
      const trimmed = body.description.trim();
      if (trimmed.length > 1000) {
        errors.description = 'Description cannot exceed 1000 characters.';
      } else {
        data.description = trimmed.length > 0 ? trimmed : null;
      }
    }
  }

  if (body.status !== undefined) {
    hasAtLeastOneField = true;
    const normalized = normalizeStatus(body.status);
    if (!normalized) {
      errors.status = 'Status must be one of: PENDING, IN_PROGRESS, COMPLETED.';
    } else {
      data.status = normalized;
    }
  }

  if (!hasAtLeastOneField) {
    errors.body =
      'Provide at least one field to update (title, description, or status).';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, data };
}
