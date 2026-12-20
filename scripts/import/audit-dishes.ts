/**
 * Computes per-100g nutrition for ALL dish templates via @calopace/engine
 * and flags outliers against plausible kcal/protein/fat bounds by dish type
 * (flatbreads, rice dishes, curries/stews, soups, salads, egg dishes, pasta/noodles, smoothies/dairy, snacks).
 *
 * Usage: pnpm exec tsx scripts/import/audit-dishes.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { computeDishTemplateNutrition } from '../../packages/engine/src/nutrition';
import type { DishTemplate } from './build-dish-templates';
import type { ImportedUsdaFood } from './import-foods-usda';

interface RangeRule {
  dishType: string;
  kcalMin: number;
  kcalMax: number;
  fatMax: number;
}

const DISH_TYPE_RANGES: Record<string, RangeRule> = {
  flatbread: { dishType: 'flatbread', kcalMin: 180, kcalMax: 360, fatMax: 22 },
  tiffin_crepe_steamed: {
    dishType: 'tiffin_crepe_steamed',
    kcalMin: 105,
    kcalMax: 245,
    fatMax: 14,
  },
  rice_bowl: { dishType: 'rice_bowl', kcalMin: 100, kcalMax: 230, fatMax: 14 },
  curry_stew: { dishType: 'curry_stew', kcalMin: 55, kcalMax: 220, fatMax: 16 },
  dal_legume: { dishType: 'dal_legume', kcalMin: 60, kcalMax: 240, fatMax: 18 },
  soup: { dishType: 'soup', kcalMin: 25, kcalMax: 120, fatMax: 8 },
  salad: { dishType: 'salad', kcalMin: 30, kcalMax: 190, fatMax: 14 },
  veg_side: { dishType: 'veg_side', kcalMin: 35, kcalMax: 165, fatMax: 12 },
  condiment_chutney: { dishType: 'condiment_chutney', kcalMin: 60, kcalMax: 240, fatMax: 18 },
  egg_breakfast: { dishType: 'egg_breakfast', kcalMin: 80, kcalMax: 260, fatMax: 20 },
  pasta_noodle: { dishType: 'pasta_noodle', kcalMin: 95, kcalMax: 265, fatMax: 16 },
  sandwich_burger: { dishType: 'sandwich_burger', kcalMin: 125, kcalMax: 360, fatMax: 24 },
  smoothie_dairy: { dishType: 'smoothie_dairy', kcalMin: 35, kcalMax: 150, fatMax: 10 },
  fried_snack_dessert: { dishType: 'fried_snack_dessert', kcalMin: 110, kcalMax: 420, fatMax: 28 },
  protein_main: { dishType: 'protein_main', kcalMin: 60, kcalMax: 280, fatMax: 20 },
};

function classifyDishType(dish: DishTemplate): RangeRule {
  const n = `${dish.name} ${dish.aliases.join(' ')}`.toLowerCase();
  if (/\b(soup|broth|rasam|pho|harira|minestrone|pappu charu|sambar)\b/.test(n)) {
    return DISH_TYPE_RANGES.soup!;
  }
  if (/\b(chutney|pachadi|dip)\b/.test(n) && !/\bcurd rice\b/.test(n)) {
    return DISH_TYPE_RANGES.condiment_chutney!;
  }
  if (/\b(salad|raita|kachumber|tabbouleh|fattoush|pico|slaw)\b/.test(n)) {
    return DISH_TYPE_RANGES.salad!;
  }
  if (
    /\b(biryani|rice|pulao|khichdi|pongal|bisi bele|jollof|bibimbap|donburi|paella|risotto|chitranna|sangati|poha|upma|neer dosa)\b/.test(
      n,
    )
  ) {
    return DISH_TYPE_RANGES.rice_bowl!;
  }
  if (
    /\b(curry|stew|masala|korma|chili|chili con carne|kura|pulusu|iguru|gassi|kuzhambu|maafe|feijoada|moqueca|tajine|tagine|ratatouille|saag)\b/.test(
      n,
    )
  ) {
    return DISH_TYPE_RANGES.curry_stew!;
  }
  if (
    /\b(paneer & veg curries)\b/.test(dish.category.toLowerCase()) &&
    !/\b(paneer tikka|paneer bhurji|kadai paneer|shahi paneer)\b/.test(n)
  ) {
    return DISH_TYPE_RANGES.veg_side!;
  }
  if (
    /\b(curd|dahi|lassi|chaas|buttermilk|milk|smoothie|shake|parfait|badam)\b/.test(n) &&
    !/\b(sandwich|pita|tikka|chicken|wrap|skewers)\b/.test(n)
  ) {
    return DISH_TYPE_RANGES.smoothie_dairy!;
  }
  if (/\b(bruschetta)\b/.test(n)) {
    return DISH_TYPE_RANGES.veg_side!;
  }
  if (
    /\b(burger|sandwich|wrap|taco|quesadilla|burrito|croque|sub|pav|roll|pita|breakfast plate|toast|quesadilla)\b/.test(
      n,
    ) &&
    !/\brice\b/.test(n)
  ) {
    return DISH_TYPE_RANGES.sandwich_burger!;
  }
  if (
    /\b(roti|chapati|phulka|paratha|naan|kulcha|bhakri|thepla|rotlo|akki|ragi roti|pita|parotta|baguette)\b/.test(
      n,
    )
  ) {
    return DISH_TYPE_RANGES.flatbread!;
  }
  if (
    /\b(idli|dosa|uttapam|pesarattu|appam|dhokla|khandvi|chilla|puttu|pancake|waffle|crepe|moussaka)\b/.test(
      n,
    )
  ) {
    return DISH_TYPE_RANGES.tiffin_crepe_steamed!;
  }
  if (
    /\b(pasta|spaghetti|noodle|soba|chow mein|lo mein|pad thai|alfredo|marinara|bolognese)\b/.test(
      n,
    )
  ) {
    return DISH_TYPE_RANGES.pasta_noodle!;
  }
  if (/\b(samosa|vada|pakora|punugulu|halwa|meetha|buns|bhature|puri|chips)\b/.test(n)) {
    return DISH_TYPE_RANGES.fried_snack_dessert!;
  }
  if (
    /\b(omelette|omelet|egg|bhurji|scrambled|frittata|shakshuka|oats|oatmeal|porridge|yogurt apple almond)\b/.test(
      n,
    ) &&
    !/\bbok choy|garlic|spinach greens\b/.test(n)
  ) {
    return DISH_TYPE_RANGES.egg_breakfast!;
  }
  if (/\b(hummus|dal|lentil|rajma|chana|chole|beans|chickpea|pappu|usili)\b/.test(n)) {
    return DISH_TYPE_RANGES.dal_legume!;
  }
  return DISH_TYPE_RANGES.protein_main!;
}

export function runDishAudit(): {
  total: number;
  outliers: Array<{
    id: string;
    name: string;
    dishType: string;
    kcal: number;
    fat: number;
    reason: string;
  }>;
  dryFlourWarnings: Array<{ id: string; name: string; kcal: number }>;
} {
  const usdaFoods = JSON.parse(
    fs.readFileSync(path.resolve('data/foods.usda.json'), 'utf8'),
  ) as ImportedUsdaFood[];
  const usdaById = new Map(usdaFoods.map((u) => [u.id, u]));
  const dishes = JSON.parse(
    fs.readFileSync(path.resolve('data/dishes.templates.json'), 'utf8'),
  ) as DishTemplate[];

  const FLOUR_DRY_IDS = new Set([168893, 168894, 169714, 174288, 168933, 2346396]); // wheat, all-purpose, rice, besan, semolina, oats_dry
  const WATER_FDC_IDS = new Set([173647, 175103, 175096, 175106]);

  const outliers: Array<{
    id: string;
    name: string;
    dishType: string;
    kcal: number;
    fat: number;
    reason: string;
  }> = [];
  const dryFlourWarnings: Array<{ id: string; name: string; kcal: number }> = [];

  for (const d of dishes) {
    const ingInputs = d.ingredients.map((ing) => {
      const u = usdaById.get(ing.foodId);
      if (!u) throw new Error(`Missing USDA ingredient ${ing.foodId} in dish ${d.id}`);
      return {
        name: ing.name,
        food: {
          calories: u.calories,
          protein_g: u.protein_g,
          carbs_g: u.carbs_g,
          fat_g: u.fat_g,
          fiber_g: u.fiber_g,
        },
        grams: ing.grams,
        isOil: ing.isOil,
      };
    });

    const res = computeDishTemplateNutrition(ingInputs, {
      targetPortionGrams: d.default_portion_grams,
    });
    const kcal = Math.round(res.per100g.calories);
    const fat = res.per100g.fat_g;
    const rule = classifyDishType(d);

    const hasDryFlour = d.ingredients.some((i) => FLOUR_DRY_IDS.has(i.fdcId));
    const hasHydration = d.ingredients.some((i) => WATER_FDC_IDS.has(i.fdcId));
    if (hasDryFlour && !hasHydration) {
      dryFlourWarnings.push({ id: d.id, name: d.name, kcal });
    }

    if (kcal < rule.kcalMin || kcal > rule.kcalMax || fat > rule.fatMax) {
      const reasons: string[] = [];
      if (kcal < rule.kcalMin) reasons.push(`kcal ${kcal} < min ${rule.kcalMin}`);
      if (kcal > rule.kcalMax) reasons.push(`kcal ${kcal} > max ${rule.kcalMax}`);
      if (fat > rule.fatMax) reasons.push(`fat ${fat}g > max ${rule.fatMax}g`);
      outliers.push({
        id: d.id,
        name: d.name,
        dishType: rule.dishType,
        kcal,
        fat,
        reason: reasons.join('; '),
      });
    }
  }

  return { total: dishes.length, outliers, dryFlourWarnings };
}

function main() {
  const res = runDishAudit();
  console.log(
    `Dish Audit: ${res.total} dishes checked | Outliers=${res.outliers.length} | DryFlourNoWater=${res.dryFlourWarnings.length}`,
  );
  if (res.dryFlourWarnings.length > 0) {
    console.log('\nDry-flour/grain dishes missing cooking hydration:');
    res.dryFlourWarnings.forEach((w) => console.log(`  - ${w.name} (${w.kcal} kcal/100g)`));
  }
  if (res.outliers.length > 0) {
    console.log('\nOutliers flagged by category range:');
    res.outliers.forEach((o) =>
      console.log(`  - [${o.dishType}] ${o.name}: ${o.kcal} kcal, ${o.fat}g fat (${o.reason})`),
    );
  }
}

main();
