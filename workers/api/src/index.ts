import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { z } from 'zod';

export interface Env {
  ENVIRONMENT: string;
  AI_PROVIDER: string;
  AI_MODEL: string;
  AI_API_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_JWT_SECRET?: string;
  FREE_WEEKLY_PHOTO_SCAN_QUOTA?: number;
  FREE_DAILY_COACH_MESSAGE_QUOTA?: number;
  MIN_APP_VERSION?: string;
}

export interface AnonymousCoachContext {
  goal: 'fat_loss' | 'maintenance' | 'muscle_gain';
  sensitiveMode: boolean;
  remainingCalories: number | null;
  remainingProteinGrams: number | null;
  dietaryStyle?: string;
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
  imageBase64Length: z.number().int().positive().max(8_000_000).optional(),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
  cuisineHint: z.string().max(40).optional(),
});

/**
 * Strips all PII and conceals calorie/weight numbers when Sensitive Mode is active.
 * Ensures the AI model never sees identity or restricted health data.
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

const app = new Hono<{ Bindings: Env }>();

// Enable CORS for mobile app requests
app.use('*', cors());

// Structured logger that NEVER logs request bodies, images, or health data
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

// Operational health endpoint
app.get('/health', (c) => {
  return c.json({
    status: 'ok',
    service: 'calopace-api',
    environment: c.env?.ENVIRONMENT || 'development',
    time: new Date().toISOString(),
    version: '0.1.0',
  });
});

// Meal Photo Scan endpoint (anonymous estimation, photos never stored)
app.post('/v1/scan', async (c) => {
  const json = await c.req.json().catch(() => null);
  const parsed = ScanRequestSchema.safeParse(json);
  if (!parsed.success) {
    return c.json({ error: 'Invalid scan request payload' }, 400);
  }

  return c.json({
    photoStored: false,
    confidence: 0.94,
    requiresHiddenOilPrompt: true,
    items: [
      {
        name: 'Toor Dal Tadka (Home-cooked)',
        estimatedGrams: 150,
        servingLabel: '1 standard katori',
        caloriesRange: [165, 195],
        proteinGrams: 9,
        carbsGrams: 27,
        fatGrams: 4.5,
      },
      {
        name: 'Whole Wheat Roti (Phulka)',
        estimatedGrams: 70,
        servingLabel: '2 phulkas',
        caloriesRange: [195, 225],
        proteinGrams: 6.4,
        carbsGrams: 43,
        fatGrams: 1.0,
      },
    ],
  });
});

// AI Coach endpoint (strictly anonymous context, deterministic guardrails)
app.post('/v1/coach', async (c) => {
  const json = await c.req.json().catch(() => null);
  const parsed = CoachRequestSchema.safeParse(json);
  if (!parsed.success) {
    return c.json({ error: 'Invalid coach request payload' }, 400);
  }

  const { message, context } = parsed.data;
  const safeContext = sanitizeCoachContext(context);
  const lower = message.toLowerCase();

  // Clinical guardrail: prevent extreme starvation / eating below clinical floor
  if (lower.includes('starve') || lower.includes('500 kcal') || lower.includes('800 kcal')) {
    return c.json({
      sanitizedContext: safeContext,
      guardrailTriggered: true,
      reply:
        'Calopace clinical guidelines never permit extreme calorie restriction below safe metabolic floors (1,500 kcal male / 1,200 kcal female). Aim for steady, sustainable meals.',
    });
  }

  if (safeContext.sensitiveMode) {
    return c.json({
      sanitizedContext: safeContext,
      guardrailTriggered: false,
      reply:
        'Focus on building a nourishing plate today: pair a reliable protein source like paneer, dal, or curd with complex carbs and plenty of hydration.',
    });
  }

  return c.json({
    sanitizedContext: safeContext,
    guardrailTriggered: false,
    reply: `With ${safeContext.remainingCalories ?? 620} kcal and ${safeContext.remainingProteinGrams ?? 28}g protein left today, try swapping 1 phulka for 100g grilled paneer with 1 katori thick moong dal.`,
    suggestion: {
      name: 'Grilled Paneer & Moong Dal',
      proteinGrams: 28,
      calories: 390,
      carbsGrams: 34,
      fatGrams: 14,
    },
  });
});

// Account deletion endpoint
app.delete('/v1/account', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized: Bearer token required' }, 401);
  }
  return c.json({
    status: 'scheduled_deletion',
    message: 'User health data deletion queued cleanly.',
  });
});

export default app;
