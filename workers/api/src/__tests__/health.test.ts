import { describe, it, expect } from 'vitest';
import app, { sanitizeCoachContext } from '../index.js';

const TEST_ENV = {
  ENVIRONMENT: 'test',
  AI_PROVIDER: 'mock',
  AI_MODEL: 'test-model',
};

describe('Worker API endpoints & privacy guardrails', () => {
  it('returns 200 with status ok and version on /health', async () => {
    const res = await app.request('/health', {}, TEST_ENV);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; service: string; version: string };
    expect(body.status).toBe('ok');
    expect(body.service).toBe('calopace-api');
    expect(body.version).toBe('0.1.0');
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

  it('enforces clinical safety floor guardrail on extreme deficit prompts in /v1/coach', async () => {
    const res = await app.request(
      '/v1/coach',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
  });

  it('returns anonymous meal swap suggestion on valid /v1/coach query', async () => {
    const res = await app.request(
      '/v1/coach',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'How do I hit my protein target tonight?',
          context: {
            goal: 'fat_loss',
            sensitiveMode: false,
            remainingCalories: 620,
            remainingProteinGrams: 28,
            userName: 'Arjun',
          },
        }),
      },
      TEST_ENV,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      guardrailTriggered: boolean;
      sanitizedContext: Record<string, unknown>;
      suggestion?: { name: string };
    };
    expect(body.guardrailTriggered).toBe(false);
    expect(body.sanitizedContext.userName).toBeUndefined();
    expect(body.suggestion?.name).toBe('Grilled Paneer & Moong Dal');
  });

  it('validates /v1/scan and confirms photos are never stored', async () => {
    const res = await app.request(
      '/v1/scan',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mimeType: 'image/jpeg', cuisineHint: 'Indian Thali' }),
      },
      TEST_ENV,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      photoStored: boolean;
      requiresHiddenOilPrompt: boolean;
      items: unknown[];
    };
    expect(body.photoStored).toBe(false);
    expect(body.requiresHiddenOilPrompt).toBe(true);
    expect(body.items.length).toBeGreaterThan(0);
  });
});
