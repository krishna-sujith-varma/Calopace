import { scaleNutrition, type RoundedNutrition } from '@calopace/engine';
import { LOCAL_FOOD_CATALOG, toEngineFoodPer100g, type FoodCatalogItem } from './catalog';

export interface MacroMealSuggestion {
  id: string;
  name: string;
  servingLabel: string;
  grams: number;
  nutrition: RoundedNutrition | null;
}

/**
 * Picks up to 3 verified catalog foods/dishes deterministically that fit within
 * today's remaining macros. The AI never picks or invents nutrition numbers.
 * When `hideCalories` is true (blocked/sensitive), returns nutrition: null.
 */
export function pickMealsWithinRemainingMacros(input: {
  remainingCalories: number | null;
  remainingProteinGrams: number | null;
  hideCalories: boolean;
  allergens?: ReadonlyArray<string>;
}): MacroMealSuggestion[] {
  const allergenSet = new Set((input.allergens ?? []).map((a) => a.toLowerCase()));
  const maxCal =
    !input.hideCalories && input.remainingCalories !== null && input.remainingCalories > 0
      ? input.remainingCalories
      : 600;

  const candidates: Array<{ food: FoodCatalogItem; grams: number; nutrition: RoundedNutrition }> =
    [];

  for (const food of LOCAL_FOOD_CATALOG) {
    if (!food.is_verified) continue;
    const lowerName = food.name.toLowerCase();
    if (
      Array.from(allergenSet).some(
        (allergen) => allergen && lowerName.includes(allergen),
      )
    ) {
      continue;
    }
    const grams = food.serving_grams > 0 ? food.serving_grams : 100;
    const nutrition = scaleNutrition(toEngineFoodPer100g(food), grams);
    if (nutrition.calories <= 0 || nutrition.calories > maxCal) continue;
    candidates.push({ food, grams, nutrition });
  }

  // Prefer higher protein density within remaining budget
  candidates.sort((a, b) => b.nutrition.protein - a.nutrition.protein);

  return candidates.slice(0, 3).map((c) => ({
    id: c.food.id,
    name: c.food.name,
    servingLabel: `${Math.round(c.grams)} g`,
    grams: Math.round(c.grams),
    nutrition: input.hideCalories ? null : c.nutrition,
  }));
}

export function formatWhatShouldIEatReply(input: {
  suggestions: ReadonlyArray<MacroMealSuggestion>;
  hideCalories: boolean;
  remainingCalories: number | null;
  remainingProteinGrams: number | null;
}): string {
  if (input.suggestions.length === 0) {
    return input.hideCalories
      ? 'Choose a balanced meal with whole foods, steady protein, and fiber.'
      : 'No single verified dish fits tightly into the remaining target — try a light protein-forward snack or search in Food.';
  }
  const lines = input.suggestions.map((s) => {
    if (input.hideCalories || !s.nutrition) {
      return `• ${s.name} (${s.servingLabel})`;
    }
    return `• ${s.name} (${s.servingLabel}) — ${s.nutrition.calories} kcal, ${s.nutrition.protein}g protein`;
  });
  if (input.hideCalories) {
    return `Here are balanced options from your verified catalog:\n${lines.join('\n')}`;
  }
  const header =
    input.remainingCalories !== null && input.remainingProteinGrams !== null
      ? `Options within your remaining ~${input.remainingCalories} kcal (${input.remainingProteinGrams}g protein left):`
      : 'High-protein options from your verified catalog:';
  return `${header}\n${lines.join('\n')}`;
}

export function getContextualQuickPrompts(options: { hideCalories: boolean }): string[] {
  if (options.hideCalories) {
    return [
      'What should I eat?',
      '2 rotis and a katori dal for dinner',
      'bench 60 kg 3 sets of 8',
    ];
  }
  return [
    'What should I eat?',
    'Why did my target change?',
    '2 rotis and a katori dal for dinner',
    'bench 60 kg 3 sets of 8',
  ];
}

export function formatTargetChangeExplanation(input: {
  engineReason: string | null;
  hideCalories: boolean;
}): string {
  if (input.hideCalories) {
    return 'Nutrition targets are hidden for your safety settings. Focus on regular, nourishing meals and comfortable movement.';
  }
  if (!input.engineReason) {
    return 'Your target has not changed recently. Check-ins adjust gradually only when enough weigh-ins are logged over 14 days.';
  }
  return `Latest target adjustment from the plan engine: ${input.engineReason}`;
}
