import { describe, it, expect } from 'vitest';
import app from '../index.js';

describe('Worker API /health endpoint', () => {
  it('returns 200 with status ok and version', async () => {
    const res = await app.request(
      '/health',
      {},
      {
        ENVIRONMENT: 'test',
        AI_PROVIDER: 'mock',
        AI_MODEL: 'test-model',
      },
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; service: string; version: string };
    expect(body.status).toBe('ok');
    expect(body.service).toBe('calopace-api');
    expect(body.version).toBe('0.1.0');
  });
});
