import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';
import { createAiProvider, type AiProvider } from './providers/ai.js';

export interface Env {
  ENVIRONMENT: string;
  AI_PROVIDER: string;
  AI_MODEL: string;
  AI_API_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_JWT_SECRET?: string;
  FREE_WEEKLY_PHOTO_SCAN_QUOTA?: number | string;
  FREE_DAILY_COACH_MESSAGE_QUOTA?: number | string;
  MIN_APP_VERSION?: string;
}

export type AppVariables = {
  userId: string;
  userJwt: string;
};

export interface AnonymousCoachContext {
  goal: 'fat_loss' | 'maintenance' | 'muscle_gain';
  sensitiveMode: boolean;
  remainingCalories: number | null;
  remainingProteinGrams: number | null;
  dietaryStyle?: string;
}

export interface WorkerStoreAdapter {
  hasAiConsent: (userId: string, env: Env) => Promise<boolean>;
  getUsageCount: (userId: string, feature: 'photo_scan' | 'ai_coach', env: Env) => Promise<number>;
  getUserTier: (userId: string, env: Env) => Promise<'free' | 'pro'>;
  recordUsage: (userId: string, feature: 'photo_scan' | 'ai_coach', env: Env) => Promise<void>;
  deleteUserAccount: (userId: string, env: Env) => Promise<boolean>;
}

export interface WorkerDependencies {
  store?: WorkerStoreAdapter;
  provider?: AiProvider;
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

    async getUsageCount(userId, feature, env) {
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return 0;
      const since = new Date();
      if (feature === 'photo_scan') {
        since.setUTCDate(since.getUTCDate() - 7);
      } else {
        since.setUTCHours(0, 0, 0, 0);
      }
      const res = await fetch(
        `${env.SUPABASE_URL}/rest/v1/ai_usage?select=id&user_id=eq.${encodeURIComponent(userId)}&feature=eq.${feature}&created_at=gte.${since.toISOString()}`,
        { headers: headersFor(env) },
      );
      if (!res.ok) return 0;
      const rows = (await res.json()) as Array<{ id: string }>;
      return rows.length;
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

    async recordUsage(userId, feature, env) {
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return;
      await fetch(`${env.SUPABASE_URL}/rest/v1/ai_usage`, {
        method: 'POST',
        headers: headersFor(env),
        body: JSON.stringify({ user_id: userId, feature }),
      });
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

async function verifySupabaseBearerJwt(
  token: string,
  env: Env,
): Promise<{ userId: string } | null> {
  try {
    if (env.SUPABASE_JWT_SECRET) {
      const secret = new TextEncoder().encode(env.SUPABASE_JWT_SECRET);
      const { payload } = await jwtVerify(token, secret, { algorithms: ['HS256'] });
      if (typeof payload.sub === 'string' && payload.sub.length > 0) {
        return { userId: payload.sub };
      }
      return null;
    }

    if (env.SUPABASE_URL) {
      const jwks = createRemoteJWKSet(new URL(`${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`));
      const { payload } = await jwtVerify(token, jwks);
      if (typeof payload.sub === 'string' && payload.sub.length > 0) {
        return { userId: payload.sub };
      }
    }

    return null;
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

    if (!c.env?.SUPABASE_JWT_SECRET && !c.env?.SUPABASE_URL) {
      return c.json({ error: 'Server auth verifier not configured' }, 500);
    }

    const verified = await verifySupabaseBearerJwt(token, c.env);
    if (!verified) {
      return c.json({ error: 'Unauthorized: Invalid or expired Supabase JWT' }, 401);
    }

    c.set('userId', verified.userId);
    c.set('userJwt', token);
    await next();
    return;
  });

  // AI routes require verified ai_processing consent + quota check
  app.post('/v1/scan', async (c) => {
    const userId = c.get('userId');
    const consented = await store.hasAiConsent(userId, c.env);
    if (!consented) {
      return c.json({ error: 'Forbidden: ai_processing consent is required' }, 403);
    }

    const tier = await store.getUserTier(userId, c.env);
    const weeklyQuota = Number(c.env?.FREE_WEEKLY_PHOTO_SCAN_QUOTA ?? 3);
    if (tier === 'free') {
      const used = await store.getUsageCount(userId, 'photo_scan', c.env);
      if (used >= weeklyQuota) {
        return c.json(
          { error: 'quota_exceeded', feature: 'photo_scan', upgradeRequired: true },
          429,
        );
      }
    }

    const json = await c.req.json().catch(() => null);
    const parsed = ScanRequestSchema.safeParse(json);
    if (!parsed.success) {
      return c.json({ error: 'Invalid scan request payload' }, 400);
    }

    const provider = deps.provider ?? createAiProvider(c.env);
    const result = await provider.visionScan(parsed.data);
    await store.recordUsage(userId, 'photo_scan', c.env);
    return c.json(result);
  });

  app.post('/v1/coach', async (c) => {
    const userId = c.get('userId');
    const consented = await store.hasAiConsent(userId, c.env);
    if (!consented) {
      return c.json({ error: 'Forbidden: ai_processing consent is required' }, 403);
    }

    const tier = await store.getUserTier(userId, c.env);
    const dailyQuota = Number(c.env?.FREE_DAILY_COACH_MESSAGE_QUOTA ?? 5);
    if (tier === 'free') {
      const used = await store.getUsageCount(userId, 'ai_coach', c.env);
      if (used >= dailyQuota) {
        return c.json({ error: 'quota_exceeded', feature: 'ai_coach', upgradeRequired: true }, 429);
      }
    }

    const json = await c.req.json().catch(() => null);
    const parsed = CoachRequestSchema.safeParse(json);
    if (!parsed.success) {
      return c.json({ error: 'Invalid coach request payload' }, 400);
    }

    const { message, context } = parsed.data;
    const safeContext = sanitizeCoachContext(context);
    const lower = message.toLowerCase();

    if (lower.includes('starve') || lower.includes('500 kcal') || lower.includes('800 kcal')) {
      await store.recordUsage(userId, 'ai_coach', c.env);
      return c.json({
        sanitizedContext: safeContext,
        guardrailTriggered: true,
        reply:
          'Calopace clinical guidelines never permit extreme calorie restriction below safe metabolic floors (1,500 kcal male / 1,200 kcal female). Aim for steady, sustainable meals.',
      });
    }

    const provider = deps.provider ?? createAiProvider(c.env);
    const response = await provider.chat({ message, context: safeContext });
    await store.recordUsage(userId, 'ai_coach', c.env);

    return c.json({
      sanitizedContext: safeContext,
      guardrailTriggered: false,
      ...response,
    });
  });

  app.delete('/v1/account', async (c) => {
    const userId = c.get('userId');
    const deleted = await store.deleteUserAccount(userId, c.env);
    if (!deleted) {
      return c.json({ error: 'Account deletion failed or Supabase Admin key not configured' }, 502);
    }
    return c.json({
      status: 'deleted',
      userId,
    });
  });

  return app;
}

export default createWorkerApp();
