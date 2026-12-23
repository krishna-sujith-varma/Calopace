import { describe, expect, it } from 'vitest';
import {
  checkQuantitySanity,
  computeDishTemplateNutrition,
  computeRecipePerServing,
  computeRememberedFoodPortion,
  deriveCountryCodeFromLocale,
  evaluateFoodQualityGate,
  formatFoodTrustLabel,
  getFoodUnitsForRegion,
  parseInlineFoodQuery,
  resolveDefaultFoodPortion,
  resolveHouseholdGrams,
  roundNutritionTotals,
  scaleNutrition,
  scaleNutritionUnrounded,
  sumNutrition,
  type NutritionPer100g,
} from '../nutrition';

const DAL_PER_100G: NutritionPer100g = {
  calories: 120,
  protein_g: 6,
  carbs_g: 18,
  fat_g: 3,
  fiber_g: 3.5,
  serving_size: 100,
};

const ROTI_PER_100G: NutritionPer100g = {
  calories: 297,
  protein_g: 9.1,
  carbs_g: 61.2,
  fat_g: 1.4,
  fiber_g: 9.8,
  serving_size: 100,
};

describe('Nutrition Engine & Rounding Rules (packages/engine/src/nutrition.ts)', () => {
  it('property: linear scaling across fractional weights and exact rounding (whole kcal, 1-decimal macros)', () => {
    const weights = [17, 35, 70, 125, 150, 233, 412.5];
    for (const grams of weights) {
      const u1 = scaleNutritionUnrounded(DAL_PER_100G, grams);
      const u2 = scaleNutritionUnrounded(DAL_PER_100G, grams * 2);
      expect(u2.calories).toBeCloseTo(u1.calories * 2, 10);
      expect(u2.protein).toBeCloseTo(u1.protein * 2, 10);
      expect(u2.carbs).toBeCloseTo(u1.carbs * 2, 10);
      expect(u2.fat).toBeCloseTo(u1.fat * 2, 10);
      expect(u2.fiber).toBeCloseTo(u1.fiber * 2, 10);

      const rounded = scaleNutrition(DAL_PER_100G, grams);
      expect(Number.isInteger(rounded.calories)).toBe(true);
      expect(Math.round(rounded.protein * 10)).toBeCloseTo(rounded.protein * 10, 6);
      expect(Math.round(rounded.carbs * 10)).toBeCloseTo(rounded.carbs * 10, 6);
      expect(Math.round(rounded.fat * 10)).toBeCloseTo(rounded.fat * 10, 6);
    }
  });

  it('property: meal & day totals sum unrounded values first, then round (no cumulative rounding drift)', () => {
    // 13g almonds each has fractional protein/calories; summing unrounded prevents drift
    const food: NutritionPer100g = {
      calories: 133,
      protein_g: 3.34,
      carbs_g: 21.14,
      fat_g: 3.34,
      fiber_g: 1.14,
    };
    const portions = [17, 17, 17, 17];
    const unroundedItems = portions.map((g) => scaleNutritionUnrounded(food, g));
    const expectedTotal = roundNutritionTotals({
      calories: unroundedItems.reduce((s, i) => s + i.calories, 0),
      protein: unroundedItems.reduce((s, i) => s + i.protein, 0),
      carbs: unroundedItems.reduce((s, i) => s + i.carbs, 0),
      fat: unroundedItems.reduce((s, i) => s + i.fat, 0),
      fiber: unroundedItems.reduce((s, i) => s + i.fiber, 0),
    });

    const summed = sumNutrition(unroundedItems);
    expect(summed).toEqual(expectedTotal);
    // 4 * 17g = 68g total should equal single 68g scaling
    expect(summed).toEqual(scaleNutrition(food, 68));
  });

  it('rejects zero, negative, and NaN inputs on grams, quantities, macros, and servings', () => {
    for (const badGrams of [0, -10, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => scaleNutrition(DAL_PER_100G, badGrams)).toThrow();
      expect(() => resolveHouseholdGrams(badGrams, 'katori')).toThrow();
    }

    expect(() =>
      scaleNutrition({ calories: -5, protein_g: 1, carbs_g: 1, fat_g: 1 }, 100),
    ).toThrow();
    expect(() =>
      scaleNutrition({ calories: 100, protein_g: Number.NaN, carbs_g: 1, fat_g: 1 }, 100),
    ).toThrow();
    expect(() => sumNutrition([{ calories: -1, protein: 0, carbs: 0, fat: 0 }])).toThrow();
    expect(() => computeRecipePerServing([{ food: DAL_PER_100G, grams: 150 }], 0)).toThrow();
    expect(() => computeRecipePerServing([], 2)).toThrow();
  });

  it('converts household units accurately using food servings first and defaults otherwise', () => {
    const katoriDal = resolveHouseholdGrams(1, 'katori', [
      { name: '1 standard katori', grams: 150 },
    ]);
    expect(katoriDal.grams).toBe(150);

    const twoRotis = resolveHouseholdGrams(2, 'rotis', [
      { name: '1 phulka (standard)', grams: 35 },
    ]);
    expect(twoRotis.grams).toBe(70);

    const threeIdlis = resolveHouseholdGrams(3, 'idli', [{ name: '2 idlis (serving)', grams: 80 }]);
    expect(threeIdlis.grams).toBe(120);

    const exactGrams = resolveHouseholdGrams(225, 'g');
    expect(exactGrams.grams).toBe(225);
  });

  it('computes recipe total and per-serving nutrition from unrounded ingredients', () => {
    const recipe = computeRecipePerServing(
      [
        { food: DAL_PER_100G, grams: 300 },
        { food: ROTI_PER_100G, grams: 140 },
      ],
      2,
    );
    expect(recipe.totalGrams).toBe(440);
    // 300g dal = 360 kcal, 140g roti = 415.8 kcal -> total 775.8 -> 776 kcal; /2 = 387.9 -> 388 kcal
    expect(recipe.total.calories).toBe(776);
    expect(recipe.perServing.calories).toBe(388);
    expect(recipe.perServing.protein).toBe(15.4);
  });

  it('computes dish template with editable oil/ghee grams and portion scaling via nutrition.ts only', () => {
    const egg: NutritionPer100g = {
      calories: 143,
      protein_g: 12.6,
      carbs_g: 0.72,
      fat_g: 9.51,
      fiber_g: 0,
    };
    const onion: NutritionPer100g = {
      calories: 40,
      protein_g: 1.1,
      carbs_g: 9.34,
      fat_g: 0.1,
      fiber_g: 1.7,
    };
    const oil: NutritionPer100g = {
      calories: 884,
      protein_g: 0,
      carbs_g: 0,
      fat_g: 100,
      fiber_g: 0,
    };

    const defaultDish = computeDishTemplateNutrition([
      { name: 'Egg, whole', food: egg, grams: 100 },
      { name: 'Onions, raw', food: onion, grams: 15 },
      { name: 'Oil, canola', food: oil, grams: 5, isOil: true },
    ]);
    // 143 + 6 + 44.2 = 193.2 -> 193 kcal
    expect(defaultDish.total.calories).toBe(193);
    expect(defaultDish.oilGrams).toBe(5);

    const noOilDish = computeDishTemplateNutrition(
      [
        { name: 'Egg, whole', food: egg, grams: 100 },
        { name: 'Onions, raw', food: onion, grams: 15 },
        { name: 'Oil, canola', food: oil, grams: 5, isOil: true },
      ],
      { overrideOilGrams: 0 },
    );
    expect(noOilDish.oilGrams).toBe(0);
    // 143 + 6 = 149 kcal (44 kcal less than 5g oil)
    expect(noOilDish.total.calories).toBe(149);

    // Yield factor (raw -> cooked water absorption) + per-ingredient override
    const yieldedDish = computeDishTemplateNutrition(
      [
        { name: 'Egg, whole', food: egg, grams: 100 },
        { name: 'Onions, raw', food: onion, grams: 20 },
      ],
      {
        yieldFactor: 1.25,
        overrideIngredients: { 'Onions, raw': 50 },
      },
    );
    // Base = 150g raw -> cooked = 187.5g; kcal = 143 + 20 = 163 kcal -> per100g = 86.93
    expect(yieldedDish.totalGrams).toBe(187.5);
    expect(yieldedDish.total.calories).toBe(163);
    expect(yieldedDish.per100g.calories).toBeCloseTo(86.93, 1);
  });

  it('enforces 15% Atwater, plausibility, alcohol/fiber, and quantity sanity gates', () => {
    expect(
      evaluateFoodQualityGate({
        calories: 165,
        protein_g: 31,
        carbs_g: 0,
        fat_g: 3.6,
        cooking_state: 'cooked',
      }).passed,
    ).toBe(true);

    // High-fiber lentils/beans: stated kcal tracks net digestible carb + 2*fiber safely
    expect(
      evaluateFoodQualityGate({
        calories: 116,
        protein_g: 9,
        carbs_g: 20.1,
        fat_g: 0.4,
        fiber_g: 7.9,
        cooking_state: 'cooked',
      }).passed,
    ).toBe(true);

    // Alcoholic beverage (beer): 7 kcal/g ethanol accounted safely
    expect(
      evaluateFoodQualityGate({
        calories: 43,
        protein_g: 0.5,
        carbs_g: 3.5,
        fat_g: 0,
        alcohol_g: 3.9,
        cooking_state: 'as_is',
      }).passed,
    ).toBe(true);

    // Corrupted outlier (chicken spread / artificial mix > 15% error) fails gate
    expect(
      evaluateFoodQualityGate({
        calories: 158,
        protein_g: 18,
        carbs_g: 4,
        fat_g: 17.6,
        cooking_state: 'as_is',
      }).passed,
    ).toBe(false);

    // Implausible > 920 kcal/100g and >100g macro fail gate
    expect(
      evaluateFoodQualityGate({
        calories: 980,
        protein_g: 0,
        carbs_g: 0,
        fat_g: 109,
        cooking_state: 'as_is',
      }).passed,
    ).toBe(false);

    const sanity = checkQuantitySanity(2500, 'Steamed White Rice', 'g');
    expect(sanity?.suggestedGrams).toBe(250);
    expect(sanity?.warning).toMatch(/250 g/);

    expect(formatFoodTrustLabel('recipe')).toBe('Standard recipe (estimate)');
    expect(resolveHouseholdGrams(8, 'fl oz').grams).toBe(236.56);
    expect(resolveHouseholdGrams(4, 'oz').grams).toBe(113.4);

    const usUnits = getFoodUnitsForRegion({ countryCode: 'US', userCuisines: ['american'] });
    expect(usUnits).toContain('fl oz');
    expect(usUnits).not.toContain('katori');
    const inUnits = getFoodUnitsForRegion({ countryCode: 'IN', userCuisines: ['andhra'] });
    expect(inUnits).toContain('katori');

    expect(deriveCountryCodeFromLocale('en-US')).toBe('US');
    expect(deriveCountryCodeFromLocale('en-IN')).toBe('IN');
    expect(deriveCountryCodeFromLocale('en')).toBeNull();
  });

  it('defaults household-serving foods to natural units, weighed foods to grams, lets remembered win, and parses inline amounts', () => {
    // Natural-serving foods
    const eggDef = resolveDefaultFoodPortion({
      name: 'Egg, whole, cooked, hard-boiled',
      servings: [
        { name: '1 tbsp', grams: 8.5 },
        { name: '1 large', grams: 50 },
      ],
    });
    expect(eggDef).toEqual({ quantity: 1, unit: 'piece', grams: 50, reason: 'natural_serving' });

    const curdDef = resolveDefaultFoodPortion({
      name: 'Plain Home Curd / Dahi (Perugu)',
      default_portion_grams: 200,
      servings: [{ name: '1 cup (200g)', grams: 200 }],
    });
    expect(curdDef).toEqual({ quantity: 1, unit: 'cup', grams: 200, reason: 'natural_serving' });

    const rotiDef = resolveDefaultFoodPortion({
      name: 'Roti / Whole Wheat Phulka (No Ghee)',
      default_portion_grams: 32,
      servings: [{ name: '1 roti / phulka', grams: 32 }],
    });
    expect(rotiDef).toEqual({ quantity: 1, unit: 'roti', grams: 32, reason: 'natural_serving' });

    const sliceDef = resolveDefaultFoodPortion({
      name: 'Whole-Wheat Bread',
      servings: [{ name: '1 slice', grams: 32.1 }],
    });
    expect(sliceDef).toEqual({
      quantity: 1,
      unit: 'slice',
      grams: 32.1,
      reason: 'natural_serving',
    });

    // Weighed foods default to grams
    const chickenDef = resolveDefaultFoodPortion({
      name: 'Chicken Breast (Skinless, Cooked)',
      servings: [{ name: '1 piece', grams: 174 }],
    });
    expect(chickenDef).toEqual({ quantity: 174, unit: 'g', grams: 174, reason: 'grams_default' });

    const riceDef = resolveDefaultFoodPortion({
      name: 'Steamed White Rice (Home-Cooked Annam / Chawal)',
      default_portion_grams: 250,
      servings: [{ name: '1 bowl (250g)', grams: 250 }],
    });
    expect(riceDef).toEqual({ quantity: 250, unit: 'g', grams: 250, reason: 'grams_default' });

    // Remembered portion wins over both
    const rememberedOats = resolveDefaultFoodPortion(
      { name: 'Rolled Oats (Old-Fashioned, Dry)', servings: [{ name: '100g', grams: 100 }] },
      { quantity: 50, unit: 'g', grams: 50 },
    );
    expect(rememberedOats).toEqual({ quantity: 50, unit: 'g', grams: 50, reason: 'remembered' });

    // Inline amount queries
    expect(parseInlineFoodQuery('50 g rolled oats')).toEqual({
      cleanQuery: 'rolled oats',
      quantity: 50,
      unit: 'g',
      displayAmount: '50 g',
    });
    expect(parseInlineFoodQuery('250 ml milk')).toEqual({
      cleanQuery: 'milk',
      quantity: 250,
      unit: 'ml',
      displayAmount: '250 ml',
    });
    expect(parseInlineFoodQuery('2 eggs')).toEqual({
      cleanQuery: 'eggs',
      quantity: 2,
      unit: 'piece',
      displayAmount: '2 eggs',
    });
    expect(parseInlineFoodQuery('chicken curry 120g')).toEqual({
      cleanQuery: 'chicken curry',
      quantity: 120,
      unit: 'g',
      displayAmount: '120 g',
    });
    // Dish names with leading digit or multi-item sentences do NOT get treated as single inline amounts
    expect(parseInlineFoodQuery('2-egg omelette')).toBeNull();
    expect(parseInlineFoodQuery('2-egg omelette + 50 g oats')).toBeNull();

    // Food names containing numbers/percentages must NEVER be parsed as quantities
    for (const numberedFoodName of [
      '2% milk',
      '1% milk',
      '7up',
      '5 spice',
      '100% orange juice',
      '3 bean salad',
      '2 minute noodles',
      'a2 milk',
      'v8 juice',
    ]) {
      expect(parseInlineFoodQuery(numberedFoodName)).toBeNull();
    }
  });

  it('uses the median of the last 3 valid logs and ignores sanity-failing or >3x default portions', () => {
    // 1. Median of 3 valid logs: [40g, 260g, 50g] -> median = 50g
    const med = computeRememberedFoodPortion(
      [
        { quantity: 40, unit: 'g', grams: 40 },
        { quantity: 260, unit: 'g', grams: 260 },
        { quantity: 50, unit: 'g', grams: 50 },
      ],
      { foodName: 'Rolled Oats', defaultGrams: 100 },
    );
    expect(med?.grams).toBe(50);

    // 2. Ignores sanity-failing (2500g) and >3x default (350g vs 100g default -> max 300g)
    const filtered = computeRememberedFoodPortion(
      [
        { quantity: 2500, unit: 'g', grams: 2500 },
        { quantity: 350, unit: 'g', grams: 350 },
        { quantity: 50, unit: 'g', grams: 50 },
        { quantity: 70, unit: 'g', grams: 70 },
      ],
      { foodName: 'Rolled Oats', defaultGrams: 100 },
    );
    expect(filtered?.grams).toBe(60);
    expect(filtered?.historyUsed).toHaveLength(2);

    // 3. When all recent entries exceed 3x default or fail sanity, returns null (falls back to default)
    expect(
      computeRememberedFoodPortion(
        [
          { quantity: 400, unit: 'g', grams: 400 },
          { quantity: 2000, unit: 'g', grams: 2000 },
        ],
        { foodName: 'Rolled Oats', defaultGrams: 100 },
      ),
    ).toBeNull();
  });
});
