import { describe, it, expect, vi } from 'vitest';
import { SignJWT } from 'jose';
import {
  createWorkerApp,
  sanitizeCoachContext,
  type Env,
  type WorkerStoreAdapter,
} from '../index.js';

const JWT_SECRET = 'test-super-secret-supabase-jwt-key-32-chars';

const TEST_ENV: Env = {
  ENVIRONMENT: 'test',
  AI_PROVIDER: 'mock',
  AI_MODEL: 'mock-model',
  SUPABASE_JWT_SECRET: JWT_SECRET,
  FREE_WEEKLY_PHOTO_SCAN_QUOTA: 3,
  FREE_DAILY_COACH_MESSAGE_QUOTA: 5,
};

async function mintJwt(sub: string, secret = JWT_SECRET, expiresIn = '1h'): Promise<string> {
  return await new SignJWT({ role: 'authenticated' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(new TextEncoder().encode(secret));
}

function makeMockStore(overrides: Partial<WorkerStoreAdapter> = {}): WorkerStoreAdapter {
  return {
    hasAiConsent: vi.fn().mockResolvedValue(true),
    getUsageCount: vi.fn().mockResolvedValue(0),
    getUserTier: vi.fn().mockResolvedValue('free'),
    recordUsage: vi.fn().mockResolvedValue(undefined),
    deleteUserAccount: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

describe('Worker API Auth, Consent, Quotas & AI Guardrails', () => {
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
    const badJwt = await mintJwt('user-1', 'wrong-signing-secret-32-characters!');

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

  it('returns 403 when ai_processing consent is missing or withdrawn', async () => {
    const app = createWorkerApp({
      store: makeMockStore({ hasAiConsent: vi.fn().mockResolvedValue(false) }),
    });
    const jwt = await mintJwt('user-123');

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

  it('enforces per-user AI quotas (429 Too Many Requests) for free tier', async () => {
    const app = createWorkerApp({
      store: makeMockStore({
        getUsageCount: vi.fn().mockResolvedValue(5),
        getUserTier: vi.fn().mockResolvedValue('free'),
      }),
    });
    const jwt = await mintJwt('user-quota-1');

    const res = await app.request(
      '/v1/coach',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${jwt}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: 'Suggest a snack' }),
      },
      TEST_ENV,
    );
    expect(res.status).toBe(429);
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
    const jwt = await mintJwt('user-safe-1');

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
    expect(store.recordUsage).toHaveBeenCalledWith('user-safe-1', 'ai_coach', TEST_ENV);
  });

  it('validates /v1/scan with verified JWT + consent and confirms photoStored is false', async () => {
    const store = makeMockStore();
    const app = createWorkerApp({ store });
    const jwt = await mintJwt('user-scan-1');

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
    expect(store.recordUsage).toHaveBeenCalledWith('user-scan-1', 'photo_scan', TEST_ENV);
  });

  it('allows authenticated DELETE /v1/account for the verified JWT user', async () => {
    const store = makeMockStore();
    const app = createWorkerApp({ store });
    const jwt = await mintJwt('user-delete-1');

    const res = await app.request(
      '/v1/account',
      { method: 'DELETE', headers: { Authorization: `Bearer ${jwt}` } },
      TEST_ENV,
    );
    expect(res.status).toBe(200);
    expect(store.deleteUserAccount).toHaveBeenCalledWith('user-delete-1', TEST_ENV);
  });
});
