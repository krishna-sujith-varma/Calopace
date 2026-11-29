import { Hono } from 'hono';
import { cors } from 'hono/cors';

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

const app = new Hono<{ Bindings: Env }>();

// Enable CORS for mobile app requests
app.use('*', cors());

// Structured logger that NEVER logs request bodies, images, or health data
app.use('*', async (c, next) => {
  const start = Date.now();
  await next();
  const duration = Date.now() - start;
  // Log strictly anonymous operational metrics: method, path, status, latency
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
    environment: c.env.ENVIRONMENT || 'development',
    time: new Date().toISOString(),
    version: '0.1.0',
  });
});

// Photo scan endpoint scaffold (to be fully completed in Phase 8)
app.post('/v1/scan', async (c) => {
  return c.json(
    {
      error: 'Photo scan endpoint requires authentication and will be implemented in Phase 8',
    },
    501,
  );
});

// AI coach endpoint scaffold (to be fully completed in Phase 8)
app.post('/v1/coach', async (c) => {
  return c.json(
    {
      error: 'Coach endpoint requires authentication and will be implemented in Phase 8',
    },
    501,
  );
});

// Account deletion endpoint scaffold (to be fully completed in Phase 8/10)
app.delete('/v1/account', async (c) => {
  return c.json(
    {
      error: 'Account deletion requires verified JWT and will be implemented in Phase 8',
    },
    501,
  );
});

export default app;
