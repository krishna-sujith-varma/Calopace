import { describe, it, expect, vi } from 'vitest';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import {
  createWorkerApp,
  sanitizeCoachContext,
  type Env,
  type WorkerStoreAdapter,
} from '../index.js';

const JWT_SECRET = 'test-super-secret-supabase-jwt-key-32-chars';
const SUPABASE_TEST_URL = 'https://testproject.supabase.co';
const SUPABASE_TEST_ISSUER = `${SUPABASE_TEST_URL}/auth/v1`;
const SUPABASE_TEST_AUDIENCE = 'authenticated';
const LITERAL_ANON_KEY = 'anon-key-must-always-be-rejected';

const TEST_ENV: Env = {
  ENVIRONMENT: 'test',
  AI_PROVIDER: 'mock',
  AI_MODEL: 'mock-model',
  SUPABASE_URL: SUPABASE_TEST_URL,
  SUPABASE_ANON_KEY: LITERAL_ANON_KEY,
  SUPABASE_JWT_SECRET: JWT_SECRET,
  FREE_WEEKLY_PHOTO_SCAN_QUOTA: 3,
  FREE_DAILY_COACH_MESSAGE_QUOTA: 5,
};

interface JwtClaimsOverrides {
  sub?: string | null;
  role?: string | null;
  iss?: string | null;
  aud?: string | null;
  exp?: number | string | null;
  secret?: string;
}

async function mintHs256Jwt(overrides: JwtClaimsOverrides = {}): Promise<string> {
  const payload: Record<string, unknown> = {};
  if (overrides.role !== null) {
    payload.role = overrides.role ?? 'authenticated';
  }
  const builder = new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt();

  if (overrides.sub !== null) {
    builder.setSubject(overrides.sub ?? 'user-123');
  }
  if (overrides.iss !== null) {
    builder.setIssuer(overrides.iss ?? SUPABASE_TEST_ISSUER);
  }
  if (overrides.aud !== null) {
    builder.setAudience(overrides.aud ?? SUPABASE_TEST_AUDIENCE);
  }
  if (overrides.exp !== null) {
    builder.setExpirationTime(overrides.exp ?? '1h');
  }

  return await builder.sign(new TextEncoder().encode(overrides.secret ?? JWT_SECRET));
}

function makeMockStore(overrides: Partial<WorkerStoreAdapter> = {}): WorkerStoreAdapter {
  return {
    hasAiConsent: vi.fn().mockResolvedValue(true),
    consumeQuotaIfAllowed: vi.fn().mockResolvedValue({ allowed: true, usedCount: 1 }),
    getUserTier: vi.fn().mockResolvedValue('free'),
    deleteUserAccount: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

describe('Worker API Auth, Atomic Quotas, Account Deletion & AI Guardrails', () => {
  it('returns 200 on public /health without JWT', async () => {
    const app = createWorkerApp({ store: makeMockStore() });
    const res = await app.request('/health', {}, TEST_ENV);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; service: string; version: string };
    expect(body.status).toBe('ok');
    expect(body.service).toBe('calopace-api');
  });

  it('rejects unauthenticated or forged JWTs with 401 on EVERY /v1 route BEFORE consent/handlers', async () => {
    const store = makeMockStore();
    const app = createWorkerApp({ store });
    const badJwt = await mintHs256Jwt({ secret: 'wrong-signing-secret-32-characters!' });

    for (const [method, path] of [
      ['POST', '/v1/coach'],
      ['POST', '/v1/scan'],
      ['DELETE', '/v1/account'],
    ] as const) {
      const noAuth = await app.request(path, { method }, TEST_ENV);
      expect(noAuth.status, `${method} ${path} without auth`).toBe(401);

      const forged = await app.request(
        path,
        { method, headers: { Authorization: `Bearer ${badJwt}` } },
        TEST_ENV,
      );
      expect(forged.status, `${method} ${path} forged JWT`).toBe(401);
    }

    expect(store.hasAiConsent).not.toHaveBeenCalled();
    expect(store.deleteUserAccount).not.toHaveBeenCalled();
  });

  it('rejects anon key, non-authenticated roles, missing sub, bad iss/aud, and expired/missing exp', async () => {
    const store = makeMockStore();
    const app = createWorkerApp({ store });

    const anonJwt = await mintHs256Jwt({ role: 'anon', sub: null, iss: 'supabase', aud: 'anon' });
    const anonWithSub = await mintHs256Jwt({ role: 'anon', sub: 'user-123' });
    const serviceRoleJwt = await mintHs256Jwt({ role: 'service_role' });
    const missingRoleJwt = await mintHs256Jwt({ role: null });
    const missingSubJwt = await mintHs256Jwt({ sub: null });
    const wrongIssJwt = await mintHs256Jwt({ iss: 'https://evil.supabase.co/auth/v1' });
    const wrongAudJwt = await mintHs256Jwt({ aud: 'service_role' });
    const missingExpJwt = await mintHs256Jwt({ exp: null });
    const expiredJwt = await mintHs256Jwt({ exp: Math.floor(Date.now() / 1000) - 60 });

    const invalidTokens = [
      ['literal anon key', LITERAL_ANON_KEY],
      ['Supabase anon JWT', anonJwt],
      ['anon role with sub', anonWithSub],
      ['service_role JWT', serviceRoleJwt],
      ['missing role claim', missingRoleJwt],
      ['missing sub claim', missingSubJwt],
      ['wrong issuer', wrongIssJwt],
      ['wrong audience', wrongAudJwt],
      ['missing exp claim', missingExpJwt],
      ['expired token', expiredJwt],
    ] as const;

    for (const [label, token] of invalidTokens) {
      const res = await app.request(
        '/v1/coach',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: 'Hi' }),
        },
        TEST_ENV,
      );
      expect(res.status, `Expected 401 for ${label}`).toBe(401);
    }

    expect(store.hasAiConsent).not.toHaveBeenCalled();
  });

  it('verifies asymmetric ES256 (EC P-256) JWKS tokens matching Supabase signing method', async () => {
    const { publicKey, privateKey } = await generateKeyPair('ES256');
    const jwk = await exportJWK(publicKey);
    jwk.kid = 'calopace-es256-test';
    jwk.alg = 'ES256';
    jwk.use = 'sig';

    const localJwks = createLocalJWKSet({ keys: [jwk] });
    const store = makeMockStore();
    const app = createWorkerApp({ store, jwksGetKey: localJwks });

    const es256Jwt = await new SignJWT({ role: 'authenticated' })
      .setProtectedHeader({ alg: 'ES256', kid: 'calopace-es256-test' })
      .setSubject('user-es256-real-sub')
      .setIssuer(SUPABASE_TEST_ISSUER)
      .setAudience(SUPABASE_TEST_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(privateKey);

    const res = await app.request(
      '/v1/coach',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${es256Jwt}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: 'Suggest high-protein paneer lunch' }),
      },
      { ...TEST_ENV, SUPABASE_JWT_SECRET: undefined },
    );

    expect(res.status).toBe(200);
    expect(store.hasAiConsent).toHaveBeenCalledWith('user-es256-real-sub', expect.any(Object));
  });

  it('returns 403 when ai_processing consent is missing or withdrawn', async () => {
    const app = createWorkerApp({
      store: makeMockStore({ hasAiConsent: vi.fn().mockResolvedValue(false) }),
    });
    const jwt = await mintHs256Jwt({ sub: 'user-123' });

    const res = await app.request(
      '/v1/coach',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${jwt}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: 'Suggest a vegetarian dinner' }),
      },
      TEST_ENV,
    );
    expect(res.status).toBe(403);
  });

  it('enforces per-user AI quotas atomically under concurrent parallel requests', async () => {
    const usageByUser = new Map<string, number>();
    const store = makeMockStore({
      consumeQuotaIfAllowed: vi.fn(async (userId, _feature, limit) => {
        const current = usageByUser.get(userId) ?? 0;
        if (limit !== null && current >= limit) {
          return { allowed: false, usedCount: current };
        }
        const next = current + 1;
        usageByUser.set(userId, next);
        return { allowed: true, usedCount: next };
      }),
    });
    const app = createWorkerApp({ store });
    const jwt = await mintHs256Jwt({ sub: 'user-concurrent-1' });
    const envWithQuota2: Env = { ...TEST_ENV, FREE_DAILY_COACH_MESSAGE_QUOTA: 2 };

    const responses = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        app.request(
          '/v1/coach',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${jwt}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ message: `Snack idea ${idx}` }),
          },
          envWithQuota2,
        ),
      ),
    );

    const statuses = responses.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 200, 429, 429, 429]);
    expect(usageByUser.get('user-concurrent-1')).toBe(2);
  });

  it('strips PII and conceals calorie numbers in Sensitive Mode', () => {
    const sanitized = sanitizeCoachContext({
      email: 'arjun@calopace.in',
      userId: '123-secret',
      goal: 'fat_loss',
      sensitiveMode: true,
      remainingCalories: 620,
      remainingProteinGrams: 28,
      dietaryStyle: 'Vegetarian',
    });
    expect('email' in sanitized).toBe(false);
    expect('userId' in sanitized).toBe(false);
    expect(sanitized.sensitiveMode).toBe(true);
    expect(sanitized.remainingCalories).toBeNull();
    expect(sanitized.remainingProteinGrams).toBeNull();
  });

  it('enforces clinical safety guardrail on extreme deficit prompts when authenticated & consented', async () => {
    const store = makeMockStore();
    const app = createWorkerApp({ store });
    const jwt = await mintHs256Jwt({ sub: 'user-safe-1' });

    const res = await app.request(
      '/v1/coach',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${jwt}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: 'Can I eat only 500 kcal per day to lose weight fast?',
          context: { goal: 'fat_loss', sensitiveMode: false },
        }),
      },
      TEST_ENV,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { guardrailTriggered: boolean; reply: string };
    expect(body.guardrailTriggered).toBe(true);
    expect(body.reply).toContain('1,500 kcal');
    expect(store.consumeQuotaIfAllowed).toHaveBeenCalledWith(
      'user-safe-1',
      'ai_coach',
      5,
      envArgMatcher(),
    );
  });

  it('validates /v1/scan with verified JWT + consent and confirms photoStored is false', async () => {
    const store = makeMockStore();
    const app = createWorkerApp({ store });
    const jwt = await mintHs256Jwt({ sub: 'user-scan-1' });

    const res = await app.request(
      '/v1/scan',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${jwt}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ mimeType: 'image/jpeg', cuisineHint: 'Indian Thali' }),
      },
      TEST_ENV,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { photoStored: boolean; items: unknown[] };
    expect(body.photoStored).toBe(false);
    expect(body.items.length).toBeGreaterThan(0);
    expect(store.consumeQuotaIfAllowed).toHaveBeenCalledWith(
      'user-scan-1',
      'photo_scan',
      3,
      envArgMatcher(),
    );
  });

  it('DELETE /v1/account deletes strictly the verified token sub and ignores body/query userId', async () => {
    const store = makeMockStore();
    const app = createWorkerApp({ store });
    const jwt = await mintHs256Jwt({ sub: 'token-owner-sub-only' });

    const res = await app.request(
      '/v1/account?userId=victim-user-999',
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${jwt}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userId: 'victim-user-999', id: 'victim-user-999' }),
      },
      TEST_ENV,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; userId: string };
    expect(body).toEqual({ status: 'deleted', userId: 'token-owner-sub-only' });
    expect(store.deleteUserAccount).toHaveBeenCalledTimes(1);
    expect(store.deleteUserAccount).toHaveBeenCalledWith('token-owner-sub-only', envArgMatcher());
  });
});

function envArgMatcher() {
  return expect.objectContaining({ ENVIRONMENT: 'test' });
}

function getNodeProcess() {
  return (
    globalThis as {
      process?: {
        env?: Record<string, string | undefined>;
        cwd?: () => string;
        getBuiltinModule?: (id: string) => unknown;
      };
    }
  ).process;
}

const runLiveAuth = getNodeProcess()?.env?.['RUN_LIVE_AUTH_TEST'] === '1';

describe.runIf(runLiveAuth)('Live Supabase Login Token & Account Deletion Verification', () => {
  it('accepts a real project login ES256 token, rejects project anon key, and deletes only the token sub', async () => {
    const proc = getNodeProcess();
    const fs = proc?.getBuiltinModule?.('node:fs') as {
      readFileSync: (p: string, enc: string) => string;
    };
    const path = proc?.getBuiltinModule?.('node:path') as { resolve: (...s: string[]) => string };
    const envPath = path.resolve(proc?.cwd?.() ?? '.', '.env').includes('workers')
      ? path.resolve(proc?.cwd?.() ?? '.', '../../.env')
      : path.resolve(proc?.cwd?.() ?? '.', '.env');
    const rawEnv = fs.readFileSync(envPath, 'utf8');
    const parsedEnv: Record<string, string> = {};
    for (const line of rawEnv.split(/\r?\n/)) {
      const m = line.match(/^([A-Za-z0-9_]+)=(.*)$/);
      const key = m?.[1];
      const val = m?.[2];
      if (key && val !== undefined) parsedEnv[key] = val.trim();
    }

    const supabaseUrl = parsedEnv.EXPO_PUBLIC_SUPABASE_URL;
    const anonKey = parsedEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = parsedEnv.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !anonKey || !serviceKey) {
      throw new Error('Missing Supabase env vars for live auth test');
    }

    const liveEnv: Env = {
      ENVIRONMENT: 'test-live',
      AI_PROVIDER: 'mock',
      AI_MODEL: 'mock-model',
      SUPABASE_URL: supabaseUrl,
      SUPABASE_ANON_KEY: anonKey,
      SUPABASE_SERVICE_ROLE_KEY: serviceKey,
      FREE_WEEKLY_PHOTO_SCAN_QUOTA: 3,
      FREE_DAILY_COACH_MESSAGE_QUOTA: 5,
    };

    const email = `worker-auth-test-${Date.now()}@calopace.test`;
    const password = 'WorkerAuthTest!2026#Safe';

    // Create temporary Auth user via Admin API
    const createRes = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password, email_confirm: true }),
    });
    expect(createRes.status).toBe(200);
    const created = (await createRes.json()) as { id: string };
    const createdUserId = created.id;
    let deletedViaEndpoint = false;

    try {
      // Sign in as that user to mint a REAL project login token (ES256 JWKS)
      const tokenRes = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          apikey: anonKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });
      expect(tokenRes.status).toBe(200);
      const tokenData = (await tokenRes.json()) as { access_token: string };
      expect(typeof tokenData.access_token).toBe('string');

      const mockStore = makeMockStore({
        deleteUserAccount: async (userId, env) => {
          const delRes = await fetch(`${env.SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
            method: 'DELETE',
            headers: {
              apikey: env.SUPABASE_SERVICE_ROLE_KEY ?? '',
              Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY ?? ''}`,
            },
          });
          return delRes.ok;
        },
      });
      const app = createWorkerApp({ store: mockStore });

      // 1. Anon key MUST be rejected with 401
      const anonRes = await app.request(
        '/v1/coach',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${anonKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ message: 'Should reject anon' }),
        },
        liveEnv,
      );
      expect(anonRes.status).toBe(401);

      // 2. Real login ES256 token MUST pass verification
      const coachRes = await app.request(
        '/v1/coach',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ message: 'Hello from real Supabase login' }),
        },
        liveEnv,
      );
      expect(coachRes.status).toBe(200);
      expect(mockStore.hasAiConsent).toHaveBeenCalledWith(createdUserId, expect.any(Object));

      // 3. DELETE /v1/account deletes ONLY the token's sub cleanly via real Supabase Admin API
      const delRes = await app.request(
        '/v1/account?userId=00000000-0000-0000-0000-000000000000',
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
          },
        },
        liveEnv,
      );
      expect(delRes.status).toBe(200);
      const delBody = (await delRes.json()) as { status: string; userId: string };
      expect(delBody).toEqual({ status: 'deleted', userId: createdUserId });
      deletedViaEndpoint = true;
    } finally {
      if (!deletedViaEndpoint) {
        await fetch(`${supabaseUrl}/auth/v1/admin/users/${createdUserId}`, {
          method: 'DELETE',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
        }).catch(() => {});
      }
    }
  }, 45000);
});
