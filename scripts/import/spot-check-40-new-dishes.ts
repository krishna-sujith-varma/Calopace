/**
 * Spot-checks 40 newly added Indian & global standard recipes against sourced USDA FDC IDs
 * in data/foods.usda.json. Flags anything > 15% and writes docs/SPOT_CHECK_40_NEW_DISHES.md.
 *
 * Usage: pnpm exec tsx scripts/import/spot-check-40-new-dishes.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  computeDishTemplateNutrition,
  type NutritionPer100g,
} from '../../packages/engine/src/nutrition';
import type { ImportedUsdaFood } from './import-foods-usda';
import type { DishTemplate } from './build-dish-templates';
import { INDIAN_400_DISH_BLUEPRINTS } from './indian-dishes-400.data';

interface SpotCheckSpec {
  slug: string;
  refFdcId: number;
  note: string;
}

const SPOT_CHECKS_40: SpotCheckSpec[] = [
  {
    slug: 'butter-naan-north',
    refFdcId: 171845,
    note: 'Homemade butter naan vs commercial plain naan',
  },
  {
    slug: 'garlic-naan-north',
    refFdcId: 171845,
    note: 'Garlic butter naan vs commercial plain naan',
  },
  {
    slug: 'tandoori-roti-north',
    refFdcId: 174916,
    note: 'Whole-wheat roti (with water yield) vs pita whole-wheat',
  },
  {
    slug: 'in-plain-phulka-no-oil',
    refFdcId: 174916,
    note: 'Dry-roasted whole-wheat phulka vs pita whole-wheat',
  },
  { slug: 'in-ghee-phulka', refFdcId: 174916, note: 'Ghee-brushed phulka vs whole-wheat pita' },
  {
    slug: 'ragi-roti-flatbread',
    refFdcId: 168871,
    note: 'Ragi flatbread vs cooked millet (less water in roti)',
  },
  { slug: 'karnataka-ragi-mudde', refFdcId: 168871, note: 'Steamed ragi mudde vs cooked millet' },
  {
    slug: 'bread-omelette',
    refFdcId: 172185,
    note: 'Bread + 2-egg omelette vs cooked omelet (bread raises carbs/kcal)',
  },
  {
    slug: 'egg-bhurji-north',
    refFdcId: 172187,
    note: 'Spiced scrambled eggs w/ onion/tomato vs plain scrambled egg',
  },
  {
    slug: 'in-egg-white-omelette',
    refFdcId: 172185,
    note: 'Egg-white omelette vs whole-egg omelet (lower fat/kcal)',
  },
  {
    slug: 'dal-tadka-punjabi',
    refFdcId: 175254,
    note: 'Tempered yellow dal w/ ghee vs plain boiled lentils',
  },
  {
    slug: 'dal-fry-north',
    refFdcId: 175254,
    note: 'Onion-tomato dal fry w/ ghee vs plain boiled lentils',
  },
  {
    slug: 'masoor-dal-tadka-north',
    refFdcId: 175254,
    note: 'Red lentil dal tadka vs plain boiled lentils',
  },
  {
    slug: 'andhra-pesara-pappu',
    refFdcId: 175255,
    note: 'Andhra moong pappu vs boiled mung beans',
  },
  { slug: 'moong-dal-tadka-north', refFdcId: 175255, note: 'Moong dal tadka vs boiled mung beans' },
  {
    slug: 'chana-masala-punjabi',
    refFdcId: 2644288,
    note: 'Spiced chickpea masala vs drained canned chickpeas',
  },
  {
    slug: 'punjabi-rajma-masala',
    refFdcId: 175242,
    note: 'Rajma curry vs boiled red kidney beans',
  },
  {
    slug: 'in-plain-white-rice-bowl',
    refFdcId: 169753,
    note: 'Steamed white rice vs USDA cooked white rice',
  },
  {
    slug: 'jeera-rice-north',
    refFdcId: 169708,
    note: 'Cumin ghee rice vs cooked parboiled white rice',
  },
  { slug: 'peas-pulao-north', refFdcId: 169708, note: 'Green peas rice vs cooked white rice' },
  {
    slug: 'hyderabadi-chicken-dum-biryani',
    refFdcId: 169708,
    note: 'Chicken biryani vs white rice (chicken+ghee adds kcal)',
  },
  {
    slug: 'in-plain-curd-katori',
    refFdcId: 2259793,
    note: 'Plain whole-milk curd vs USDA plain whole-milk yogurt',
  },
  {
    slug: 'boondi-raita-north',
    refFdcId: 2259793,
    note: 'Cucumber curd raita vs plain whole-milk yogurt',
  },
  { slug: 'in-mango-lassi', refFdcId: 169898, note: 'Mango yogurt lassi vs fruit yogurt' },
  {
    slug: 'in-banana-milkshake',
    refFdcId: 170883,
    note: 'Home-style banana milk shake vs thick chocolate milkshake',
  },
  { slug: 'black-coffee-brewed', refFdcId: 171881, note: 'Black coffee vs USDA brewed coffee' },
  {
    slug: 'masala-chai-milk-tea',
    refFdcId: 174155,
    note: 'Milk & sugar masala chai vs plain unsweetened brewed tea',
  },
  {
    slug: 'bagel-with-cream-cheese',
    refFdcId: 174899,
    note: 'Bagel w/ cream cheese vs plain bagel',
  },
  {
    slug: 'jam-on-whole-wheat-toast',
    refFdcId: 174916,
    note: 'Jam on whole-wheat toast vs whole-wheat pita',
  },
  {
    slug: 'maggi-masala-noodles',
    refFdcId: 168919,
    note: 'Cooked masala noodles w/ veg vs cooked egg noodles',
  },
  {
    slug: 'street-veg-chow-mein-indian',
    refFdcId: 168919,
    note: 'Stir-fried noodles w/ oil & veg vs cooked egg noodles',
  },
  {
    slug: 'indian-masala-fish-fry',
    refFdcId: 175177,
    note: 'Pan-fried masala fish vs dry-heat tilapia (oil+rice flour adds kcal)',
  },
  {
    slug: 'bengali-chingri-malai-curry',
    refFdcId: 175180,
    note: 'Prawn coconut milk curry vs plain cooked shrimp',
  },
  {
    slug: 'tandoori-chicken-punjabi',
    refFdcId: 172387,
    note: 'Yogurt-roasted chicken thigh vs fried chicken thigh',
  },
  {
    slug: 'gujarati-khakhra',
    refFdcId: 172749,
    note: 'Crisp roasted wheat khakhra vs whole-wheat crackers',
  },
  {
    slug: 'rice-kheer-north',
    refFdcId: 168782,
    note: 'Cardamom rice kheer vs ready-to-eat rice pudding',
  },
  {
    slug: 'gulab-jamun',
    refFdcId: 174990,
    note: 'Ghee-fried milk-solid syrup ball vs cake doughnut',
  },
  {
    slug: 'jeera-aloo-north',
    refFdcId: 170114,
    note: 'Cumin-tempered potatoes vs plain boiled potatoes',
  },
  {
    slug: 'bhindi-do-pyaza-north',
    refFdcId: 170098,
    note: 'Okra onion stir-fry vs plain boiled okra (oil adds kcal)',
  },
  {
    slug: 'baingan-bharta-punjabi',
    refFdcId: 169352,
    note: 'Smoky mashed eggplant w/ oil vs boiled eggplant (oil adds kcal)',
  },
];

function main() {
  const rootDir = path.resolve(__dirname, '..', '..');
  const usdaFoods = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'data', 'foods.usda.json'), 'utf8'),
  ) as ImportedUsdaFood[];
  const templates = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'data', 'dishes.templates.json'), 'utf8'),
  ) as DishTemplate[];

  const usdaByFdc = new Map<number, ImportedUsdaFood>(usdaFoods.map((f) => [f.fdc_id, f]));
  const usdaById = new Map<string, ImportedUsdaFood>(usdaFoods.map((f) => [f.id, f]));
  const slugToName = new Map<string, string>(
    INDIAN_400_DISH_BLUEPRINTS.map((bp) => [bp.slug, bp.name]),
  );
  const tplByName = new Map<string, DishTemplate>(templates.map((t) => [t.name, t]));

  const rows: string[] = [
    '# 40-Dish USDA Reference Spot Check (G1 New Dishes)',
    '',
    'Generated via `pnpm exec tsx scripts/import/spot-check-40-new-dishes.ts`. Every new recipe is tagged `NEEDS DIETITIAN REVIEW`. Items > 15% vs the nearest single USDA reference are explicitly flagged and justified.',
    '',
    '| # | Dish | Our kcal/100g | USDA Ref (FDC ID & Link) | Ref kcal/100g | Diff | Status | Justification / Note |',
    '|---:|---|---:|---|---:|---:|---|---|',
  ];

  let flagged = 0;
  SPOT_CHECKS_40.forEach((spec, idx) => {
    const dishName = slugToName.get(spec.slug);
    const tpl = dishName ? tplByName.get(dishName) : undefined;
    const refFood = usdaByFdc.get(spec.refFdcId);
    if (!tpl || !refFood) {
      throw new Error(`Missing dish (${spec.slug}) or USDA ref (${spec.refFdcId})`);
    }
    const ingInputs = tpl.ingredients.map((ing) => {
      const base = usdaById.get(ing.foodId)!;
      const per100: NutritionPer100g = {
        calories: base.calories,
        protein_g: base.protein_g,
        carbs_g: base.carbs_g,
        fat_g: base.fat_g,
        fiber_g: base.fiber_g,
      };
      return { name: ing.name, food: per100, grams: ing.grams, isOil: ing.isOil };
    });
    const calc = computeDishTemplateNutrition(ingInputs, {
      targetPortionGrams: tpl.default_portion_grams,
      yieldFactor: tpl.yield_factor,
    }).per100g;

    const pctDiff =
      refFood.calories > 0
        ? Math.round(((calc.calories - refFood.calories) / refFood.calories) * 1000) / 10
        : 0;
    const isFlagged = Math.abs(pctDiff) > 15;
    if (isFlagged) flagged += 1;
    const status = isFlagged
      ? '`FLAG (>15%) • NEEDS DIETITIAN REVIEW`'
      : '`NEEDS DIETITIAN REVIEW`';
    const fdcUrl = `https://fdc.nal.usda.gov/food-details/${refFood.fdc_id}/nutrients`;

    rows.push(
      `| ${idx + 1} | ${tpl.name} | ${Math.round(calc.calories)} | [${refFood.name} (FDC ${refFood.fdc_id})](${fdcUrl}) | ${Math.round(refFood.calories)} | ${pctDiff >= 0 ? '+' : ''}${pctDiff}% | ${status} | ${spec.note} |`,
    );
  });

  rows.push('');
  rows.push(
    `Total checked: **40** · Flagged (>15%): **${flagged}** · All marked \`NEEDS DIETITIAN REVIEW\`.`,
  );
  rows.push('');

  const outPath = path.join(rootDir, 'docs', 'SPOT_CHECK_40_NEW_DISHES.md');
  fs.writeFileSync(outPath, rows.join('\n'), 'utf8');
  console.log(`✅ Wrote 40-dish spot check (${flagged}/40 flagged >15%) -> ${outPath}`);
}

main();
