import { errorResponse } from '@/lib/api-response';
import { auth } from '@/lib/auth';

export type AuthSessionResult =
  | {
      ok: true;
      user: {
        id: string;
        name: string;
        email: string;
      };
      session: {
        id: string;
        expiresAt: Date;
      };
    }
  | {
      ok: false;
      response: ReturnType<typeof errorResponse>;
    };

/**
 * Validates the Better Auth session from request headers/cookies and enforces expiration.
 */
export async function requireAuthSession(request: Request): Promise<AuthSessionResult> {
  try {
    const result = await auth.api.getSession({
      headers: request.headers,
    });

    if (!result || !result.session || !result.user) {
      return {
        ok: false,
        response: errorResponse(
          'Authentication required. Please log in to continue.',
          401,
          undefined,
          request,
          'UNAUTHORIZED'
        ),
      };
    }

    const expiresAt = new Date(result.session.expiresAt);
    if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
      return {
        ok: false,
        response: errorResponse(
          'Session has expired. Please log in again.',
          401,
          undefined,
          request,
          'SESSION_EXPIRED'
        ),
      };
    }

    return {
      ok: true,
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
      },
      session: {
        id: result.session.id,
        expiresAt,
      },
    };
  } catch (error) {
    console.error('Session verification failed:', error);
    return {
      ok: false,
      response: errorResponse(
        'Authentication check failed.',
        401,
        undefined,
        request,
        'UNAUTHORIZED'
      ),
    };
  }
}
