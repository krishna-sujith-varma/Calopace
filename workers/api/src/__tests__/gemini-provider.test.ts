import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeminiAiProvider } from '../providers/ai.js';

describe('GeminiAiProvider (gemini-3.5-flash-lite request contract)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends thinkingLevel MINIMAL, systemInstruction, responseMimeType JSON, user-last contents, and NO unsupported sampling params', async () => {
    let capturedUrl = '';
    let capturedBody: Record<string, unknown> = {};

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        capturedUrl = String(input);
        capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    { text: 'internal reasoning trace', thought: true },
                    {
                      text: JSON.stringify({
                        reply: 'Prepared 2 rotis for dinner.',
                        proposals: [
                          {
                            type: 'log_food',
                            mealType: 'dinner',
                            items: [{ name: 'roti', quantity: 2, unit: 'piece' }],
                          },
                        ],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const provider = new GeminiAiProvider('test-key', 'gemini-3.5-flash-lite');
    const result = await provider.chat({
      message: '2 rotis for dinner',
      context: {
        goal: 'maintenance',
        sensitiveMode: false,
        remainingCalories: 600,
        remainingProteinGrams: 40,
      },
    });

    expect(capturedUrl).toContain('/models/gemini-3.5-flash-lite:generateContent');
    expect(capturedBody.systemInstruction).toBeTruthy();

    const contents = capturedBody.contents as Array<{ role: string }>;
    expect(contents[contents.length - 1]?.role).toBe('user');

    const genCfg = capturedBody.generationConfig as Record<string, unknown>;
    expect(genCfg.responseMimeType).toBe('application/json');
    expect(genCfg.thinkingConfig).toEqual({ thinkingLevel: 'MINIMAL' });
    // Unsupported/ignored sampling params and disallowed penalties must be omitted
    expect(genCfg.temperature).toBeUndefined();
    expect(genCfg.topP).toBeUndefined();
    expect(genCfg.topK).toBeUndefined();
    expect(genCfg.frequencyPenalty).toBeUndefined();
    expect(genCfg.presencePenalty).toBeUndefined();

    // Skips thought:true part and extracts structured JSON
    expect(result.reply).toBe('Prepared 2 rotis for dinner.');
    expect(result.proposals).toHaveLength(1);
    expect(result.proposals[0]?.type).toBe('log_food');
  });

  it('rejects strict-schema violations (calories inside proposal) and falls back with empty proposals', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        text: JSON.stringify({
                          reply: 'Here you go.',
                          proposals: [
                            {
                              type: 'log_food',
                              mealType: 'dinner',
                              items: [{ name: 'roti', quantity: 2, unit: 'piece', calories: 200 }],
                            },
                          ],
                        }),
                      },
                    ],
                  },
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
      ),
    );

    const provider = new GeminiAiProvider('test-key', 'gemini-3.5-flash-lite');
    const result = await provider.chat({
      message: '2 rotis for dinner',
      context: {
        goal: 'maintenance',
        sensitiveMode: false,
        remainingCalories: 600,
        remainingProteinGrams: 40,
      },
    });

    expect(result.proposals).toEqual([]);
  });
});
