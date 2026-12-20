import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';
import { validateScanImage } from './imageValidation.js';
import {
  CoachChatOutputSchema,
  createAiProvider,
  sanitizeCuisineHint,
  stripCalorieMentions,
  type AiProvider,
} from './providers/ai.js';
import { classifyCoachPrompt, scrubPiiFromText } from './safety.js';

export interface RateLimitBinding {
  limit: (options: { key: string }) => Promise<{ success: boolean }>;
}

export interface RateLimiter {
  check: (key: string, maxRequests: number, windowMs: number) => Promise<boolean>;
}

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
  CORS_ALLOWED_ORIGINS?: string;
  IP_RATE_LIMIT_PER_MIN?: number | string;
  USER_RATE_LIMIT_PER_MIN?: number | string;
  RATE_LIMITER?: RateLimitBinding;
}

export type AppVariables = {
  userId: string;
  userRole: string;
  userJwt: string;
};

export interface AnonymousCoachContext {
  goal: 'fat_loss' | 'maintenance' | 'muscle_gain';
  sensitiveMode: boolean;
  blocked: boolean;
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
  ipRateLimiter?: RateLimiter;
  userRateLimiter?: RateLimiter;
}

export const DEFAULT_ALLOWED_ORIGINS = [
  'https://app.calopace.com',
  'https://calopace.com',
  'http://localhost:8081',
  'http://localhost:19006',
  'http://127.0.0.1:8081',
] as const;

const RATE_WINDOW_MS = 60_000;
const DEFAULT_IP_LIMIT_PER_MIN = 60;
const DEFAULT_USER_LIMIT_PER_MIN = 30;

export function createMemoryRateLimiter(): RateLimiter {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return {
    async check(key, maxRequests, windowMs) {
      const now = Date.now();
      const existing = buckets.get(key);
      if (!existing || now >= existing.resetAt) {
        if (buckets.size > 5000) {
          for (const [k, v] of buckets) {
            if (now >= v.resetAt) buckets.delete(k);
          }
        }
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return true;
      }
      if (existing.count >= maxRequests) {
        return false;
      }
      existing.count += 1;
      return true;
    },
  };
}

function resolveAllowedOrigins(env?: Env): Set<string> {
  const configured = env?.CORS_ALLOWED_ORIGINS;
  if (configured && configured.trim().length > 0) {
    return new Set(
      configured
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean),
    );
  }
  return new Set(DEFAULT_ALLOWED_ORIGINS);
}

function applySecurityHeaders(headers: Headers): void {
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'no-referrer');
}

function extractClientIp(headers: Headers): string {
  const cfIp = headers.get('cf-connecting-ip');
  if (cfIp && cfIp.trim()) return cfIp.trim();
  const xff = headers.get('x-forwarded-for');
  if (xff && xff.trim()) return xff.split(',')[0]!.trim();
  const xRealIp = headers.get('x-real-ip');
  if (xRealIp && xRealIp.trim()) return xRealIp.trim();
  return 'local-client';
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
      blocked: z.boolean().default(false),
      remainingCalories: z.number().min(0).max(6000).optional(),
      remainingProteinGrams: z.number().min(0).max(400).optional(),
      dietaryStyle: z.string().max(40).optional(),
    })
    .passthrough()
    .optional(),
});

const ScanRequestSchema = z.object({
  imageBase64: z.string().min(16).max(3_200_000),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
  cuisineHint: z.string().max(80).optional(),
});

/**
 * Strips all PII and conceals calorie/weight numbers when Sensitive Mode is active.
 */
export function sanitizeCoachContext(rawContext?: Record<string, unknown>): AnonymousCoachContext {
  const blocked = Boolean(rawContext?.blocked);
  const sensitiveMode = Boolean(rawContext?.sensitiveMode) || blocked;
  const rawGoal = rawContext?.goal;
  const goal =
    rawGoal === 'fat_loss' || rawGoal === 'maintenance' || rawGoal === 'muscle_gain'
      ? rawGoal
      : 'fat_loss';
  const dietaryStyle =
    typeof rawContext?.dietaryStyle === 'string'
      ? sanitizeCuisineHint(rawContext.dietaryStyle)
      : undefined;

  if (sensitiveMode || blocked) {
    return {
      goal,
      sensitiveMode: true,
      blocked,
      remainingCalories: null,
      remainingProteinGrams: null,
      dietaryStyle: dietaryStyle === 'general' ? undefined : dietaryStyle,
    };
  }

  return {
    goal,
    sensitiveMode: false,
    blocked: false,
    remainingCalories:
      typeof rawContext?.remainingCalories === 'number' &&
      Number.isFinite(rawContext.remainingCalories)
        ? Math.round(rawContext.remainingCalories)
        : 620,
    remainingProteinGrams:
      typeof rawContext?.remainingProteinGrams === 'number' &&
      Number.isFinite(rawContext.remainingProteinGrams)
        ? Math.round(rawContext.remainingProteinGrams)
        : 28,
    dietaryStyle: dietaryStyle === 'general' ? undefined : dietaryStyle,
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
        { headers: headersFor(env), signal: AbortSignal.timeout(10_000) },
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
        signal: AbortSignal.timeout(10_000),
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
        { headers: headersFor(env), signal: AbortSignal.timeout(10_000) },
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
          signal: AbortSignal.timeout(10_000),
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
  const ipLimiter = deps.ipRateLimiter ?? createMemoryRateLimiter();
  const userLimiter = deps.userRateLimiter ?? createMemoryRateLimiter();
  const app = new Hono<{ Bindings: Env; Variables: AppVariables }>();

  // Global sanitized error handler: never leaks stack traces, URLs, secrets, or raw exception strings
  app.onError((_err, c) => {
    console.log(
      JSON.stringify({
        method: c.req.method,
        path: c.req.path,
        status: 500,
        error: 'internal_error',
        timestamp: new Date().toISOString(),
      }),
    );
    const res = c.json({ error: 'Internal server error' }, 500);
    applySecurityHeaders(res.headers);
    return res;
  });

  // Strict explicit CORS allowlist (never Access-Control-Allow-Origin: *)
  app.use(
    '*',
    cors({
      origin: (origin, c) => {
        if (!origin) return null;
        return resolveAllowedOrigins(c.env).has(origin) ? origin : null;
      },
      allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Authorization', 'Content-Type'],
      maxAge: 600,
    }),
  );

  // Security headers + structured operational logger (never logs PII, headers, IPs, or bodies)
  app.use('*', async (c, next) => {
    const start = Date.now();
    await next();
    applySecurityHeaders(c.res.headers);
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

  // Per-IP rate limiter BEFORE /health and JWT verification
  app.use('*', async (c, next) => {
    const ip = extractClientIp(c.req.raw.headers);
    if (c.env?.RATE_LIMITER) {
      const bindingRes = await c.env.RATE_LIMITER.limit({ key: `ip:${ip}` });
      if (!bindingRes.success) {
        c.header('Retry-After', '60');
        return c.json({ error: 'rate_limit_exceeded', scope: 'ip' }, 429);
      }
    } else {
      const limit = Number(c.env?.IP_RATE_LIMIT_PER_MIN ?? DEFAULT_IP_LIMIT_PER_MIN);
      const allowed = await ipLimiter.check(`ip:${ip}`, limit, RATE_WINDOW_MS);
      if (!allowed) {
        c.header('Retry-After', '60');
        return c.json({ error: 'rate_limit_exceeded', scope: 'ip' }, 429);
      }
    }
    await next();
    return;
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

    // Per-user rate limiter
    const userLimit = Number(c.env?.USER_RATE_LIMIT_PER_MIN ?? DEFAULT_USER_LIMIT_PER_MIN);
    const userAllowed = await userLimiter.check(
      `user:${verified.userId}`,
      userLimit,
      RATE_WINDOW_MS,
    );
    if (!userAllowed) {
      c.header('Retry-After', '60');
      return c.json({ error: 'rate_limit_exceeded', scope: 'user' }, 429);
    }

    await next();
    return;
  });

  // AI photo scan: consent -> payload + real magic-byte/dimension validation -> quota -> provider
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

    const imgCheck = validateScanImage(parsed.data.imageBase64, parsed.data.mimeType);
    if (!imgCheck.ok) {
      return c.json({ error: imgCheck.error }, 400);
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
    const result = await provider.visionScan({
      mimeType: imgCheck.info.mimeType,
      imageBase64: imgCheck.info.cleanBase64,
      cuisineHint: parsed.data.cuisineHint
        ? sanitizeCuisineHint(parsed.data.cuisineHint)
        : undefined,
    });
    return c.json(result);
  });

  // AI coach: consent -> validation -> quota -> safety classifier -> PII scrub -> provider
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

    const safety = classifyCoachPrompt(message);
    if (safety.blocked) {
      const safeReply =
        safeContext.sensitiveMode || safeContext.blocked
          ? stripCalorieMentions(safety.reply ?? '')
          : safety.reply;
      return c.json({
        sanitizedContext: safeContext,
        guardrailTriggered: true,
        guardrailCategory: safety.category,
        reply: safeReply,
        proposals: [],
      });
    }

    const scrubbedMessage = scrubPiiFromText(message, [userId]);
    if (safeContext.dietaryStyle) {
      safeContext.dietaryStyle = scrubPiiFromText(safeContext.dietaryStyle, [userId]);
    }

    const provider = deps.provider ?? createAiProvider(c.env);
    const rawResponse = await provider.chat({ message: scrubbedMessage, context: safeContext });
    const validated = CoachChatOutputSchema.safeParse({
      reply: rawResponse.reply,
      proposals: rawResponse.proposals ?? [],
    });

    if (!validated.success) {
      return c.json({ error: 'Invalid AI coach output schema' }, 502);
    }

    const safeReply =
      safeContext.sensitiveMode || safeContext.blocked
        ? stripCalorieMentions(validated.data.reply)
        : validated.data.reply;

    return c.json({
      sanitizedContext: safeContext,
      guardrailTriggered: false,
      reply: safeReply,
      proposals: validated.data.proposals,
    });
  });

  // Deletes strictly the verified JWT token's `sub`, ignoring any body or query userId
  app.delete('/v1/account', async (c) => {
    const tokenSubject = c.get('userId');
    const deleted = await store.deleteUserAccount(tokenSubject, c.env);
    if (!deleted) {
      return c.json({ error: 'Account deletion failed' }, 502);
    }
    return c.json({
      status: 'deleted',
      userId: tokenSubject,
    });
  });

  return app;
}

export default createWorkerApp();
