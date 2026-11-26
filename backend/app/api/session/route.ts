import { corsOptionsResponse, jsonResponse } from '@/lib/api-response';
import { requireAuthSession } from '@/lib/auth-session';

/**
 * GET /api/session
 * Returns current authenticated user and session expiration details, or 401 if missing/expired.
 */
export async function GET(request: Request) {
  const authResult = await requireAuthSession(request);
  if (!authResult.ok) {
    return authResult.response;
  }

  const remainingSeconds = Math.max(
    0,
    Math.floor((authResult.session.expiresAt.getTime() - Date.now()) / 1000)
  );

  return jsonResponse(
    {
      authenticated: true,
      user: authResult.user,
      session: {
        id: authResult.session.id,
        expiresAt: authResult.session.expiresAt.toISOString(),
        remainingSeconds,
      },
    },
    200,
    request
  );
}

export function OPTIONS(request: Request) {
  return corsOptionsResponse(request);
}
