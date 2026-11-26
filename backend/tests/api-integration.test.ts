import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import test, { after, before } from 'node:test';

import { prisma } from '../lib/prisma';

const PORT = 3006;
const BASE_URL = `http://localhost:${PORT}`;
const TRUSTED_ORIGIN = 'http://localhost:3000';

let serverProcess: ChildProcess | null = null;
const createdUserIds: string[] = [];

class CookieJar {
  private cookies = new Map<string, string>();

  updateFromResponse(response: Response) {
    const getSetCookie = (
      response.headers as Headers & { getSetCookie?: () => string[] }
    ).getSetCookie;
    const rawHeaders =
      typeof getSetCookie === 'function'
        ? getSetCookie.call(response.headers)
        : response.headers.get('set-cookie')
          ? [response.headers.get('set-cookie') as string]
          : [];

    for (const header of rawHeaders) {
      const firstPart = header.split(';')[0];
      const eqIndex = firstPart.indexOf('=');
      if (eqIndex > 0) {
        const name = firstPart.slice(0, eqIndex).trim();
        const value = firstPart.slice(eqIndex + 1).trim();
        if (value === '') {
          this.cookies.delete(name);
        } else {
          this.cookies.set(name, value);
        }
      }
    }
  }

  toHeader(): string {
    return Array.from(this.cookies.entries())
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');
  }
}

async function requestJson<T>(
  urlPath: string,
  options: {
    method?: string;
    body?: unknown;
    jar?: CookieJar;
    headers?: Record<string, string>;
  } = {}
): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Origin: TRUSTED_ORIGIN,
    ...(options.headers ?? {}),
  };

  if (options.jar) {
    const cookieHeader = options.jar.toHeader();
    if (cookieHeader) {
      headers.Cookie = cookieHeader;
    }
  }

  const response = await fetch(`${BASE_URL}${urlPath}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (options.jar) {
    options.jar.updateFromResponse(response);
  }

  const data = (await response.json()) as T;
  return { status: response.status, data };
}

async function waitForServerReady() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const res = await fetch(`${BASE_URL}/api/tasks`);
      if (res.status === 401 || res.status === 200) {
        return;
      }
    } catch {
      // Server still booting
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Next.js test server did not become ready on port ${PORT}`);
}

before(async () => {
  const nextBin = path.resolve(process.cwd(), '../node_modules/next/dist/bin/next');
  serverProcess = spawn(process.execPath, [nextBin, 'start', '-p', String(PORT)], {
    cwd: process.cwd(),
    stdio: 'ignore',
  });
  await waitForServerReady();
});

after(async () => {
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill('SIGTERM');
  }

  if (createdUserIds.length > 0) {
    await prisma.task.deleteMany({
      where: { userId: { in: createdUserIds } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } },
    });
  }

  await prisma.$disconnect();
});

test('rejects unauthenticated requests to /api/tasks and /api/session with 401', async () => {
  const tasksRes = await requestJson<{ error: string; code: string }>('/api/tasks');
  assert.equal(tasksRes.status, 401);
  assert.equal(tasksRes.data.code, 'UNAUTHORIZED');

  const sessionRes = await requestJson<{ error: string; code: string }>('/api/session');
  assert.equal(sessionRes.status, 401);
  assert.equal(sessionRes.data.code, 'UNAUTHORIZED');
});

test('supports signup, session retrieval, logout invalidation, login, and session expiration', async () => {
  const jar = new CookieJar();
  const uniqueEmail = `auth_suite_${Date.now()}@example.com`;

  const signup = await requestJson<{ user: { id: string; email: string } }>(
    '/api/auth/sign-up/email',
    {
      method: 'POST',
      jar,
      body: { name: 'Suite User', email: uniqueEmail, password: 'password123' },
    }
  );
  assert.equal(signup.status, 200);
  createdUserIds.push(signup.data.user.id);

  const activeSession = await requestJson<{
    authenticated: boolean;
    user: { id: string };
    session: { id: string; remainingSeconds: number };
  }>('/api/session', { jar });
  assert.equal(activeSession.status, 200);
  assert.equal(activeSession.data.authenticated, true);
  assert.equal(activeSession.data.user.id, signup.data.user.id);
  assert.ok(activeSession.data.session.remainingSeconds > 0);

  const logout = await requestJson<{ success: boolean }>('/api/auth/sign-out', {
    method: 'POST',
    jar,
    body: {},
  });
  assert.equal(logout.status, 200);
  assert.equal(logout.data.success, true);

  const afterLogout = await requestJson<{ code: string }>('/api/session', { jar });
  assert.equal(afterLogout.status, 401);

  const login = await requestJson<{ user: { id: string } }>('/api/auth/sign-in/email', {
    method: 'POST',
    jar,
    body: { email: uniqueEmail, password: 'password123' },
  });
  assert.equal(login.status, 200);
  assert.equal(login.data.user.id, signup.data.user.id);

  const loginSession = await requestJson<{
    session: { id: string };
  }>('/api/session', { jar });
  assert.equal(loginSession.status, 200);

  // Force session expiration in PostgreSQL and verify immediate 401 rejection
  await prisma.session.update({
    where: { id: loginSession.data.session.id },
    data: { expiresAt: new Date(Date.now() - 60_000) },
  });

  const expiredCheck = await requestJson<{ code: string }>('/api/tasks', { jar });
  assert.equal(expiredCheck.status, 401);
});

test('enforces user-specific task authorization and idempotency-key deduplication', async () => {
  const ts = Date.now();
  const jarA = new CookieJar();
  const jarB = new CookieJar();

  const userA = await requestJson<{ user: { id: string } }>('/api/auth/sign-up/email', {
    method: 'POST',
    jar: jarA,
    body: { name: 'Alice', email: `alice_${ts}@example.com`, password: 'password123' },
  });
  const userB = await requestJson<{ user: { id: string } }>('/api/auth/sign-up/email', {
    method: 'POST',
    jar: jarB,
    body: { name: 'Bob', email: `bob_${ts}@example.com`, password: 'password123' },
  });

  createdUserIds.push(userA.data.user.id, userB.data.user.id);

  // Concurrent duplicate POSTs with the same Idempotency-Key should only create 1 row
  const idemKey = `idem-concurrent-${ts}`;
  const [res1, res2] = await Promise.all([
    requestJson<{ task: { id: string; userId: string }; deduplicated: boolean }>(
      '/api/tasks',
      {
        method: 'POST',
        jar: jarA,
        headers: { 'Idempotency-Key': idemKey },
        body: { title: 'Alice private task', description: 'Top secret', status: 'PENDING' },
      }
    ),
    requestJson<{ task: { id: string; userId: string }; deduplicated: boolean }>(
      '/api/tasks',
      {
        method: 'POST',
        jar: jarA,
        headers: { 'Idempotency-Key': idemKey },
        body: { title: 'Alice private task', description: 'Top secret', status: 'PENDING' },
      }
    ),
  ]);

  assert.ok(res1.status === 201 || res1.status === 200);
  assert.ok(res2.status === 201 || res2.status === 200);
  assert.equal(res1.data.task.id, res2.data.task.id);
  assert.equal(res1.data.task.userId, userA.data.user.id);

  const listA = await requestJson<{ count: number }>('/api/tasks', { jar: jarA });
  assert.equal(listA.status, 200);
  assert.equal(listA.data.count, 1);

  // User B cannot list, view, update, or delete Alice's task
  const listB = await requestJson<{ count: number }>('/api/tasks', { jar: jarB });
  assert.equal(listB.status, 200);
  assert.equal(listB.data.count, 0);

  const taskIdA = res1.data.task.id;
  const getB = await requestJson('/api/tasks/' + taskIdA, { jar: jarB });
  assert.equal(getB.status, 403);

  const patchB = await requestJson('/api/tasks/' + taskIdA, {
    method: 'PATCH',
    jar: jarB,
    body: { title: 'Tampered title' },
  });
  assert.equal(patchB.status, 403);

  const deleteB = await requestJson('/api/tasks/' + taskIdA, {
    method: 'DELETE',
    jar: jarB,
  });
  assert.equal(deleteB.status, 403);

  // Same idempotency key for a different user is allowed independently
  const createB = await requestJson<{ task: { id: string; userId: string } }>(
    '/api/tasks',
    {
      method: 'POST',
      jar: jarB,
      headers: { 'Idempotency-Key': idemKey },
      body: { title: 'Bob own task', status: 'IN_PROGRESS' },
    }
  );
  assert.equal(createB.status, 201);
  assert.notEqual(createB.data.task.id, taskIdA);
  assert.equal(createB.data.task.userId, userB.data.user.id);

  // Validation and 404 checks
  const invalidTask = await requestJson('/api/tasks', {
    method: 'POST',
    jar: jarA,
    body: { title: 'x' },
  });
  assert.equal(invalidTask.status, 400);

  const missingTask = await requestJson('/api/tasks/nonexistent-id-999', {
    method: 'PATCH',
    jar: jarA,
    body: { status: 'COMPLETED' },
  });
  assert.equal(missingTask.status, 404);
});
