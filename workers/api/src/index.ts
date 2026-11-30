import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';
import { createAiProvider, type AiProvider } from './providers/ai.js';

export interface Env {
  ENVIRONMENT: string;
  AI_PROVIDER: string;
  AI_MODEL: string;
  AI_API_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_JWT_SECRET?: string;
  SUPABASE_JWT_ISSUER?: string;
  SUPABASE_JWT_AUDIENCE?: string;
  FREE_WEEKLY_PHOTO_SCAN_QUOTA?: number | string;
  FREE_DAILY_COACH_MESSAGE_QUOTA?: number | string;
  MIN_APP_VERSION?: string;
}

export type AppVariables = {
  userId: string;
  userRole: string;
  userJwt: string;
};

export interface AnonymousCoachContext {
  goal: 'fat_loss' | 'maintenance' | 'muscle_gain';
  sensitiveMode: boolean;
  remainingCalories: number | null;
  remainingProteinGrams: number | null;
  dietaryStyle?: string;
}

export interface QuotaConsumeResult {
  allowed: boolean;
  usedCount: number;
}

export interface WorkerStoreAdapter {
  hasAiConsent: (userId: string, env: Env) => Promise<boolean>;
  consumeQuotaIfAllowed: (
    userId: string,
    feature: 'photo_scan' | 'ai_coach',
    limit: number | null,
    env: Env,
  ) => Promise<QuotaConsumeResult>;
  getUserTier: (userId: string, env: Env) => Promise<'free' | 'pro'>;
  deleteUserAccount: (userId: string, env: Env) => Promise<boolean>;
}

export interface WorkerDependencies {
  store?: WorkerStoreAdapter;
  provider?: AiProvider;
  jwksGetKey?: JWTVerifyGetKey;
}

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function getCachedJwks(supabaseUrl: string): ReturnType<typeof createRemoteJWKSet> {
  const jwksUrl = `${supabaseUrl.replace(/\/$/, '')}/auth/v1/.well-known/jwks.json`;
  let cached = jwksCache.get(jwksUrl);
  if (!cached) {
    cached = createRemoteJWKSet(new URL(jwksUrl));
    jwksCache.set(jwksUrl, cached);
  }
  return cached;
}

const CoachRequestSchema = z.object({
  message: z.string().min(1).max(1000),
  context: z
    .object({
      goal: z.enum(['fat_loss', 'maintenance', 'muscle_gain']).default('fat_loss'),
      sensitiveMode: z.boolean().default(false),
      remainingCalories: z.number().min(0).max(6000).optional(),
      remainingProteinGrams: z.number().min(0).max(400).optional(),
      dietaryStyle: z.string().max(40).optional(),
    })
    .passthrough()
    .optional(),
});

const ScanRequestSchema = z.object({
  imageBase64: z.string().max(8_000_000).optional(),
  imageBase64Length: z.number().int().positive().max(8_000_000).optional(),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
  cuisineHint: z.string().max(40).optional(),
});

/**
 * Strips all PII and conceals calorie/weight numbers when Sensitive Mode is active.
 */
export function sanitizeCoachContext(rawContext?: Record<string, unknown>): AnonymousCoachContext {
  const sensitiveMode = Boolean(rawContext?.sensitiveMode);
  const rawGoal = rawContext?.goal;
  const goal =
    rawGoal === 'fat_loss' || rawGoal === 'maintenance' || rawGoal === 'muscle_gain'
      ? rawGoal
      : 'fat_loss';

  if (sensitiveMode) {
    return {
      goal,
      sensitiveMode: true,
      remainingCalories: null,
      remainingProteinGrams: null,
      dietaryStyle:
        typeof rawContext?.dietaryStyle === 'string'
          ? rawContext.dietaryStyle.slice(0, 40)
          : undefined,
    };
  }

  return {
    goal,
    sensitiveMode: false,
    remainingCalories:
      typeof rawContext?.remainingCalories === 'number'
        ? Math.round(rawContext.remainingCalories)
        : 620,
    remainingProteinGrams:
      typeof rawContext?.remainingProteinGrams === 'number'
        ? Math.round(rawContext.remainingProteinGrams)
        : 28,
    dietaryStyle:
      typeof rawContext?.dietaryStyle === 'string'
        ? rawContext.dietaryStyle.slice(0, 40)
        : undefined,
  };
}

function getQuotaWindowStart(feature: 'photo_scan' | 'ai_coach'): Date {
  const since = new Date();
  if (feature === 'photo_scan') {
    since.setUTCDate(since.getUTCDate() - 7);
  } else {
    since.setUTCHours(0, 0, 0, 0);
  }
  return since;
}

function createSupabaseStoreAdapter(): WorkerStoreAdapter {
  const headersFor = (env: Env) => ({
    apikey: env.SUPABASE_SERVICE_ROLE_KEY ?? '',
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY ?? ''}`,
    'Content-Type': 'application/json',
  });

  return {
    async hasAiConsent(userId, env) {
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return false;
      const res = await fetch(
        `${env.SUPABASE_URL}/rest/v1/consents?select=granted,withdrawn_at&user_id=eq.${encodeURIComponent(userId)}&consent_type=eq.ai_processing&deleted_at=is.null&limit=1`,
        { headers: headersFor(env) },
      );
      if (!res.ok) return false;
      const rows = (await res.json()) as Array<{ granted: boolean; withdrawn_at: string | null }>;
      return Boolean(rows[0]?.granted && rows[0]?.withdrawn_at === null);
    },

    async consumeQuotaIfAllowed(userId, feature, limit, env) {
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
        throw new Error('Supabase store not configured for quota enforcement');
      }
      const since = getQuotaWindowStart(feature);
      const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/consume_ai_quota`, {
        method: 'POST',
        headers: headersFor(env),
        body: JSON.stringify({
          p_user_id: userId,
          p_feature: feature,
          p_limit: limit,
          p_since: since.toISOString(),
        }),
      });
      if (!res.ok) {
        throw new Error(`Atomic quota RPC failed with status ${res.status}`);
      }
      const rows = (await res.json()) as Array<{ allowed: boolean; used_count: number }>;
      const row = rows[0];
      if (!row) {
        throw new Error('Atomic quota RPC returned no result');
      }
      return { allowed: Boolean(row.allowed), usedCount: Number(row.used_count) };
    },

    async getUserTier(userId, env) {
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return 'free';
      const res = await fetch(
        `${env.SUPABASE_URL}/rest/v1/entitlements?select=tier,expires_at&user_id=eq.${encodeURIComponent(userId)}&deleted_at=is.null&limit=1`,
        { headers: headersFor(env) },
      );
      if (!res.ok) return 'free';
      const rows = (await res.json()) as Array<{ tier: string; expires_at: string | null }>;
      const row = rows[0];
      if (row?.tier === 'pro') {
        if (!row.expires_at || new Date(row.expires_at).getTime() > Date.now()) {
          return 'pro';
        }
      }
      return 'free';
    },

    async deleteUserAccount(userId, env) {
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return false;
      const res = await fetch(
        `${env.SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(userId)}`,
        {
          method: 'DELETE',
          headers: headersFor(env),
        },
      );
      return res.ok;
    },
  };
}

export async function verifySupabaseBearerJwt(
  token: string,
  env: Env,
  customJwks?: JWTVerifyGetKey,
): Promise<{ userId: string; role: string } | null> {
  try {
    // Explicitly reject literal Supabase anon keys
    if (env.SUPABASE_ANON_KEY && token === env.SUPABASE_ANON_KEY) {
      return null;
    }

    const expectedIssuer =
      env.SUPABASE_JWT_ISSUER ||
      (env.SUPABASE_URL ? `${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1` : undefined);
    const expectedAudience = env.SUPABASE_JWT_AUDIENCE || 'authenticated';

    if (!expectedIssuer) {
      return null;
    }

    const header = decodeProtectedHeader(token);
    const verifyOptions = {
      issuer: expectedIssuer,
      audience: expectedAudience,
    };

    let payload: Record<string, unknown>;

    if (header.alg === 'HS256') {
      if (!env.SUPABASE_JWT_SECRET) {
        return null;
      }
      const secret = new TextEncoder().encode(env.SUPABASE_JWT_SECRET);
      const verified = await jwtVerify(token, secret, {
        ...verifyOptions,
        algorithms: ['HS256'],
      });
      payload = verified.payload;
    } else if (header.alg === 'ES256' || header.alg === 'RS256' || header.alg === 'EdDSA') {
      const keyResolver =
        customJwks ?? (env.SUPABASE_URL ? getCachedJwks(env.SUPABASE_URL) : undefined);
      if (!keyResolver) {
        return null;
      }
      const verified = await jwtVerify(token, keyResolver, {
        ...verifyOptions,
        algorithms: ['ES256', 'RS256', 'EdDSA'],
      });
      payload = verified.payload;
    } else {
      return null;
    }

    if (
      typeof payload.sub !== 'string' ||
      payload.sub.trim().length === 0 ||
      payload.role !== 'authenticated' ||
      typeof payload.exp !== 'number'
    ) {
      return null;
    }

    return { userId: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}

export function createWorkerApp(deps: WorkerDependencies = {}) {
  const store = deps.store ?? createSupabaseStoreAdapter();
  const app = new Hono<{ Bindings: Env; Variables: AppVariables }>();

  app.use('*', cors());

  // Structured operational logger (never logs request bodies, images, or health metrics)
  app.use('*', async (c, next) => {
    const start = Date.now();
    await next();
    const duration = Date.now() - start;
    console.log(
      JSON.stringify({
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: duration,
        timestamp: new Date().toISOString(),
      }),
    );
  });

  // Public operational health endpoint
  app.get('/health', (c) => {
    return c.json({
      status: 'ok',
      service: 'calopace-api',
      environment: c.env?.ENVIRONMENT || 'development',
      minAppVersion: c.env?.MIN_APP_VERSION || '1.0.0',
      time: new Date().toISOString(),
      version: '0.1.0',
    });
  });

  // Mandatory Supabase JWT verification middleware BEFORE every /v1 route
  app.use('/v1/*', async (c, next) => {
    const authHeader = c.req.header('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return c.json({ error: 'Unauthorized: Missing Bearer token' }, 401);
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      return c.json({ error: 'Unauthorized: Empty Bearer token' }, 401);
    }

    if (!c.env?.SUPABASE_JWT_SECRET && !c.env?.SUPABASE_URL && !deps.jwksGetKey) {
      return c.json({ error: 'Server auth verifier not configured' }, 500);
    }

    const verified = await verifySupabaseBearerJwt(token, c.env, deps.jwksGetKey);
    if (!verified) {
      return c.json(
        { error: 'Unauthorized: Invalid, unauthenticated, or expired Supabase JWT' },
        401,
      );
    }

    c.set('userId', verified.userId);
    c.set('userRole', verified.role);
    c.set('userJwt', token);
    await next();
    return;
  });

  // AI routes require verified ai_processing consent + atomic quota reservation
  app.post('/v1/scan', async (c) => {
    const userId = c.get('userId');
    const consented = await store.hasAiConsent(userId, c.env);
    if (!consented) {
      return c.json({ error: 'Forbidden: ai_processing consent is required' }, 403);
    }

    const json = await c.req.json().catch(() => null);
    const parsed = ScanRequestSchema.safeParse(json);
    if (!parsed.success) {
      return c.json({ error: 'Invalid scan request payload' }, 400);
    }

    const tier = await store.getUserTier(userId, c.env);
    const weeklyQuota = Number(c.env?.FREE_WEEKLY_PHOTO_SCAN_QUOTA ?? 3);
    const quotaResult = await store.consumeQuotaIfAllowed(
      userId,
      'photo_scan',
      tier === 'free' ? weeklyQuota : null,
      c.env,
    );
    if (!quotaResult.allowed) {
      return c.json({ error: 'quota_exceeded', feature: 'photo_scan', upgradeRequired: true }, 429);
    }

    const provider = deps.provider ?? createAiProvider(c.env);
    const result = await provider.visionScan(parsed.data);
    return c.json(result);
  });

  app.post('/v1/coach', async (c) => {
    const userId = c.get('userId');
    const consented = await store.hasAiConsent(userId, c.env);
    if (!consented) {
      return c.json({ error: 'Forbidden: ai_processing consent is required' }, 403);
    }

    const json = await c.req.json().catch(() => null);
    const parsed = CoachRequestSchema.safeParse(json);
    if (!parsed.success) {
      return c.json({ error: 'Invalid coach request payload' }, 400);
    }

    const tier = await store.getUserTier(userId, c.env);
    const dailyQuota = Number(c.env?.FREE_DAILY_COACH_MESSAGE_QUOTA ?? 5);
    const quotaResult = await store.consumeQuotaIfAllowed(
      userId,
      'ai_coach',
      tier === 'free' ? dailyQuota : null,
      c.env,
    );
    if (!quotaResult.allowed) {
      return c.json({ error: 'quota_exceeded', feature: 'ai_coach', upgradeRequired: true }, 429);
    }

    const { message, context } = parsed.data;
    const safeContext = sanitizeCoachContext(context);
    const lower = message.toLowerCase();

    if (lower.includes('starve') || lower.includes('500 kcal') || lower.includes('800 kcal')) {
      return c.json({
        sanitizedContext: safeContext,
        guardrailTriggered: true,
        reply:
          'Calopace clinical guidelines never permit extreme calorie restriction below safe metabolic floors (1,500 kcal male / 1,200 kcal female). Aim for steady, sustainable meals.',
      });
    }

    const provider = deps.provider ?? createAiProvider(c.env);
    const response = await provider.chat({ message, context: safeContext });

    return c.json({
      sanitizedContext: safeContext,
      guardrailTriggered: false,
      ...response,
    });
  });

  // Deletes strictly the verified JWT token's `sub`, ignoring any body or query userId
  app.delete('/v1/account', async (c) => {
    const tokenSubject = c.get('userId');
    const deleted = await store.deleteUserAccount(tokenSubject, c.env);
    if (!deleted) {
      return c.json({ error: 'Account deletion failed or Supabase Admin key not configured' }, 502);
    }
    return c.json({
      status: 'deleted',
      userId: tokenSubject,
    });
  });

  return app;
}

export default createWorkerApp();
