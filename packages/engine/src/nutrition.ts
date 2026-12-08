/**
 * Deterministic Nutrition Scaling, Household Unit Conversions, and Day/Meal Rounding Engine.
 *
 * Single source of truth used by Manual Logging, Photo Scan, Recipe Builder, My Meals,
 * and AI Easy Log.
 *
 * Rounding rule:
 *   - Sum unrounded values across items first, THEN round:
 *     - calories -> whole number (Math.round)
 *     - macros (protein, carbs, fat, fiber) -> 1 decimal place
 *
 * Pure functions. Zero network calls or PII.
 */

export interface NutritionPer100g {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g?: number;
  serving_size?: number;
}

export interface UnroundedNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface RoundedNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface HouseholdServingOption {
  name: string;
  grams: number;
}

export const DEFAULT_HOUSEHOLD_GRAMS: Record<string, number> = {
  g: 1,
  gram: 1,
  grams: 1,
  ml: 1,
  milliliter: 1,
  milliliters: 1,
  kg: 1000,
  oz: 28.35,
  ounce: 28.35,
  ounces: 28.35,
  'fl oz': 29.57,
  floz: 29.57,
  lb: 453.59,
  lbs: 453.59,
  katori: 150,
  katoris: 150,
  bowl: 200,
  bowls: 200,
  plate: 250,
  plates: 250,
  cup: 160,
  cups: 160,
  glass: 250,
  glasses: 250,
  tbsp: 15,
  tablespoon: 15,
  tablespoons: 15,
  spoon: 15,
  spoons: 15,
  tsp: 5,
  teaspoon: 5,
  teaspoons: 5,
  scoop: 30,
  scoops: 30,
  roti: 35,
  rotis: 35,
  phulka: 35,
  phulkas: 35,
  chapati: 35,
  chapatis: 35,
  paratha: 60,
  parathas: 60,
  idli: 40,
  idlis: 40,
  dosa: 90,
  dosas: 90,
  egg: 50,
  eggs: 50,
  slice: 30,
  slices: 30,
  handful: 28,
  fillet: 178,
  banana: 118,
  bananas: 118,
  piece: 100,
  pieces: 100,
};

function assertPositiveFinite(value: number, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${fieldName} must be a positive finite number (received ${String(value)})`);
  }
  return value;
}

function assertNonNegativeFinite(value: number, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(
      `${fieldName} must be a non-negative finite number (received ${String(value)})`,
    );
  }
  return value;
}

/** Rounds energy to whole kcal. */
export function roundCalories(kcal: number): number {
  assertNonNegativeFinite(kcal, 'calories');
  return Math.round(kcal);
}

/** Rounds a macronutrient or fiber value to 1 decimal place. */
export function roundMacro(grams: number): number {
  assertNonNegativeFinite(grams, 'macro');
  return Math.round(grams * 10) / 10;
}

/** Applies Calopace canonical rounding (whole kcal, 1-decimal macros). */
export function roundNutritionTotals(totals: UnroundedNutrition): RoundedNutrition {
  return {
    calories: roundCalories(totals.calories),
    protein: roundMacro(totals.protein),
    carbs: roundMacro(totals.carbs),
    fat: roundMacro(totals.fat),
    fiber: roundMacro(totals.fiber),
  };
}

/**
 * Scales food nutrition linearly from its reference base (default 100g) to `grams`
 * WITHOUT rounding, so multi-item meals/days can sum unrounded values first.
 */
export function scaleNutritionUnrounded(
  foodPer100g: NutritionPer100g,
  grams: number,
): UnroundedNutrition {
  const safeGrams = assertPositiveFinite(grams, 'grams');
  const baseGrams =
    foodPer100g.serving_size !== undefined
      ? assertPositiveFinite(foodPer100g.serving_size, 'serving_size')
      : 100;

  const cal = assertNonNegativeFinite(foodPer100g.calories, 'calories');
  const protein = assertNonNegativeFinite(foodPer100g.protein_g, 'protein_g');
  const carbs = assertNonNegativeFinite(foodPer100g.carbs_g, 'carbs_g');
  const fat = assertNonNegativeFinite(foodPer100g.fat_g, 'fat_g');
  const fiber = assertNonNegativeFinite(foodPer100g.fiber_g ?? 0, 'fiber_g');

  const factor = safeGrams / baseGrams;
  return {
    calories: cal * factor,
    protein: protein * factor,
    carbs: carbs * factor,
    fat: fat * factor,
    fiber: fiber * factor,
  };
}

/**
 * Scales food nutrition from reference per-100g (or `serving_size`) to `grams`,
 * returning canonically rounded kcal (whole number) and macros (1 decimal).
 */
export function scaleNutrition(foodPer100g: NutritionPer100g, grams: number): RoundedNutrition {
  return roundNutritionTotals(scaleNutritionUnrounded(foodPer100g, grams));
}

const UNIT_SERVING_ALIASES: Record<string, string[]> = {
  tbsp: ['tablespoon', 'tbsp'],
  tablespoons: ['tablespoon'],
  tsp: ['teaspoon', 'tsp'],
  teaspoons: ['teaspoon'],
  roti: ['roti', 'phulka', 'chapati'],
  rotis: ['roti', 'phulka', 'chapati'],
  chapati: ['roti', 'phulka', 'chapati'],
  chapatis: ['roti', 'phulka', 'chapati'],
  phulka: ['phulka', 'roti'],
  phulkas: ['phulka', 'roti'],
  katoris: ['katori'],
  bowls: ['bowl'],
  cups: ['cup'],
  idlis: ['idli'],
  dosas: ['dosa'],
  eggs: ['egg'],
  scoops: ['scoop'],
};

function normalizeUnitToken(rawUnit: string): string {
  return rawUnit
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Converts a quantity + unit into grams using food-specific household serving weights first,
 * then canonical Indian & international household unit defaults.
 */
export function resolveHouseholdGrams(
  quantity: number,
  unit: string,
  foodServings?: ReadonlyArray<HouseholdServingOption>,
  defaultServingGrams = 100,
): { grams: number; resolvedUnit: string } {
  const safeQty = assertPositiveFinite(quantity, 'quantity');
  const fallbackBase = assertPositiveFinite(defaultServingGrams, 'defaultServingGrams');
  const norm = normalizeUnitToken(unit || 'serving');

  if (!norm) {
    return { grams: Math.round(safeQty * fallbackBase * 100) / 100, resolvedUnit: 'serving' };
  }

  // Exact direct mass/volume units always override household labels ("150 g", "200 ml", "8 fl oz", "4 oz")
  if (norm.includes('fl oz') || norm.includes('fluid ounce')) {
    return { grams: Math.round(safeQty * 29.57 * 100) / 100, resolvedUnit: 'fl oz' };
  }
  const tokens = norm.split(' ');
  for (const tok of tokens) {
    if (
      tok === 'g' ||
      tok === 'gram' ||
      tok === 'grams' ||
      tok === 'ml' ||
      tok === 'milliliter' ||
      tok === 'milliliters'
    ) {
      return { grams: Math.round(safeQty * 100) / 100, resolvedUnit: tok === 'ml' ? 'ml' : 'g' };
    }
    if (tok === 'oz' || tok === 'ounce' || tok === 'ounces') {
      return { grams: Math.round(safeQty * 28.35 * 100) / 100, resolvedUnit: 'oz' };
    }
    if (tok === 'floz') {
      return { grams: Math.round(safeQty * 29.57 * 100) / 100, resolvedUnit: 'fl oz' };
    }
    if (tok === 'kg') {
      return { grams: Math.round(safeQty * 1000 * 100) / 100, resolvedUnit: 'kg' };
    }
  }

  // Match against verified food household servings (e.g., "1 standard katori" -> 150g, "1 phulka" -> 35g)
  if (foodServings && foodServings.length > 0) {
    const matchedServing = foodServings.find((opt) => {
      const optNorm = normalizeUnitToken(opt.name);
      return tokens.some((tok) => {
        if (tok.length < 2) return false;
        const candidates = UNIT_SERVING_ALIASES[tok] ?? [tok];
        return candidates.some((c) => optNorm.includes(c));
      });
    });
    if (matchedServing && Number.isFinite(matchedServing.grams) && matchedServing.grams > 0) {
      // Handle serving descriptors like "2 idlis (serving)" whose stored grams represent 2 units
      const countMatch = normalizeUnitToken(matchedServing.name).match(/^(\d+)\s+/);
      const divisor = countMatch ? Math.max(1, Number.parseInt(countMatch[1]!, 10)) : 1;
      const perSingleGrams = matchedServing.grams / divisor;
      return {
        grams: Math.round(safeQty * perSingleGrams * 100) / 100,
        resolvedUnit: matchedServing.name,
      };
    }
  }

  for (const tok of tokens) {
    const mapped = DEFAULT_HOUSEHOLD_GRAMS[tok];
    if (mapped !== undefined) {
      return {
        grams: Math.round(safeQty * mapped * 100) / 100,
        resolvedUnit: tok,
      };
    }
  }

  return {
    grams: Math.round(safeQty * fallbackBase * 100) / 100,
    resolvedUnit: unit.trim() || 'serving',
  };
}

/**
 * Sums an array of nutrition entries in unrounded space, applying final rounding once at the end.
 */
export function sumNutrition(items: ReadonlyArray<Partial<UnroundedNutrition>>): RoundedNutrition {
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let fiber = 0;

  for (const item of items) {
    calories += assertNonNegativeFinite(item.calories ?? 0, 'calories');
    protein += assertNonNegativeFinite(item.protein ?? 0, 'protein');
    carbs += assertNonNegativeFinite(item.carbs ?? 0, 'carbs');
    fat += assertNonNegativeFinite(item.fat ?? 0, 'fat');
    fiber += assertNonNegativeFinite(item.fiber ?? 0, 'fiber');
  }

  return roundNutritionTotals({ calories, protein, carbs, fat, fiber });
}

/**
 * Computes exact recipe nutrition totals and per-serving nutrition using unrounded summation.
 */
export function computeRecipePerServing(
  ingredients: ReadonlyArray<{ food: NutritionPer100g; grams: number }>,
  totalServings: number,
): {
  total: RoundedNutrition;
  perServing: RoundedNutrition;
  perServingUnrounded: UnroundedNutrition;
  totalGrams: number;
} {
  if (!ingredients || ingredients.length === 0) {
    throw new Error('At least one ingredient is required to build a recipe');
  }
  const servingsCount = assertPositiveFinite(totalServings, 'totalServings');

  let totalCal = 0;
  let totalPro = 0;
  let totalCarb = 0;
  let totalFat = 0;
  let totalFiber = 0;
  let totalGrams = 0;

  for (const ing of ingredients) {
    const safeGrams = assertPositiveFinite(ing.grams, 'ingredient grams');
    const scaled = scaleNutritionUnrounded(ing.food, safeGrams);
    totalCal += scaled.calories;
    totalPro += scaled.protein;
    totalCarb += scaled.carbs;
    totalFat += scaled.fat;
    totalFiber += scaled.fiber;
    totalGrams += safeGrams;
  }

  const perServingUnrounded: UnroundedNutrition = {
    calories: totalCal / servingsCount,
    protein: totalPro / servingsCount,
    carbs: totalCarb / servingsCount,
    fat: totalFat / servingsCount,
    fiber: totalFiber / servingsCount,
  };

  return {
    total: roundNutritionTotals({
      calories: totalCal,
      protein: totalPro,
      carbs: totalCarb,
      fat: totalFat,
      fiber: totalFiber,
    }),
    perServing: roundNutritionTotals(perServingUnrounded),
    perServingUnrounded,
    totalGrams: Math.round(totalGrams * 100) / 100,
  };
}

export interface DishIngredientInput {
  name: string;
  food: NutritionPer100g;
  grams: number;
  isOil?: boolean;
}

export interface DishIngredientBreakdown {
  name: string;
  grams: number;
  isOil: boolean;
  nutrition: RoundedNutrition;
}

/**
 * Computes nutrition for a home-style dish template with editable oil/ghee grams
 * and optional portion scaling (all math strictly delegates to scaleNutritionUnrounded).
 */
export function computeDishTemplateNutrition(
  ingredients: ReadonlyArray<DishIngredientInput>,
  options?: {
    overrideOilGrams?: number;
    overrideIngredients?: Readonly<Record<string, number>>;
    yieldFactor?: number;
    targetPortionGrams?: number;
  },
): {
  total: RoundedNutrition;
  per100g: NutritionPer100g;
  totalGrams: number;
  oilGrams: number;
  breakdown: DishIngredientBreakdown[];
} {
  if (!ingredients || ingredients.length === 0) {
    throw new Error('At least one ingredient is required for a dish template');
  }

  const adjustedBase = ingredients.map((ing) => {
    const overrideIng = options?.overrideIngredients?.[ing.name];
    const nextGrams =
      overrideIng !== undefined
        ? assertNonNegativeFinite(overrideIng, `overrideIngredients[${ing.name}]`)
        : ing.isOil && options?.overrideOilGrams !== undefined
          ? assertNonNegativeFinite(options.overrideOilGrams, 'overrideOilGrams')
          : assertNonNegativeFinite(ing.grams, 'ingredient grams');
    return {
      ...ing,
      grams: nextGrams,
    };
  });

  const baseTotalGrams = adjustedBase.reduce((acc, ing) => acc + ing.grams, 0);
  if (baseTotalGrams <= 0) {
    throw new Error('Dish template total grams must be positive');
  }

  const yieldFactor =
    options?.yieldFactor !== undefined
      ? assertPositiveFinite(options.yieldFactor, 'yieldFactor')
      : 1;
  const cookedTotalGrams = baseTotalGrams * yieldFactor;

  const targetTotalGrams =
    options?.targetPortionGrams !== undefined
      ? assertPositiveFinite(options.targetPortionGrams, 'targetPortionGrams')
      : cookedTotalGrams;
  const portionFactor = targetTotalGrams / cookedTotalGrams;

  let unroundedCalories = 0;
  let unroundedProtein = 0;
  let unroundedCarbs = 0;
  let unroundedFat = 0;
  let unroundedFiber = 0;
  let oilGrams = 0;
  const breakdown: DishIngredientBreakdown[] = [];

  for (const ing of adjustedBase) {
    const scaledGrams = ing.grams * portionFactor;
    if (ing.isOil) oilGrams += scaledGrams;
    const unrounded =
      scaledGrams > 0
        ? scaleNutritionUnrounded(ing.food, scaledGrams)
        : { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

    unroundedCalories += unrounded.calories;
    unroundedProtein += unrounded.protein;
    unroundedCarbs += unrounded.carbs;
    unroundedFat += unrounded.fat;
    unroundedFiber += unrounded.fiber;

    breakdown.push({
      name: ing.name,
      grams: Math.round(scaledGrams * 10) / 10,
      isOil: Boolean(ing.isOil),
      nutrition: roundNutritionTotals(unrounded),
    });
  }

  const per100Factor = 100 / targetTotalGrams;
  return {
    total: roundNutritionTotals({
      calories: unroundedCalories,
      protein: unroundedProtein,
      carbs: unroundedCarbs,
      fat: unroundedFat,
      fiber: unroundedFiber,
    }),
    per100g: {
      calories: Math.round(unroundedCalories * per100Factor * 100) / 100,
      protein_g: Math.round(unroundedProtein * per100Factor * 100) / 100,
      carbs_g: Math.round(unroundedCarbs * per100Factor * 100) / 100,
      fat_g: Math.round(unroundedFat * per100Factor * 100) / 100,
      fiber_g: Math.round(unroundedFiber * per100Factor * 100) / 100,
    },
    totalGrams: Math.round(targetTotalGrams * 10) / 10,
    oilGrams: Math.round(oilGrams * 10) / 10,
    breakdown,
  };
}

export type FoodTrustLevel = 'verified' | 'recipe' | 'package' | 'user' | 'estimate';

const NON_BRAND_USDA_ACRONYMS = new Set(['USDA', 'BBQ', 'MSG', 'UHT', 'RTE', 'IQF', 'PH']);
const KNOWN_USDA_RESTAURANT_BRAND_RE =
  /^(fast\s*foods?|restaurant)\b|\b(mcdonald'?s?|burger\s*king|wendy'?s?|wend'?ys|kfc|taco\s*bell|subway|applebee'?s?|olive\s*garden|carrabba'?s?|denny'?s?|cracker\s*barrel|chili'?s|popeyes|chick-fil-a|domino'?s?|pizza\s*hut|papa\s*john'?s?|on\s*the\s*border|friday'?s|arby'?s|little\s*caesars|sonic|dairy\s*queen|panda\s*express|outback|red\s*lobster|keebler|kellogg'?s?|nabisco|kraft|campbell'?s?|mars\s*snackfood|hershey'?s?|nestle|frito-lay|pepperidge\s*farm|general\s*mills|quaker|abbott|arizona|lipton|nestea|snapple|pepsi|mission\s*foods|archway|oscar\s*mayer|hormel|heinz|smucker'?s?|gatorade|ensure|eas|gerber|calistoga|evian|perrier|poland\s*spring|crystal\s*geyser|dannon|banquet)\b/i;

/**
 * Identifies USDA SR Legacy restaurant/fast-food/branded entries so they can be badged
 * "Restaurant/brand (USDA, older data)" and ranked below generic foods & standard recipes.
 */
export function isUsdaRestaurantOrBrandName(rawName: string): boolean {
  const trimmed = rawName.trim();
  if (!trimmed) return false;
  if (KNOWN_USDA_RESTAURANT_BRAND_RE.test(trimmed)) return true;
  const parts = trimmed
    .replace(/\([^)]*\)/g, '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.some(
    (p, idx) =>
      idx <= 1 &&
      p.length >= 4 &&
      /^[A-Z0-9'&.\-\s]+$/.test(p) &&
      /[A-Z]{2,}/.test(p) &&
      !NON_BRAND_USDA_ACRONYMS.has(p),
  );
}

export function formatFoodTrustLabel(
  trustLevel: FoodTrustLevel,
  options?: { isRestaurantBrand?: boolean },
): string {
  if (options?.isRestaurantBrand && trustLevel === 'verified') {
    return 'Restaurant/brand (USDA, older data)';
  }
  switch (trustLevel) {
    case 'verified':
      return 'Verified (USDA)';
    case 'recipe':
      return 'Standard recipe (estimate)';
    case 'package':
      return 'Packaged (Barcode)';
    case 'user':
      return 'My Food (Private)';
    case 'estimate':
      return 'Estimate';
  }
}

export interface FoodQualityGateInput {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g?: number;
  alcohol_g?: number;
  serving_size?: number;
  cooking_state?: string | null;
}

export interface FoodQualityGateResult {
  passed: boolean;
  reasons: string[];
  computedAtwaterKcal: number;
  relativeError: number;
}

/**
 * Enforces food nutrition quality & plausibility gates BEFORE indexing or logging:
 *  - Per-100g plausibility: 0 <= kcal <= 920 (fats ~900), 0 <= macros/fiber <= 100g, sum <= 105g
 *  - Cooking state present ('cooked' | 'raw' | 'as_is')
 *  - Atwater check: 4P + 4C + 9F (+ 7*alcohol) within 15% of stated kcal,
 *    accounting cleanly for dietary fiber & high-moisture/low-kcal spices/broths (<= 8 kcal abs)
 */
export function evaluateFoodQualityGate(input: FoodQualityGateInput): FoodQualityGateResult {
  const reasons: string[] = [];
  const scale =
    input.serving_size !== undefined &&
    Number.isFinite(input.serving_size) &&
    input.serving_size > 0
      ? 100 / input.serving_size
      : 1;

  const cal = Number(input.calories) * scale;
  const p = Number(input.protein_g) * scale;
  const c = Number(input.carbs_g) * scale;
  const f = Number(input.fat_g) * scale;
  const fiber = Number(input.fiber_g ?? 0) * scale;
  const alc = Number(input.alcohol_g ?? 0) * scale;

  const vals = [cal, p, c, f, fiber, alc];
  if (vals.some((v) => !Number.isFinite(v) || v < 0)) {
    reasons.push('non_finite_or_negative_nutrient');
  }
  if (cal > 920) {
    reasons.push(`calories_exceeds_plausible_920_per_100g:${Math.round(cal)}`);
  }
  if (p > 100 || c > 100 || f > 100 || fiber > 100) {
    reasons.push('macro_exceeds_100g_per_100g');
  }
  if (p + c + f + alc > 106) {
    reasons.push(`macro_sum_exceeds_106g:${(p + c + f + alc).toFixed(1)}`);
  }
  if (
    input.cooking_state !== 'cooked' &&
    input.cooking_state !== 'raw' &&
    input.cooking_state !== 'as_is'
  ) {
    reasons.push(`invalid_cooking_state:${String(input.cooking_state)}`);
  }

  // Standard 4P+4C+9F+7A and net-digestible-fiber blend [min..max] to accommodate insoluble/soluble fiber
  const rawAtwater = 4 * p + 4 * c + 9 * f + 7 * alc;
  const deductibleFiber = Math.min(c, Math.max(0, fiber));
  const fiberAdjustedAtwater =
    4 * p + 4 * (c - deductibleFiber) + 2 * deductibleFiber + 9 * f + 7 * alc;
  const zeroFiberAtwater = 4 * p + 4 * (c - deductibleFiber) + 9 * f + 7 * alc;
  const lowBound = Math.min(rawAtwater, fiberAdjustedAtwater, zeroFiberAtwater);
  const highBound = Math.max(rawAtwater, fiberAdjustedAtwater, zeroFiberAtwater);

  // Closest distance from stated calories to the valid physiological Atwater interval
  const intervalDelta = cal < lowBound ? lowBound - cal : cal > highBound ? cal - highBound : 0;
  const denom = Math.max(cal, rawAtwater, 1);
  const relativeError = Math.round((intervalDelta / denom) * 1000) / 1000;

  if (reasons.length === 0) {
    // Allow 15% relative error or <= 8 kcal absolute variance for very low energy foods (< 40 kcal/100g)
    const maxAllowedDelta = cal < 40 ? Math.max(8, denom * 0.15) : denom * 0.15;
    // Note: pure alcoholic beverages may not report alcohol_g separately in SR Legacy; if cal > 4P+4C+9F and
    // residual is pure ethanol density (~7 kcal/g) on zero/low fat & protein beverage-level totals (< 400 kcal),
    // allow explicit alcohol_g or flag when completely unexplainable.
    if (intervalDelta > maxAllowedDelta) {
      reasons.push(
        `atwater_mismatch:stated=${Math.round(cal)},atwater=${Math.round(rawAtwater)},err=${Math.round(relativeError * 100)}%`,
      );
    }
  }

  return {
    passed: reasons.length === 0,
    reasons,
    computedAtwaterKcal: Math.round(rawAtwater),
    relativeError,
  };
}

export interface QuantitySanityWarning {
  warning: string;
  suggestedGrams?: number;
}

/**
 * Flags implausibly huge single food quantities (e.g., typo "2500" -> "Did you mean 250 g?").
 */
export function checkQuantitySanity(
  grams: number,
  foodName: string,
  unit = 'g',
): QuantitySanityWarning | null {
  if (!Number.isFinite(grams) || grams <= 0) return null;
  const normUnit = unit.trim().toLowerCase();
  const isFluid = normUnit === 'ml' || normUnit === 'fl oz' || normUnit === 'glass';
  const threshold = isFluid ? 3000 : 1200;
  if (grams <= threshold) return null;

  const tenth = Math.round(grams / 10);
  if (tenth >= 15 && tenth <= 900) {
    return {
      warning: `${Math.round(grams)} ${isFluid ? 'ml' : 'g'} of ${foodName} looks unusually large — did you mean ${tenth} ${isFluid ? 'ml' : 'g'}?`,
      suggestedGrams: tenth,
    };
  }
  return {
    warning: `${Math.round(grams)} ${isFluid ? 'ml' : 'g'} of ${foodName} is unusually high for one entry — please verify the amount.`,
  };
}

export const GLOBAL_FOOD_UNITS = [
  'g',
  'oz',
  'ml',
  'fl oz',
  'cup',
  'glass',
  'plate',
  'tbsp',
  'tsp',
  'piece',
  'slice',
  'serving',
] as const;

export const SOUTH_ASIAN_REGIONAL_UNITS = ['katori', 'roti'] as const;

const SOUTH_ASIAN_COUNTRIES = new Set(['IN', 'PK', 'BD', 'NP', 'LK', 'BT']);
const SOUTH_ASIAN_CUISINES = new Set([
  'south_asian',
  'south_indian',
  'andhra',
  'telangana',
  'hyderabadi',
  'tamil',
  'kerala',
  'karnataka',
  'north_indian',
  'punjabi',
  'rajasthani',
  'gujarati',
  'bengali',
  'maharashtrian',
  'indian_street_food',
  'pan_indian',
]);

/**
 * Returns global food units always, plus regional household units ('katori', 'roti')
 * ONLY when matching South Asian country or cuisine context.
 */
export function getFoodUnitsForRegion(options?: {
  countryCode?: string | null;
  userCuisines?: ReadonlyArray<string>;
  foodCuisines?: ReadonlyArray<string>;
}): string[] {
  const units: string[] = [...GLOBAL_FOOD_UNITS];
  const country = options?.countryCode?.trim().toUpperCase();
  const hasSouthAsian =
    (country ? SOUTH_ASIAN_COUNTRIES.has(country) : false) ||
    (options?.userCuisines ?? []).some((c) => SOUTH_ASIAN_CUISINES.has(c.toLowerCase())) ||
    (options?.foodCuisines ?? []).some((c) => SOUTH_ASIAN_CUISINES.has(c.toLowerCase()));

  if (hasSouthAsian) {
    units.push(...SOUTH_ASIAN_REGIONAL_UNITS);
  }
  return units;
}

/**
 * Derives an optional 2-letter region code from a device locale string (no 'IN' hard-coded default!).
 * Returns null if the locale carries no valid ISO-3166 region subtag.
 */
export function deriveCountryCodeFromLocale(localeString?: string): string | null {
  try {
    const raw =
      localeString ??
      (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function'
        ? Intl.DateTimeFormat().resolvedOptions().locale
        : '');
    if (!raw) return null;
    // Match BCP-47 region subtag e.g. en-US, en_IN, pt-BR (skipping script subtags like Hans)
    const parts = raw.replace(/_/g, '-').split('-');
    for (let i = 1; i < parts.length; i += 1) {
      const part = parts[i];
      if (part && /^[A-Za-z]{2}$/.test(part)) {
        return part.toUpperCase();
      }
    }
    return null;
  } catch {
    return null;
  }
}

export interface DefaultPortionFoodInput {
  name: string;
  servings?: ReadonlyArray<HouseholdServingOption>;
  serving_size?: number;
  default_portion_grams?: number;
}

export interface RememberedFoodPortionInput {
  quantity: number;
  unit: string;
  grams: number;
  oilGrams?: number;
}

export interface ResolvedDefaultFoodPortion {
  quantity: number;
  unit: string;
  grams: number;
  reason: 'remembered' | 'natural_serving' | 'grams_default';
}

const COUNTED_NATURAL_ITEM_RE =
  /\b(omelette|omelet|roti|rotis|phulka|phulkas|chapati|chapatis|paratha|parathas|idli|idlis|dosa|dosas|vada|vadas|samosa|samosas|pancake|pancakes|burger|cheeseburger|sandwich|wrap|roll|quesadilla|slice|toast|bread|bun|tortilla|egg|eggs|curd|dahi|yogurt|milk|lassi|chaas|smoothie|shake|scoop|banana|apple|orange|pear|peach|cookie|muffin)\b/i;

const WEIGHED_FOOD_NAME_RE =
  /\b(rice|chicken|beef|pork|lamb|mutton|turkey|fish|salmon|tuna|shrimp|prawn|oats|oatmeal|pasta|spaghetti|noodles|quinoa|bulgur|couscous|flour|curry|dal|masala|rajma|chole|chana|lentil|beans|paneer|tofu|spinach|broccoli|carrot|onion|tomato|potato|peas|cauliflower|okra|eggplant|mushroom|cabbage|pepper|salad|oil|ghee|butter|cheese|honey|sugar)\b/i;

const NON_WHOLE_EGG_RE = /\b(noodle|noodles|fried rice|eggplant)\b/i;

function inferCanonicalUnitFromServingLabel(
  label: string,
  foodName: string,
): { unit: string; count: number } | null {
  const lower = label.toLowerCase();
  const countMatch = lower.match(/^(\d+(?:\.\d+)?)\s+/);
  const count = countMatch ? Math.max(1, Number.parseFloat(countMatch[1]!)) : 1;

  if (/\b(roti|phulka|chapati)\b/i.test(lower)) return { unit: 'roti', count };
  if (/\bslice\b/i.test(lower)) return { unit: 'slice', count };
  if (/\bcup\b/i.test(lower)) return { unit: 'cup', count };
  if (/\bkatori\b/i.test(lower)) return { unit: 'katori', count };
  if (/\b(tbsp|tablespoon)\b/i.test(lower)) return { unit: 'tbsp', count };
  if (/\b(tsp|teaspoon)\b/i.test(lower)) return { unit: 'tsp', count };
  if (/\b(piece|pcs?|pc|idli|vada|samosa|large|medium|small|whole|egg)\b/i.test(lower)) {
    return { unit: 'piece', count };
  }
  if (
    /\b(omelette|omelet|dosa|paratha|pancake|burger|sandwich|wrap|roll|quesadilla|serving|bowl|glass|scoop)\b/i.test(
      lower,
    ) ||
    COUNTED_NATURAL_ITEM_RE.test(foodName)
  ) {
    return { unit: 'serving', count };
  }
  return null;
}

/**
 * Resolves the smart default portion & unit for adding a food:
 * 1) Remembered last-used portion for this user always wins.
 * 2) Foods whose primary serving is a natural household unit (egg, cup of curd/yogurt,
 *    slice, roti, piece, omelette, etc.) default to that natural unit.
 * 3) Weighed foods (rice, chicken, vegetables, oils, oats, curries, etc.) default to grams ('g').
 */
export function resolveDefaultFoodPortion(
  food: DefaultPortionFoodInput,
  remembered?: RememberedFoodPortionInput | null,
): ResolvedDefaultFoodPortion {
  if (
    remembered &&
    Number.isFinite(remembered.quantity) &&
    remembered.quantity > 0 &&
    Number.isFinite(remembered.grams) &&
    remembered.grams > 0 &&
    remembered.unit
  ) {
    return {
      quantity: Math.round(remembered.quantity * 100) / 100,
      unit: remembered.unit,
      grams: Math.round(remembered.grams * 10) / 10,
      reason: 'remembered',
    };
  }

  const servings = food.servings ?? [];
  const primaryServing = servings[0];
  const fallbackGrams =
    Math.round(
      (food.default_portion_grams ?? primaryServing?.grams ?? food.serving_size ?? 100) * 10,
    ) / 10;

  const isWholeEgg = /\b(egg|eggs)\b/i.test(food.name) && !NON_WHOLE_EGG_RE.test(food.name);
  const isCountedNatural =
    COUNTED_NATURAL_ITEM_RE.test(food.name) &&
    (isWholeEgg ||
      !WEIGHED_FOOD_NAME_RE.test(food.name) ||
      /\b(omelette|omelet|roti|phulka|chapati|paratha|idli|dosa|vada|samosa|pancake|burger|sandwich|wrap|roll|quesadilla|slice|toast|bread|bun|tortilla|curd|dahi|yogurt|milk|lassi|chaas|smoothie)\b/i.test(
        food.name,
      ));

  if (isCountedNatural) {
    // Whole eggs: prefer "large"/"medium"/"whole"/"egg" serving before USDA "1 tbsp" chopped egg
    if (isWholeEgg && !/\b(omelette|omelet)\b/i.test(food.name)) {
      const eggServing =
        servings.find((s) => /\b(large|whole|egg|medium)\b/i.test(s.name)) ?? primaryServing;
      const singleGrams =
        eggServing && eggServing.grams >= 30 && eggServing.grams <= 80 ? eggServing.grams : 50;
      return {
        quantity: 1,
        unit: 'piece',
        grams: Math.round(singleGrams * 10) / 10,
        reason: 'natural_serving',
      };
    }

    // Yogurt / curd / milk / lassi / chaas: prefer "cup" natural unit even when USDA servings[] is empty
    if (
      /\b(curd|dahi|yogurt|milk|lassi|chaas)\b/i.test(food.name) &&
      !/\bcheese\b/i.test(food.name)
    ) {
      const cupServing = servings.find((s) => /\bcup\b/i.test(s.name));
      const grams =
        cupServing?.grams ??
        (primaryServing && /\bcup\b/i.test(primaryServing.name)
          ? primaryServing.grams
          : /\b(curd|dahi)\b/i.test(food.name)
            ? 200
            : 245);
      return {
        quantity: 1,
        unit: 'cup',
        grams: Math.round(grams * 10) / 10,
        reason: 'natural_serving',
      };
    }

    // Roti / phulka / chapati
    if (/\b(roti|phulka|chapati)\b/i.test(food.name)) {
      const rotiServing = servings.find((s) => /\b(roti|phulka|chapati)\b/i.test(s.name));
      return {
        quantity: 1,
        unit: 'roti',
        grams: Math.round((rotiServing?.grams ?? food.default_portion_grams ?? 35) * 10) / 10,
        reason: 'natural_serving',
      };
    }

    // Sliced bread / toast
    if (/\b(bread|toast|slice)\b/i.test(food.name)) {
      const sliceServing = servings.find((s) => /\bslice\b/i.test(s.name));
      return {
        quantity: 1,
        unit: 'slice',
        grams: Math.round((sliceServing?.grams ?? primaryServing?.grams ?? 35) * 10) / 10,
        reason: 'natural_serving',
      };
    }

    // Other natural household servings (idli, dosa, omelette, burger, sandwich, banana, apple, piece)
    const naturalServing =
      servings.find((s) => !/\b\d+\s*g\b|100g|portion/i.test(s.name)) ?? primaryServing;
    if (naturalServing && naturalServing.grams > 0) {
      const inferred = inferCanonicalUnitFromServingLabel(naturalServing.name, food.name);
      if (inferred) {
        return {
          quantity: inferred.count,
          unit: inferred.unit,
          grams: Math.round(naturalServing.grams * 10) / 10,
          reason: 'natural_serving',
        };
      }
    }

    return {
      quantity: 1,
      unit: 'piece',
      grams: fallbackGrams,
      reason: 'natural_serving',
    };
  }

  return {
    quantity: fallbackGrams,
    unit: 'g',
    grams: fallbackGrams,
    reason: 'grams_default',
  };
}

export interface ParsedInlineFoodQuery {
  cleanQuery: string;
  quantity: number;
  unit: string;
  displayAmount: string;
}

const INLINE_WORD_QTY: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  half: 0.5,
};

const INLINE_MULTI_CONNECTOR_RE = /[+,&]|\b(and|with|for\s+(breakfast|lunch|dinner|snack))\b/i;
const INLINE_DISH_MODIFIER_RE =
  /^(1|2|3|4|two|three)[-\s]+egg\s+(omelette|omelet|bhurji|scrambled)\b/i;

function normalizeInlineUnitToken(rawUnit: string): {
  unit: string;
  qtyMultiplier: number;
  labelSingular: string;
  labelPlural: string;
} {
  const lower = rawUnit.toLowerCase().replace(/\s+/g, ' ').trim();
  if (lower === 'kg' || lower === 'kgs' || lower.startsWith('kilogram')) {
    return { unit: 'g', qtyMultiplier: 1000, labelSingular: 'g', labelPlural: 'g' };
  }
  if (lower === 'g' || lower === 'gm' || lower === 'gms' || lower.startsWith('gram')) {
    return { unit: 'g', qtyMultiplier: 1, labelSingular: 'g', labelPlural: 'g' };
  }
  if (lower === 'ml' || lower === 'mls' || lower.startsWith('millilit')) {
    return { unit: 'ml', qtyMultiplier: 1, labelSingular: 'ml', labelPlural: 'ml' };
  }
  if (lower === 'fl oz' || lower === 'floz' || lower.startsWith('fluid')) {
    return { unit: 'fl oz', qtyMultiplier: 1, labelSingular: 'fl oz', labelPlural: 'fl oz' };
  }
  if (lower === 'oz' || lower.startsWith('ounce')) {
    return { unit: 'oz', qtyMultiplier: 1, labelSingular: 'oz', labelPlural: 'oz' };
  }
  if (lower.startsWith('cup')) {
    return { unit: 'cup', qtyMultiplier: 1, labelSingular: 'cup', labelPlural: 'cups' };
  }
  if (lower.startsWith('katori')) {
    return { unit: 'katori', qtyMultiplier: 1, labelSingular: 'katori', labelPlural: 'katori' };
  }
  if (/^(roti|rotis|chapati|chapatis|phulka|phulkas)$/.test(lower)) {
    return { unit: 'roti', qtyMultiplier: 1, labelSingular: 'roti', labelPlural: 'rotis' };
  }
  if (lower === 'tbsp' || lower.startsWith('tablespoon') || lower.startsWith('spoon')) {
    return { unit: 'tbsp', qtyMultiplier: 1, labelSingular: 'tbsp', labelPlural: 'tbsp' };
  }
  if (lower === 'tsp' || lower.startsWith('teaspoon')) {
    return { unit: 'tsp', qtyMultiplier: 1, labelSingular: 'tsp', labelPlural: 'tsp' };
  }
  if (lower === 'slice' || lower === 'slices') {
    return { unit: 'slice', qtyMultiplier: 1, labelSingular: 'slice', labelPlural: 'slices' };
  }
  if (lower === 'piece' || lower === 'pieces' || lower === 'pc' || lower === 'pcs') {
    return { unit: 'piece', qtyMultiplier: 1, labelSingular: 'piece', labelPlural: 'pieces' };
  }
  if (lower === 'egg' || lower === 'eggs') {
    return { unit: 'piece', qtyMultiplier: 1, labelSingular: 'egg', labelPlural: 'eggs' };
  }
  return { unit: 'serving', qtyMultiplier: 1, labelSingular: lower, labelPlural: lower };
}

const DISCRETE_COUNTABLE_FOOD_RE =
  /\b(eggs?|omelettes?|omelets?|idlis?|dosas?|vadas?|samosas?|rotis?|chapatis?|phulkas?|parathas?|pancakes?|burgers?|cheeseburgers?|sandwiches?|wraps?|rolls?|quesadillas?|bananas?|apples?|oranges?|cookies?|muffins?|almonds?|dates?|walnuts?)\b/i;

const FOOD_NAME_NUMBER_MODIFIER_RE =
  /^(percent|%|minute|minutes|min|sec|seconds|hour|hours|hr|hrs|grain|grains|seed|seeds|bean|beans|spice|spices|cheese|cheeses|berry|berries|fruit|fruits|herb|herbs|layer|tier|step|way|alarm|star|up)\b/i;

export interface PortionHistoryEntry {
  quantity: number;
  unit: string;
  grams: number;
  oilGrams?: number;
}

/**
 * Computes a robust remembered portion from recent logs for a food:
 * - Rejects any log failing `checkQuantitySanity` or exceeding 3x the food's default grams.
 * - Takes the median of the most recent 3 valid logs (resisting one-off feast spikes).
 */
export function computeRememberedFoodPortion(
  recentEntries: ReadonlyArray<PortionHistoryEntry>,
  options: { foodName: string; defaultGrams: number },
): (PortionHistoryEntry & { historyUsed: PortionHistoryEntry[] }) | null {
  const maxAllowedGrams = Math.max(1, options.defaultGrams) * 3;
  const valid: PortionHistoryEntry[] = [];

  for (const entry of recentEntries) {
    if (
      !entry ||
      !Number.isFinite(entry.grams) ||
      entry.grams <= 0 ||
      !Number.isFinite(entry.quantity) ||
      entry.quantity <= 0 ||
      !entry.unit
    ) {
      continue;
    }
    if (entry.grams > maxAllowedGrams) continue;
    if (checkQuantitySanity(entry.grams, options.foodName, entry.unit) !== null) continue;
    valid.push({
      quantity: Math.round(entry.quantity * 100) / 100,
      unit: entry.unit,
      grams: Math.round(entry.grams * 10) / 10,
      oilGrams: entry.oilGrams,
    });
    if (valid.length >= 3) break;
  }

  if (valid.length === 0) return null;

  const sorted = [...valid].sort((a, b) => a.grams - b.grams);
  if (sorted.length === 1) {
    return { ...sorted[0]!, historyUsed: valid };
  }
  if (sorted.length === 2) {
    const a = sorted[0]!;
    const b = sorted[1]!;
    const avgGrams = Math.round(((a.grams + b.grams) / 2) * 10) / 10;
    const sameUnit = a.unit === b.unit;
    return {
      quantity: sameUnit ? Math.round(((a.quantity + b.quantity) / 2) * 100) / 100 : avgGrams,
      unit: sameUnit ? a.unit : 'g',
      grams: avgGrams,
      oilGrams: valid[0]?.oilGrams,
      historyUsed: valid,
    };
  }
  return { ...sorted[1]!, historyUsed: valid };
}

/**
 * Parses a single-item search query containing an inline quantity & unit
 * (e.g., "50 g rolled oats", "250 ml milk", "2 eggs", "chicken curry 120g", "1 cup curd")
 * while ignoring food names containing percentages, brands, or compound number words
 * (e.g., "2% milk", "1% milk", "7up", "5 spice", "100% orange juice", "3 bean salad", "2 minute noodles", "a2 milk", "v8 juice").
 */
export function parseInlineFoodQuery(rawQuery: string): ParsedInlineFoodQuery | null {
  const trimmed = rawQuery.trim().replace(/\s+/g, ' ');
  if (!trimmed || trimmed.length < 3) return null;
  if (/^\d+(?:\.\d+)?\s*%/.test(trimmed)) return null;
  if (INLINE_MULTI_CONNECTOR_RE.test(trimmed)) return null;
  if (INLINE_DISH_MODIFIER_RE.test(trimmed)) return null;

  const unitPattern =
    '(fl\\s*oz|floz|fluid\\s+ounces?|kg|kgs|kilograms?|g|gm|gms|grams?|ml|mls|milliliters?|millilitres?|oz|ounces?|cups?|katoris?|rotis?|chapatis?|phulkas?|tbsp|tablespoons?|spoons?|tsp|teaspoons?|slices?|pieces?|pcs?|servings?|bowls?|plates?|scoops?|glass(?:es)?)';
  const qtyPattern = '(\\d+(?:\\.\\d+)?|a|an|one|two|three|four|five|six|half)';

  const formatAmount = (qty: number, unitInfo: ReturnType<typeof normalizeInlineUnitToken>) => {
    const cleanQty = Math.round(qty * 100) / 100;
    const label = cleanQty === 1 ? unitInfo.labelSingular : unitInfo.labelPlural;
    return `${cleanQty} ${label}`;
  };

  // 1. "<qty> <unit> (of) <food>" (e.g. "50 g rolled oats", "250 ml milk", "1 cup curd", "2 rotis")
  const prefixUnitRe = new RegExp(`^${qtyPattern}\\s*${unitPattern}(?:\\s+(?:of\\s+)?(.+))?$`, 'i');
  const mPrefix = trimmed.match(prefixUnitRe);
  if (mPrefix) {
    const rawQty = mPrefix[1]!.toLowerCase();
    const baseQty = INLINE_WORD_QTY[rawQty] ?? Number(rawQty);
    if (!Number.isFinite(baseQty) || baseQty <= 0) return null;
    const unitRaw = mPrefix[2]!;
    const unitInfo = normalizeInlineUnitToken(unitRaw);
    const tail = mPrefix[3]?.trim() ?? '';
    // Self-named items like "2 rotis" where unit IS the food
    const cleanQuery = tail.length >= 2 ? tail : unitInfo.unit === 'roti' ? 'roti' : '';
    if (cleanQuery.length < 2) return null;
    const qty = baseQty * unitInfo.qtyMultiplier;
    return {
      cleanQuery,
      quantity: Math.round(qty * 100) / 100,
      unit: unitInfo.unit,
      displayAmount: formatAmount(qty, unitInfo),
    };
  }

  // 2. "<food> <qty> <unit>" (e.g. "rolled oats 50 g", "chicken curry 120g", "milk 250 ml")
  const suffixUnitRe = new RegExp(`^(.+?)\\s+${qtyPattern}\\s*${unitPattern}$`, 'i');
  const mSuffix = trimmed.match(suffixUnitRe);
  if (mSuffix) {
    const cleanQuery = mSuffix[1]!.trim();
    const rawQty = mSuffix[2]!.toLowerCase();
    const baseQty = INLINE_WORD_QTY[rawQty] ?? Number(rawQty);
    if (cleanQuery.length < 2 || !Number.isFinite(baseQty) || baseQty <= 0) return null;
    const unitInfo = normalizeInlineUnitToken(mSuffix[3]!);
    const qty = baseQty * unitInfo.qtyMultiplier;
    return {
      cleanQuery,
      quantity: Math.round(qty * 100) / 100,
      unit: unitInfo.unit,
      displayAmount: formatAmount(qty, unitInfo),
    };
  }

  // 3. "<qty> <countable food>" ONLY for discrete countable foods (rejects "5 spice", "3 bean salad", "2 minute noodles")
  const prefixCountRe = new RegExp(`^${qtyPattern}\\s+([a-zA-Z][a-zA-Z\\s-]{1,})$`, 'i');
  const mCount = trimmed.match(prefixCountRe);
  if (mCount) {
    const rawQty = mCount[1]!.toLowerCase();
    const baseQty = INLINE_WORD_QTY[rawQty] ?? Number(rawQty);
    const tail = mCount[2]!.trim();
    if (!Number.isFinite(baseQty) || baseQty <= 0 || tail.length < 2) return null;
    if (FOOD_NAME_NUMBER_MODIFIER_RE.test(tail)) return null;
    if (!DISCRETE_COUNTABLE_FOOD_RE.test(tail) || NON_WHOLE_EGG_RE.test(tail)) return null;

    const eggMatch = /\beggs?\b/i.test(tail);
    const unitInfo = eggMatch
      ? normalizeInlineUnitToken('egg')
      : { unit: 'piece', qtyMultiplier: 1, labelSingular: 'piece', labelPlural: 'pieces' };
    return {
      cleanQuery: tail,
      quantity: Math.round(baseQty * 100) / 100,
      unit: unitInfo.unit,
      displayAmount: formatAmount(baseQty, unitInfo),
    };
  }

  return null;
}
