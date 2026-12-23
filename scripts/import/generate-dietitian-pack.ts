import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  computeDishTemplateNutrition,
  type NutritionPer100g,
} from '../../packages/engine/src/nutrition';

interface UsdaFood {
  id: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g?: number;
}

interface DishTemplate {
  id: string;
  name: string;
  cuisines?: string[];
  default_portion_grams?: number;
  yield_factor?: number;
  assumed_oil_grams?: number;
  servings?: Array<{ name: string; grams: number }>;
  ingredients: Array<{
    foodId: string;
    fdcId: number;
    name: string;
    grams: number;
    isOil?: boolean;
  }>;
}

const root = path.resolve(__dirname, '..', '..');
const usdaRaw = JSON.parse(fs.readFileSync(path.join(root, 'data', 'foods.usda.json'), 'utf8'));
const usdaArr: UsdaFood[] = Array.isArray(usdaRaw) ? usdaRaw : (usdaRaw.foods ?? []);
const byId = new Map<string, NutritionPer100g>();
for (const f of usdaArr) {
  byId.set(f.id, {
    calories: f.calories,
    protein_g: f.protein_g,
    carbs_g: f.carbs_g,
    fat_g: f.fat_g,
    fiber_g: f.fiber_g ?? 0,
  });
}

const dishes: DishTemplate[] = JSON.parse(
  fs.readFileSync(path.join(root, 'data', 'dishes.templates.json'), 'utf8'),
);

const INDIAN_RE =
  /indian|south_asian|punjabi|gujarati|bengali|tamil|telangana|kerala|maharashtrian|rajasthani|hyderabadi|andhra|north_indian|south_indian/i;

const indianDishes = dishes
  .filter((d) => (d.cuisines ?? []).some((c) => INDIAN_RE.test(c)))
  .slice(0, 150);

const esc = (s: unknown) => `"${String(s ?? '').replace(/"/g, '""')}"`;

const header = [
  'name',
  'region',
  'ingredients_with_amounts',
  'cooking_oil_g',
  'yield_factor',
  'per_100g_kcal',
  'per_100g_protein_g',
  'per_100g_carbs_g',
  'per_100g_fat_g',
  'per_100g_fiber_g',
  'serving_name',
  'serving_grams',
  'per_serving_kcal',
  'per_serving_protein_g',
  'per_serving_carbs_g',
  'per_serving_fat_g',
  'per_serving_fiber_g',
  'status',
].join(',');

const rows = [header];
for (const d of indianDishes) {
  const ingInputs = d.ingredients.map((i) => ({
    name: i.name,
    grams: i.grams,
    isOil: Boolean(i.isOil),
    food: byId.get(i.foodId) ?? {
      calories: 0,
      protein_g: 0,
      carbs_g: 0,
      fat_g: 0,
      fiber_g: 0,
    },
  }));
  const servName = d.servings?.[0]?.name ?? 'serving';
  const servGrams = d.servings?.[0]?.grams ?? d.default_portion_grams ?? 100;
  const res = computeDishTemplateNutrition(ingInputs, {
    targetPortionGrams: servGrams,
    yieldFactor: d.yield_factor,
  });
  const region = d.cuisines?.join(' | ') || 'Indian (general)';
  const ings = d.ingredients.map((i) => `${i.name} (${i.grams}g)`).join('; ');
  rows.push(
    [
      esc(d.name),
      esc(region),
      esc(ings),
      d.assumed_oil_grams ?? 0,
      d.yield_factor ?? 1,
      Math.round(res.per100g.calories),
      res.per100g.protein_g.toFixed(1),
      res.per100g.carbs_g.toFixed(1),
      res.per100g.fat_g.toFixed(1),
      (res.per100g.fiber_g ?? 0).toFixed(1),
      esc(servName),
      Math.round(servGrams),
      Math.round(res.total.calories),
      res.total.protein.toFixed(1),
      res.total.carbs.toFixed(1),
      res.total.fat.toFixed(1),
      res.total.fiber.toFixed(1),
      esc('NEEDS DIETITIAN REVIEW'),
    ].join(','),
  );
}

const outPath = path.join(root, 'docs', 'DIETITIAN_PACK.csv');
fs.writeFileSync(outPath, rows.join('\n') + '\n', 'utf8');
console.log(`Exported ${indianDishes.length} Indian dishes to ${outPath}`);
