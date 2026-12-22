import { describe, expect, it } from '@jest/globals';
import {
  parseAndValidateDishEstimate,
  resolveDishEstimateToEngine,
} from '@/lib/dishEstimate';

describe('Ask AI to Estimate — strict ingredient-only Zod validation & engine math', () => {
  it('accepts a valid ingredient-only response with cooking oil guess and computes totals with engine', () => {
    const valid = parseAndValidateDishEstimate({
      dishName: 'Homemade Chicken Rice Bowl',
      servings: 1,
      cookingOilGrams: 10,
      ingredients: [
        { name: 'chicken breast', grams: 150 },
        { name: 'white rice', grams: 180 },
      ],
    });
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const resolved = resolveDishEstimateToEngine(valid.data);
    expect(resolved.label).toBe('Estimated from ingredients');
    expect(resolved.cookingOilGrams).toBe(10);
    expect(resolved.totals.calories).toBeGreaterThan(0);
    expect(resolved.ingredients.some((i) => i.status === 'resolved')).toBe(true);
  });

  it('rejects any AI response that contains calories or macros', () => {
    const withCalories = parseAndValidateDishEstimate({
      dishName: 'Mystery Dish',
      servings: 1,
      cookingOilGrams: 5,
      calories: 450,
      ingredients: [{ name: 'rice', grams: 150 }],
    });
    expect(withCalories.ok).toBe(false);
    if (!withCalories.ok) {
      expect(withCalories.error).toContain('calories');
    }

    const withNestedMacro = parseAndValidateDishEstimate({
      dishName: 'Mystery Dish',
      servings: 1,
      cookingOilGrams: 5,
      ingredients: [{ name: 'rice', grams: 150, protein: 4 }],
    });
    expect(withNestedMacro.ok).toBe(false);
    if (!withNestedMacro.ok) {
      expect(withNestedMacro.error).toContain('protein');
    }

    const withExtraKey = parseAndValidateDishEstimate({
      dishName: 'Mystery Dish',
      servings: 1,
      cookingOilGrams: 5,
      surpriseField: true,
      ingredients: [{ name: 'rice', grams: 150 }],
    });
    expect(withExtraKey.ok).toBe(false);
  });
});
