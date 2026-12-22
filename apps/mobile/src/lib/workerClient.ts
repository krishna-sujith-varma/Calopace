/**
 * Cloudflare Worker API client.
 *
 * Reads ONLY the public `EXPO_PUBLIC_WORKER_URL` value (never any secret).
 * If the Worker URL is missing or unreachable, callers receive a clear, friendly
 * error message while offline/manual logging continues working uninterrupted.
 */

export const WORKER_UNAVAILABLE_MESSAGE =
  'The AI service is temporarily unreachable. You can keep logging food, workouts, and steps manually.';

export const WORKER_NOT_CONFIGURED_MESSAGE =
  'Online AI features are not connected in this build yet. Manual logging still works normally.';

export function getWorkerBaseUrl(): string | null {
  const raw = (process.env.EXPO_PUBLIC_WORKER_URL ?? '').trim().replace(/\/+$/, '');
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) return null;
  return raw;
}

export interface WorkerRequestResult<T = unknown> {
  ok: boolean;
  status: number | null;
  data: T | null;
  errorMessage: string | null;
  reason?: 'not_configured' | 'unreachable' | 'http_error';
}

export async function callWorkerJson<T = unknown>(options: {
  path: string;
  method?: 'GET' | 'POST' | 'DELETE';
  accessToken?: string | null;
  body?: unknown;
  fetchImpl?: typeof fetch;
}): Promise<WorkerRequestResult<T>> {
  const baseUrl = getWorkerBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      status: null,
      data: null,
      errorMessage: WORKER_NOT_CONFIGURED_MESSAGE,
      reason: 'not_configured',
    };
  }

  const doFetch = options.fetchImpl ?? fetch;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`;
  }

  try {
    const res = await doFetch(`${baseUrl}${options.path}`, {
      method: options.method ?? 'POST',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    let parsed: unknown = null;
    try {
      parsed = await res.json();
    } catch {
      parsed = null;
    }

    if (!res.ok) {
      const serverMsg =
        parsed &&
        typeof parsed === 'object' &&
        'error' in parsed &&
        typeof parsed.error === 'string'
          ? parsed.error
          : null;
      return {
        ok: false,
        status: res.status,
        data: null,
        errorMessage:
          res.status === 401
            ? 'Please sign in again to continue.'
            : res.status === 403
              ? 'Please enable AI processing consent in Me → Consent Center to use this feature.'
              : res.status === 429
                ? 'Daily/weekly free limit reached. You can keep logging manually anytime.'
                : (serverMsg ?? WORKER_UNAVAILABLE_MESSAGE),
        reason: 'http_error',
      };
    }

    return {
      ok: true,
      status: res.status,
      data: parsed as T,
      errorMessage: null,
    };
  } catch {
    return {
      ok: false,
      status: null,
      data: null,
      errorMessage: WORKER_UNAVAILABLE_MESSAGE,
      reason: 'unreachable',
    };
  }
}

/**
 * Calls DELETE /v1/account on the Worker with the user's access token.
 * NEVER pretends deletion succeeded if the Worker is not configured or unreachable.
 */
export async function requestRemoteAccountDeletion(
  accessToken: string | null | undefined,
  fetchImpl?: typeof fetch,
): Promise<{ deleted: boolean; errorMessage: string | null }> {
  if (!accessToken) {
    return {
      deleted: false,
      errorMessage: 'Please sign in again before deleting your account.',
    };
  }
  const res = await callWorkerJson({
    path: '/v1/account',
    method: 'DELETE',
    accessToken,
    fetchImpl,
  });
  if (!res.ok) {
    return {
      deleted: false,
      errorMessage:
        res.reason === 'not_configured'
          ? 'Account deletion service is not configured yet (EXPO_PUBLIC_WORKER_URL is missing). Your account was NOT deleted.'
          : res.reason === 'unreachable'
            ? 'Could not reach the account deletion service. Your account was NOT deleted. Please check your connection and try again.'
            : (res.errorMessage ??
              'Could not delete your account right now. Your account was NOT deleted.'),
    };
  }
  return { deleted: true, errorMessage: null };
}
