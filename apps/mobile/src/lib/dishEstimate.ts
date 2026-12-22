/**
 * "Ask AI to Estimate" — Unknown Dish Ingredient Breakdown.
 *
 * The AI model may return ONLY a JSON list of ingredients with gram amounts
 * and a cooking-oil guess. Any response containing calories, macros, or extra
 * nutrition fields is REJECTED strictly by Zod `.strict()` + explicit key guard.
 *
 * The app resolves each ingredient to verified foods and computes ALL nutrition
 * deterministically with `@calopace/engine`.
 */

import { z } from 'zod';
import { scaleNutrition, sumNutrition, type RoundedNutrition } from '@calopace/engine';
import { fuzzyMatchFood, toEngineFoodPer100g } from './catalog';
import { callWorkerJson } from './workerClient';

const BANNED_NUTRITION_KEYS = new Set([
  'calories',
  'calorie',
  'kcal',
  'energy',
  'protein',
  'proteing',
  'proteingrams',
  'carbs',
  'carbohydrates',
  'carbsg',
  'carbsgrams',
  'fat',
  'fats',
  'fatg',
  'fatgrams',
  'fiber',
  'fiberg',
  'macros',
]);

export const AiDishIngredientSchema = z
  .object({
    name: z.string().min(1).max(120),
    grams: z.number().finite().positive().max(5000),
  })
  .strict();

export const AiDishEstimateResponseSchema = z
  .object({
    dishName: z.string().min(1).max(120),
    servings: z.number().finite().positive().max(20).default(1),
    cookingOilGrams: z.number().finite().min(0).max(200),
    ingredients: z.array(AiDishIngredientSchema).min(1).max(30),
  })
  .strict();

export type AiDishEstimateResponse = z.infer<typeof AiDishEstimateResponseSchema>;

export interface ResolvedDishIngredient {
  name: string;
  grams: number;
  matchedFoodId: string | null;
  matchedFoodName: string | null;
  status: 'resolved' | 'unresolved';
  nutrition: RoundedNutrition | null;
}

export interface EstimatedDishResult {
  label: 'Estimated from ingredients';
  dishName: string;
  servings: number;
  cookingOilGrams: number;
  ingredients: ResolvedDishIngredient[];
  totals: RoundedNutrition;
  perServing: RoundedNutrition;
  unresolvedCount: number;
}

function containsBannedNutritionKey(value: unknown): string | null {
  if (!value || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = containsBannedNutritionKey(item);
      if (hit) return hit;
    }
    return null;
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    const normalized = key.toLowerCase().replace(/[^a-z]/g, '');
    if (BANNED_NUTRITION_KEYS.has(normalized)) return key;
    const hit = containsBannedNutritionKey(nested);
    if (hit) return hit;
  }
  return null;
}

/**
 * Strictly validates an AI ingredient estimate response.
 * Rejects any payload containing calories, macros, or unknown properties.
 */
export function parseAndValidateDishEstimate(
  raw: unknown,
): { ok: true; data: AiDishEstimateResponse } | { ok: false; error: string } {
  const bannedKey = containsBannedNutritionKey(raw);
  if (bannedKey) {
    return {
      ok: false,
      error: `Rejected AI response containing nutrition field "${bannedKey}". The AI must return ingredients and amounts only.`,
    };
  }
  const parsed = AiDishEstimateResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: 'AI response did not match the ingredient-only schema.',
    };
  }
  return { ok: true, data: parsed.data };
}

/**
 * Resolves each AI-suggested ingredient (and cooking oil guess) to verified local foods
 * and computes nutrition strictly with `@calopace/engine`.
 */
export function resolveDishEstimateToEngine(
  estimate: AiDishEstimateResponse,
): EstimatedDishResult {
  const allParts = [
    ...estimate.ingredients,
    ...(estimate.cookingOilGrams > 0
      ? [{ name: 'cooking oil', grams: estimate.cookingOilGrams }]
      : []),
  ];

  const resolved: ResolvedDishIngredient[] = [];
  const nutritionParts: RoundedNutrition[] = [];

  for (const part of allParts) {
    const matched = fuzzyMatchFood(part.name, undefined, { verifiedOnly: true }) ?? fuzzyMatchFood(part.name);
    if (!matched) {
      resolved.push({
        name: part.name,
        grams: Math.round(part.grams),
        matchedFoodId: null,
        matchedFoodName: null,
        status: 'unresolved',
        nutrition: null,
      });
      continue;
    }
    const per100g = toEngineFoodPer100g(matched);
    const nutrition = scaleNutrition(per100g, part.grams);
    nutritionParts.push(nutrition);
    resolved.push({
      name: part.name,
      grams: Math.round(part.grams),
      matchedFoodId: matched.id,
      matchedFoodName: matched.name,
      status: 'resolved',
      nutrition,
    });
  }

  const totals = sumNutrition(nutritionParts);
  const divisor = Math.max(1, estimate.servings);
  const perServing: RoundedNutrition = {
    calories: Math.round(totals.calories / divisor),
    protein: Math.round((totals.protein / divisor) * 10) / 10,
    carbs: Math.round((totals.carbs / divisor) * 10) / 10,
    fat: Math.round((totals.fat / divisor) * 10) / 10,
    fiber: Math.round((totals.fiber / divisor) * 10) / 10,
  };

  return {
    label: 'Estimated from ingredients',
    dishName: estimate.dishName,
    servings: estimate.servings,
    cookingOilGrams: estimate.cookingOilGrams,
    ingredients: resolved,
    totals,
    perServing,
    unresolvedCount: resolved.filter((r) => r.status === 'unresolved').length,
  };
}

/**
 * Calls the Worker to ask AI for an ingredient-only breakdown of an unknown dish.
 * Never accepts calories/macros from the AI and never invents totals offline.
 */
export async function requestDishIngredientEstimate(options: {
  dishName: string;
  accessToken: string | null;
  aiProcessingConsent: boolean;
  fetchImpl?: typeof fetch;
}): Promise<
  { ok: true; result: EstimatedDishResult } | { ok: false; errorMessage: string }
> {
  if (!options.aiProcessingConsent) {
    return {
      ok: false,
      errorMessage: 'Enable AI Processing consent in Me → Privacy Consents to estimate dishes.',
    };
  }
  const cleanName = options.dishName.trim();
  if (!cleanName) {
    return { ok: false, errorMessage: 'Enter a dish name first.' };
  }

  const res = await callWorkerJson({
    path: '/v1/estimate-dish',
    method: 'POST',
    accessToken: options.accessToken,
    body: { dishName: cleanName },
    fetchImpl: options.fetchImpl,
  });

  if (!res.ok) {
    return {
      ok: false,
      errorMessage:
        res.errorMessage ?? 'Could not estimate this dish right now. You can build it manually.',
    };
  }

  const validated = parseAndValidateDishEstimate(res.data);
  if (!validated.ok) {
    return { ok: false, errorMessage: validated.error };
  }

  return {
    ok: true,
    result: resolveDishEstimateToEngine(validated.data),
  };
}
