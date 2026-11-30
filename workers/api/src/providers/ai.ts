export interface VisionScanInput {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  imageBase64?: string;
  cuisineHint?: string;
}

export interface ScannedFoodEstimate {
  name: string;
  estimatedGrams: number;
  servingLabel: string;
  caloriesRange: [number, number];
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
}

export interface VisionScanResult {
  photoStored: false;
  confidence: number;
  requiresHiddenOilPrompt: boolean;
  items: ScannedFoodEstimate[];
}

export interface CoachChatInput {
  message: string;
  context: {
    goal: 'fat_loss' | 'maintenance' | 'muscle_gain';
    sensitiveMode: boolean;
    remainingCalories: number | null;
    remainingProteinGrams: number | null;
    dietaryStyle?: string;
  };
}

export interface CoachChatResult {
  reply: string;
  suggestion?: {
    name: string;
    proteinGrams: number;
    calories: number;
    carbsGrams: number;
    fatGrams: number;
  };
}

export interface AiProvider {
  visionScan(input: VisionScanInput): Promise<VisionScanResult>;
  chat(input: CoachChatInput): Promise<CoachChatResult>;
}

export class MockAiProvider implements AiProvider {
  async visionScan(_input: VisionScanInput): Promise<VisionScanResult> {
    return {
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
    };
  }

  async chat(input: CoachChatInput): Promise<CoachChatResult> {
    if (input.context.sensitiveMode) {
      return {
        reply:
          'Focus on building a balanced, nourishing plate today with a steady protein source, whole grains, and hydration.',
      };
    }

    return {
      reply: `With ${input.context.remainingCalories ?? 620} kcal and ${input.context.remainingProteinGrams ?? 28}g protein remaining today, consider pairing 100g grilled paneer with 1 katori thick moong dal.`,
      suggestion: {
        name: 'Grilled Paneer & Moong Dal',
        proteinGrams: 28,
        calories: 390,
        carbsGrams: 34,
        fatGrams: 14,
      },
    };
  }
}

export class GeminiAiProvider implements AiProvider {
  constructor(
    private readonly apiKey: string,
    private readonly model: string = 'gemini-1.5-flash',
  ) {}

  async visionScan(input: VisionScanInput): Promise<VisionScanResult> {
    if (!input.imageBase64) {
      throw new Error('imageBase64 is required for live Gemini visionScan');
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `Identify foods in this meal photo (cuisine hint: ${input.cuisineHint ?? 'general'}). Respond ONLY as JSON with keys confidence (0-1), requiresHiddenOilPrompt (boolean), and items ([{name, estimatedGrams, servingLabel, caloriesRange:[min,max], proteinGrams, carbsGrams, fatGrams}]). Do not store or echo PII.`,
              },
              {
                inlineData: {
                  mimeType: input.mimeType,
                  data: input.imageBase64,
                },
              },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini vision request failed (${response.status})`);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    const cleaned = text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned) as Partial<VisionScanResult>;

    return {
      photoStored: false,
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.75,
      requiresHiddenOilPrompt: parsed.requiresHiddenOilPrompt ?? true,
      items: Array.isArray(parsed.items) ? parsed.items : [],
    };
  }

  async chat(input: CoachChatInput): Promise<CoachChatResult> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;
    const systemPrompt = input.context.sensitiveMode
      ? 'You are Calopace Coach in Sensitive Mode. NEVER mention calories, weight, or macro targets. Give warm, habit-focused wellness encouragement.'
      : `You are Calopace Coach. Anonymous context only: goal=${input.context.goal}, remainingCalories=${input.context.remainingCalories}, remainingProteinGrams=${input.context.remainingProteinGrams}. Never recalculate calorie/macro plans and never suggest unsafe deficits.`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          { role: 'user', parts: [{ text: `${systemPrompt}\n\nUser: ${input.message}` }] },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini chat request failed (${response.status})`);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const reply =
      payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ??
      'Keep focusing on balanced meals and consistency.';

    return { reply };
  }
}

export function createAiProvider(env?: {
  AI_PROVIDER?: string;
  AI_MODEL?: string;
  AI_API_KEY?: string;
}): AiProvider {
  if (env?.AI_PROVIDER === 'gemini' && env.AI_API_KEY) {
    return new GeminiAiProvider(env.AI_API_KEY, env.AI_MODEL || 'gemini-1.5-flash');
  }
  return new MockAiProvider();
}
