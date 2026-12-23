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

const esc = (s: unknown) => `"${String(s ?? '').replace(/"/g, '""')}"`;

const rows = ['name,region_tag,ingredients_with_amounts,kcal_per_serving'];
for (const d of dishes) {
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
  const defaultServ = d.servings?.[0]?.grams ?? d.default_portion_grams ?? 100;
  const res = computeDishTemplateNutrition(ingInputs, {
    targetPortionGrams: defaultServ,
    yieldFactor: d.yield_factor,
  });
  const kcalPerServ = Math.round(res.total.calories);
  const region = d.cuisines?.join(' | ') || 'global';
  const ings = d.ingredients.map((i) => `${i.name} (${i.grams}g)`).join('; ');
  rows.push([esc(d.name), esc(region), esc(ings), kcalPerServ].join(','));
}

const outPath = path.join(root, 'docs', 'DISH_NAMES_REVIEW.csv');
fs.writeFileSync(outPath, rows.join('\n') + '\n', 'utf8');
console.log(`Exported ${dishes.length} dishes to ${outPath}`);
