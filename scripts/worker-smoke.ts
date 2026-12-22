/**
 * Worker smoke test script.
 *
 * Reads WORKER_URL and either (TEST_EMAIL + TEST_PASSWORD + SUPABASE_URL + SUPABASE_ANON_KEY)
 * or TEST_USER_JWT from environment variables. NEVER prints passwords, tokens, keys, or request bodies.
 * Exits non-zero on any failed assertion.
 *
 * Usage (PowerShell):
 *   $env:WORKER_URL = "https://calopace-api-dev.<subdomain>.workers.dev"
 *   $env:SUPABASE_URL = "https://<project>.supabase.co"
 *   $env:SUPABASE_ANON_KEY = "<public anon key>"
 *   $env:TEST_EMAIL = "test-user@example.com"
 *   $env:TEST_PASSWORD = "<test user password>"
 *   pnpm tsx scripts/worker-smoke.ts
 */

const WORKER_URL = (process.env.WORKER_URL ?? '').trim().replace(/\/+$/, '');
const SUPABASE_URL = (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY ?? '').trim();
const TEST_EMAIL = (process.env.TEST_EMAIL ?? '').trim();
const TEST_PASSWORD = process.env.TEST_PASSWORD ?? '';
let TEST_USER_JWT = (process.env.TEST_USER_JWT ?? '').trim();
const CHECK_CONSENT_WITHDRAWN = process.env.SMOKE_CHECK_CONSENT_WITHDRAWN === '1';
const CHECK_QUOTA = process.env.SMOKE_CHECK_QUOTA === '1';

if (!WORKER_URL) {
  console.error('FAIL: WORKER_URL environment variable is required.');
  process.exit(1);
}

let failures = 0;

function pass(label: string, detail?: string) {
  console.log(`PASS: ${label}${detail ? ` (${detail})` : ''}`);
}

function fail(label: string, detail: string) {
  failures += 1;
  console.error(`FAIL: ${label} — ${detail}`);
}

async function signInWithTestCredentials(): Promise<string | null> {
  if (!TEST_EMAIL || !TEST_PASSWORD) return null;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    fail(
      'Test user sign-in',
      'SUPABASE_URL and SUPABASE_ANON_KEY are required when using TEST_EMAIL/TEST_PASSWORD',
    );
    return null;
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
    });
    if (!res.ok) {
      fail('Test user sign-in', `HTTP ${res.status} (credentials not printed)`);
      return null;
    }
    const json = (await res.json()) as { access_token?: string };
    if (!json.access_token) {
      fail('Test user sign-in', 'response missing access_token');
      return null;
    }
    pass('Signed in with TEST_EMAIL / TEST_PASSWORD to obtain token');
    return json.access_token;
  } catch (err) {
    fail('Test user sign-in', err instanceof Error ? err.message : 'network error');
    return null;
  }
}

async function run() {
  if (!TEST_USER_JWT && TEST_EMAIL && TEST_PASSWORD) {
    TEST_USER_JWT = (await signInWithTestCredentials()) ?? '';
  }
  // 1. /health -> 200 OK
  try {
    const res = await fetch(`${WORKER_URL}/health`);
    if (res.status === 200) {
      pass('/health returns 200');
    } else {
      fail('/health', `expected 200, got ${res.status}`);
    }
  } catch (err) {
    fail('/health', err instanceof Error ? err.message : 'network error');
  }

  // 2. /v1/coach without token -> 401
  try {
    const res = await fetch(`${WORKER_URL}/v1/coach`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'ping' }),
    });
    if (res.status === 401) {
      pass('POST /v1/coach without token returns 401');
    } else {
      fail('POST /v1/coach without token', `expected 401, got ${res.status}`);
    }
  } catch (err) {
    fail('POST /v1/coach without token', err instanceof Error ? err.message : 'network error');
  }

  // 3. /v1/coach with public anon key -> 401
  if (SUPABASE_ANON_KEY) {
    try {
      const res = await fetch(`${WORKER_URL}/v1/coach`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ message: 'ping' }),
      });
      if (res.status === 401) {
        pass('POST /v1/coach with anon key returns 401');
      } else {
        fail('POST /v1/coach with anon key', `expected 401, got ${res.status}`);
      }
    } catch (err) {
      fail('POST /v1/coach with anon key', err instanceof Error ? err.message : 'network error');
    }
  } else {
    console.log('SKIP: SUPABASE_ANON_KEY not set (skipping anon-key 401 check)');
  }

  if (!TEST_USER_JWT) {
    console.log('SKIP: TEST_USER_JWT not set (skipping authenticated 400/403/429 checks)');
  } else {
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${TEST_USER_JWT}`,
    };

    // 4. Bad body / invalid image on /v1/scan -> 400
    try {
      const res = await fetch(`${WORKER_URL}/v1/scan`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ imageBase64: 'not-a-valid-image' }),
      });
      const text = await res.text();
      if (res.status === 400) {
        pass('POST /v1/scan with bad image returns 400');
      } else if (res.status === 403 && CHECK_CONSENT_WITHDRAWN) {
        pass('POST /v1/scan blocked with 403 (consent withdrawn)');
      } else {
        fail('POST /v1/scan with bad image', `expected 400, got ${res.status}`);
      }
      if (text.includes('not-a-valid-image')) {
        fail('Response body hygiene', 'Worker echoed raw invalid image string back in response');
      } else {
        pass('Worker error response does not echo raw request body');
      }
    } catch (err) {
      fail('POST /v1/scan with bad image', err instanceof Error ? err.message : 'network error');
    }

    // 5. Consent withdrawn -> 403
    if (CHECK_CONSENT_WITHDRAWN) {
      try {
        const res = await fetch(`${WORKER_URL}/v1/coach`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ message: 'hello' }),
        });
        if (res.status === 403) {
          pass('POST /v1/coach with ai_processing consent withdrawn returns 403');
        } else {
          fail('Consent withdrawn check', `expected 403, got ${res.status}`);
        }
      } catch (err) {
        fail('Consent withdrawn check', err instanceof Error ? err.message : 'network error');
      }
    } else {
      console.log(
        'SKIP: SMOKE_CHECK_CONSENT_WITHDRAWN!=1 (set to 1 with a consent-withdrawn test user)',
      );
    }

    // 6. Over quota -> 429
    if (CHECK_QUOTA) {
      let hit429 = false;
      for (let i = 0; i < 8; i += 1) {
        const res = await fetch(`${WORKER_URL}/v1/coach`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ message: `quota probe ${i}` }),
        });
        if (res.status === 429) {
          hit429 = true;
          pass('POST /v1/coach enforces quota and returns 429', `attempt ${i + 1}`);
          break;
        }
      }
      if (!hit429) {
        fail('Quota check', 'did not observe 429 within 8 requests');
      }
    } else {
      console.log('SKIP: SMOKE_CHECK_QUOTA!=1 (set to 1 to probe 429 quota limit)');
    }
  }

  console.log(
    'NOTE: Also run `npx wrangler tail --env dev` in workers/api and confirm logs contain only method/path/status/durationMs/timestamp (no request bodies or health data).',
  );

  if (failures > 0) {
    console.error(`Smoke test finished with ${failures} failure(s).`);
    process.exit(1);
  }
  console.log('Smoke test PASSED.');
}

void run();
