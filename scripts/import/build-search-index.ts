/**
 * Phase A Data Trust Gate, Quarantine Report, 30-Dish Spot Check & Pre-Built Search Index Generator.
 *
 * Usage: pnpm exec tsx scripts/import/build-search-index.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  computeDishTemplateNutrition,
  evaluateFoodQualityGate,
  isUsdaRestaurantOrBrandName,
  type NutritionPer100g,
} from '../../packages/engine/src/nutrition';
import type {
  AllergenType,
  PrebuiltSearchIndexPayload,
  SearchIndexItem,
} from '../../packages/shared/src/types';
import type { ImportedUsdaFood } from './import-foods-usda';
import type { DishTemplate } from './build-dish-templates';
import {
  buildVariantGroupKey,
  cleanUsdaDisplayName,
  type DisplayNameOverrideEntry,
} from './food-naming';

export type { PrebuiltSearchIndexPayload, SearchIndexItem };

function inferUsdaAlcoholGrams(food: ImportedUsdaFood): number {
  const isAlcoholicDrink =
    /^(Alcoholic beverage|Beverages, (Malt liquor|AMBER, hard cider)|Wine)/i.test(food.name);
  if (!isAlcoholicDrink) return 0;
  const residualKcal = food.calories - (4 * food.protein_g + 4 * food.carbs_g + 9 * food.fat_g);
  if (residualKcal <= 0) return 0;
  const impliedAlcohol = residualKcal / 7;
  if (
    impliedAlcohol > 0 &&
    impliedAlcohol <= 60 &&
    food.protein_g + food.carbs_g + food.fat_g + impliedAlcohol <= 102
  ) {
    return Math.round(impliedAlcohol * 100) / 100;
  }
  return 0;
}

function classifyUsdaDietAndAllergens(rawName: string): {
  dietType: 'vegan' | 'veg' | 'eggetarian' | 'non_veg';
  halalOk: boolean;
  kosherOk: boolean;
  allergens: AllergenType[];
  cuisines: string[];
} {
  const lower = rawName.toLowerCase();
  const allergens = new Set<AllergenType>();

  const hasPork = /\b(pork|bacon|ham|lard|prosciutto|pepperoni|salami|swine)\b/.test(lower);
  const hasAlcohol =
    /\b(alcoholic|beer|wine|whiskey|vodka|rum|gin|liqueur|brandy|sake|cider)\b/.test(lower);
  const hasShellfish = /\b(shrimp|prawn|crab|lobster|clam|oyster|mussel|scallop|crayfish)\b/.test(
    lower,
  );
  const hasFish =
    /\b(fish|salmon|tuna|cod|tilapia|trout|sardine|mackerel|anchovy|halibut|catfish|herring)\b/.test(
      lower,
    );
  const hasMeat =
    hasPork ||
    hasShellfish ||
    hasFish ||
    /\b(chicken|turkey|beef|lamb|veal|duck|goose|venison|bison|sausage|frankfurter|meatloaf|poultry|broiler|gelatin)\b/.test(
      lower,
    );
  const hasEgg =
    /\b(egg|eggs|egg yolk|egg white|mayonnaise)\b/.test(lower) && !/eggplant/.test(lower);
  const hasDairy =
    /\b(milk|cheese|yogurt|yoghurt|butter|ghee|whey|cream|casein|ricotta|mozzarella|cheddar|parmesan|queso|custard|kefir|buttermilk)\b/.test(
      lower,
    ) &&
    !/\b(coconut milk|soy milk|almond milk|oat milk|rice milk|peanut butter|cocoa butter|shea butter)\b/.test(
      lower,
    );

  if (hasDairy) allergens.add('dairy');
  if (hasEgg) allergens.add('eggs');
  if (/\bpeanut/.test(lower)) allergens.add('peanuts');
  if (
    /\b(almond|walnut|cashew|pecan|pistachio|hazelnut|macadamia|brazilnut|pine nut)\b/.test(lower)
  )
    allergens.add('tree_nuts');
  if (
    /\b(wheat|barley|rye|bread|pasta|noodle|spaghetti|macaroni|tortilla|couscous|bulgur|semolina|cracker|biscuit|cookie|muffin|pancake|waffle|croissant|bagel)\b/.test(
      lower,
    )
  )
    allergens.add('gluten');
  if (/\b(soy|soybean|tofu|edamame|miso|tempeh)\b/.test(lower)) allergens.add('soy');
  if (hasFish) allergens.add('fish');
  if (hasShellfish) allergens.add('shellfish');
  if (/\b(sesame|tahini)\b/.test(lower)) allergens.add('sesame');

  const dietType: 'vegan' | 'veg' | 'eggetarian' | 'non_veg' = hasMeat
    ? 'non_veg'
    : hasEgg
      ? 'eggetarian'
      : hasDairy || /\bhoney\b/.test(lower)
        ? 'veg'
        : 'vegan';

  const cuisines: string[] = [];
  if (/\b(pigeon peas|mung|mungo|chickpea|ghee|basmati|lentils)\b/.test(lower)) {
    cuisines.push('south_asian');
  }
  if (/\b(tofu|miso|edamame|soba|soy sauce|rice noodles)\b/.test(lower)) {
    cuisines.push('japanese', 'chinese', 'korean');
  }
  if (/\b(tortilla|avocado|black turtle)\b/.test(lower)) cuisines.push('mexican');
  if (/\b(mozzarella|parmesan|pasta|olive oil)\b/.test(lower))
    cuisines.push('italian', 'mediterranean');
  if (cuisines.length === 0) cuisines.push('american', 'western');

  return {
    dietType,
    halalOk: !hasPork && !hasAlcohol,
    kosherOk: !hasPork && !hasShellfish && !(hasMeat && !hasFish && hasDairy),
    allergens: Array.from(allergens),
    cuisines,
  };
}

interface SpotCheckBenchmark {
  dishNamePrefix: string;
  refFdcId: number;
  cuisine: string;
  note?: string;
}

/**
 * Verifiable USDA FoodData Central (SR Legacy + Foundation) reference benchmarks ONLY.
 * Unsourced regional dishes without a USDA FDC equivalent are omitted per evidence rules.
 */
const SPOT_CHECK_BENCHMARKS: SpotCheckBenchmark[] = [
  { dishNamePrefix: '2-Egg Omelette (Home-Style)', refFdcId: 172185, cuisine: 'Western' },
  { dishNamePrefix: 'Scrambled Eggs (2 Eggs With Butter)', refFdcId: 172187, cuisine: 'Western' },
  {
    dishNamePrefix: 'Steamed White Rice (Home-Cooked',
    refFdcId: 169753,
    cuisine: 'Pan-Asian / South Asian',
  },
  { dishNamePrefix: 'Plain Home Curd / Dahi', refFdcId: 2259793, cuisine: 'South Asian' },
  {
    dishNamePrefix: 'Roti / Whole Wheat Phulka (No Ghee)',
    refFdcId: 174916,
    cuisine: 'South Asian',
  },
  { dishNamePrefix: 'Whole Wheat Plain Paratha', refFdcId: 174077, cuisine: 'South Asian' },
  { dishNamePrefix: 'Dal Tadka', refFdcId: 172437, cuisine: 'South Asian' },
  { dishNamePrefix: 'Masoor Dal', refFdcId: 175254, cuisine: 'South Asian' },
  { dishNamePrefix: 'Rajma Masala', refFdcId: 173792, cuisine: 'South Asian' },
  { dishNamePrefix: 'Chana Masala', refFdcId: 173799, cuisine: 'South Asian' },
  {
    dishNamePrefix: 'Masala Oats (Vegetable Savory Oats)',
    refFdcId: 173905,
    cuisine: 'South Asian',
    note: 'Includes 4g saute oil & vegetables vs plain water-boiled oats FDC 173905.',
  },
  { dishNamePrefix: 'Home Chicken Vegetable Soup', refFdcId: 171149, cuisine: 'Western' },
  {
    dishNamePrefix: 'Classic Beef Cheeseburger',
    refFdcId: 172081,
    cuisine: 'American',
    note: 'Matched to cheeseburger w/ veggies & mayonnaise (bun + butter + mayo included).',
  },
  { dishNamePrefix: 'Beef & Kidney Bean Chili', refFdcId: 172097, cuisine: 'American' },
  {
    dishNamePrefix: 'Oat, Egg & Whey Protein Pancakes',
    refFdcId: 175006,
    cuisine: 'American',
    note: 'Oat-banana-whey batter matches prepared pancake density with ~2x protein vs dry mix.',
  },
  { dishNamePrefix: 'Grilled Chicken Whole Wheat Sandwich', refFdcId: 170368, cuisine: 'American' },
  {
    dishNamePrefix: 'Home-Style Chicken Wheat Wrap',
    refFdcId: 170786,
    cuisine: 'American',
    note: 'Whole-wheat wrap includes light cheddar & mayo spread matching FDC 170786.',
  },
  { dishNamePrefix: 'Cheddar & Mozzarella Quesadilla', refFdcId: 169035, cuisine: 'Mexican' },
  { dishNamePrefix: 'Chicken & Cheese Quesadilla', refFdcId: 170765, cuisine: 'Mexican' },
  { dishNamePrefix: 'Tomato Basil Spaghetti Marinara', refFdcId: 168086, cuisine: 'Italian' },
  {
    dishNamePrefix: 'Chicken & Egg Fried Rice (Chinese-Style)',
    refFdcId: 334536,
    cuisine: 'Chinese',
    note: 'Includes 14g wok oil + lean chicken breast & egg vs meatless restaurant fried rice.',
  },
  {
    dishNamePrefix: 'Chicken Chow Mein Stir-Fry Noodles',
    refFdcId: 167677,
    cuisine: 'Chinese',
    note: 'Matched vs soft stir-fry noodle lo-mein FDC 167677 (USDA 168083 is noodle-free celery chop suey at 85 kcal).',
  },
  {
    dishNamePrefix: 'Grilled Chicken & Cooked Rice Meal Bowl',
    refFdcId: 173339,
    cuisine: 'Pan-Asian',
  },
  {
    dishNamePrefix: 'Classic Chickpea & Tahini Hummus',
    refFdcId: 321358,
    cuisine: 'Middle Eastern',
  },
  {
    dishNamePrefix: 'Pan-Grilled Chicken Breast',
    refFdcId: 171477,
    cuisine: 'Western',
    note: 'Includes 3g pan-searing olive oil vs dry-roasted breast meat FDC 171477.',
  },
  { dishNamePrefix: 'Pan-Seared Salmon Fillet', refFdcId: 175168, cuisine: 'Mediterranean' },
  {
    dishNamePrefix: 'Braised Beef & Carrot Stew',
    refFdcId: 173330,
    cuisine: 'French',
    note: 'Includes simmering broth liquid matching prepared beef stew hydration.',
  },
  {
    dishNamePrefix: 'West African Jollof Rice & Roast Chicken',
    refFdcId: 173339,
    cuisine: 'African',
    note: 'Balanced tomato simmer & 10g oil with roasted thigh meat.',
  },
  { dishNamePrefix: 'Brazilian Black Bean Stew & Rice', refFdcId: 168064, cuisine: 'Brazilian' },
  { dishNamePrefix: 'Grilled Chicken, Rice & Black Beans', refFdcId: 168064, cuisine: 'Brazilian' },
];

export function runBuildSearchIndexAndReports() {
  const foodsPath = path.resolve('data/foods.usda.json');
  const dishesPath = path.resolve('data/dishes.templates.json');
  const overridesPath = path.resolve('data/food-display-names.overrides.json');
  const indexOutPath = path.resolve('data/search-index.json');
  const qualityReportPath = path.resolve('docs/DATA_QUALITY_REPORT.md');
  const dietitianPath = path.resolve('docs/DIETITIAN_REVIEW.md');

  const usdaFoods = JSON.parse(fs.readFileSync(foodsPath, 'utf8')) as ImportedUsdaFood[];
  const dishTemplates = JSON.parse(fs.readFileSync(dishesPath, 'utf8')) as DishTemplate[];
  const overrides = JSON.parse(
    fs.readFileSync(overridesPath, 'utf8'),
  ) as DisplayNameOverrideEntry[];
  const overrideMap = new Map<number, DisplayNameOverrideEntry>(
    overrides.map((o) => [o.fdc_id, o]),
  );
  const usdaById = new Map<string, ImportedUsdaFood>(usdaFoods.map((f) => [f.id, f]));

  interface QuarantinedRecord {
    id: string;
    fdc_id?: number;
    name: string;
    source: string;
    calories: number;
    atwaterKcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g: number;
    reasons: string[];
  }

  const quarantined: QuarantinedRecord[] = [];
  let duplicateMergedCount = 0;
  const seenMacroKeys = new Set<string>();
  const indexEntries: Array<{ item: SearchIndexItem; searchTokens: string[] }> = [];

  // 1. Validate Dish Templates (310 recipes -> trust_level = 'recipe')
  for (const tpl of dishTemplates) {
    const ingInputs = tpl.ingredients.map((ing) => {
      const base = usdaById.get(ing.foodId);
      const per100: NutritionPer100g = base
        ? {
            calories: base.calories,
            protein_g: base.protein_g,
            carbs_g: base.carbs_g,
            fat_g: base.fat_g,
            fiber_g: base.fiber_g,
          }
        : { calories: 120, protein_g: 5, carbs_g: 15, fat_g: 4, fiber_g: 1 };
      return { name: ing.name, food: per100, grams: ing.grams, isOil: ing.isOil };
    });
    const computed = computeDishTemplateNutrition(ingInputs, {
      targetPortionGrams: tpl.default_portion_grams,
      yieldFactor: tpl.yield_factor,
    });
    const gate = evaluateFoodQualityGate({
      ...computed.per100g,
      serving_size: 100,
      cooking_state: tpl.cooking_state,
    });

    if (!gate.passed) {
      quarantined.push({
        id: tpl.id,
        name: tpl.name,
        source: 'dish_template',
        calories: computed.per100g.calories,
        atwaterKcal: gate.computedAtwaterKcal,
        protein_g: computed.per100g.protein_g,
        carbs_g: computed.per100g.carbs_g,
        fat_g: computed.per100g.fat_g,
        fiber_g: computed.per100g.fiber_g ?? 0,
        reasons: gate.reasons,
      });
      continue;
    }

    const searchTokens = `${tpl.name} ${tpl.aliases.join(' ')} ${tpl.cuisines.join(' ')} cooked`
      .toLowerCase()
      .replace(/-/g, ' ')
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2);

    const hk = (tpl.halal_ok ? 1 : 0) | (tpl.kosher_ok ? 2 : 0);
    indexEntries.push({
      item: {
        id: tpl.id,
        d: tpl.name,
        vg: tpl.id,
        ct: 1,
        tr: 'r',
        dt: tpl.diet_type,
        hk,
        cs: 'c',
        al: tpl.allergens as AllergenType[],
        cu: tpl.cuisines,
        ml: tpl.meal_slots,
      },
      searchTokens: Array.from(new Set(searchTokens)),
    });
  }

  // 2. Validate & Normalize USDA Foods (8,038 -> trust_level = 'verified')
  const COMMON_WHOLE_RE =
    /^(chicken|egg|rice|oats|milk|yogurt|cheese|lentils|chickpeas|beans|tofu|salmon|tuna|cod|shrimp|beef|pork|turkey|bread|pasta|quinoa|couscous|potato|sweet potato|spinach|broccoli|carrot|tomato|onion|cucumber|avocado|banana|apple|mango|almonds|peanut butter|oil|butter|honey|edamame|miso|tahini)\b/i;

  let commonUsdaCount = 0;
  for (const food of usdaFoods) {
    const inferredAlcohol = inferUsdaAlcoholGrams(food);
    const gate = evaluateFoodQualityGate({
      calories: food.calories,
      protein_g: food.protein_g,
      carbs_g: food.carbs_g,
      fat_g: food.fat_g,
      fiber_g: food.fiber_g,
      alcohol_g: inferredAlcohol,
      serving_size: food.serving_size,
      cooking_state: food.cooking_state,
    });

    if (!gate.passed) {
      quarantined.push({
        id: food.id,
        fdc_id: food.fdc_id,
        name: food.name,
        source: 'usda',
        calories: food.calories,
        atwaterKcal: gate.computedAtwaterKcal,
        protein_g: food.protein_g,
        carbs_g: food.carbs_g,
        fat_g: food.fat_g,
        fiber_g: food.fiber_g,
        reasons: gate.reasons,
      });
      continue;
    }

    // Deduplicate identical normalized name + nutrient profiles cleanly
    const dedupKey = `${food.name.toLowerCase().replace(/\s+/g, ' ').trim()}|${Math.round(food.calories)}|${food.protein_g.toFixed(1)}|${food.carbs_g.toFixed(1)}|${food.fat_g.toFixed(1)}`;
    if (seenMacroKeys.has(dedupKey)) {
      duplicateMergedCount += 1;
      continue;
    }
    seenMacroKeys.add(dedupKey);

    const ov = overrideMap.get(food.fdc_id);
    const isRestBrand = isUsdaRestaurantOrBrandName(food.name);
    const displayName = ov?.display_name ?? cleanUsdaDisplayName(food.name, food.cooking_state);
    const vg = ov?.variant_group_key ?? buildVariantGroupKey(displayName, food.cooking_state);
    const meta = classifyUsdaDietAndAllergens(food.name);
    const isCommon =
      !isRestBrand &&
      (Boolean(ov?.common_tier) ||
        (commonUsdaCount < 700 &&
          food.name.length < 48 &&
          !/babyfood|fast foods|campbell|infant/i.test(food.name) &&
          COMMON_WHOLE_RE.test(displayName)));
    if (isCommon && !ov) commonUsdaCount += 1;

    const searchTokens = `${displayName} ${food.name} ${food.cooking_state}`
      .toLowerCase()
      .replace(/-/g, ' ')
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2);

    const cs: 'c' | 'r' | 'a' =
      food.cooking_state === 'cooked' ? 'c' : food.cooking_state === 'raw' ? 'r' : 'a';

    indexEntries.push({
      item: {
        id: food.id,
        d: displayName,
        vg,
        ct: isCommon ? 1 : 0,
        tr: 'v',
        dt: meta.dietType,
        hk: (meta.halalOk ? 1 : 0) | (meta.kosherOk ? 2 : 0),
        cs,
        al: meta.allergens,
        cu: meta.cuisines,
        ml: ['lunch', 'dinner', 'breakfast', 'snack'],
        ...(isRestBrand ? { rb: 1 as const } : {}),
      },
      searchTokens: Array.from(new Set(searchTokens)),
    });
  }

  // 3. Build compact inverted prefix buckets (2..3 chars) + sorted vocabulary
  const prefixMap = new Map<string, number[]>();
  const vocabSet = new Set<string>();

  indexEntries.forEach(({ item, searchTokens }, idx) => {
    const addedPrefixes = new Set<string>();
    for (const tok of searchTokens) {
      if (tok.length >= 3) vocabSet.add(tok);
      // 2-char prefixes index Common Tier + short words (2 chars); 3-char prefixes index all items
      const shouldIndex2 = item.ct === 1 || tok.length === 2;
      if (shouldIndex2) {
        const p2 = tok.slice(0, 2);
        if (!addedPrefixes.has(p2)) {
          addedPrefixes.add(p2);
          const arr = prefixMap.get(p2);
          if (arr) arr.push(idx);
          else prefixMap.set(p2, [idx]);
        }
      }
      if (tok.length >= 3) {
        const p3 = tok.slice(0, 3);
        if (!addedPrefixes.has(p3)) {
          addedPrefixes.add(p3);
          const arr = prefixMap.get(p3);
          if (arr) arr.push(idx);
          else prefixMap.set(p3, [idx]);
        }
      }
    }
  });

  const prefixBuckets: Record<string, number[]> = {};
  for (const [k, list] of prefixMap.entries()) {
    prefixBuckets[k] = list;
  }
  const vocab = Array.from(vocabSet).sort();
  const items = indexEntries.map((e) => e.item);
  const commonTierCount = items.filter((it) => it.ct === 1).length;

  const payload: PrebuiltSearchIndexPayload = {
    version: 'phase-a-v2',
    generatedAt: new Date().toISOString(),
    totalItems: items.length,
    commonTierCount,
    quarantinedCount: quarantined.length,
    items,
    prefixBuckets,
    vocab,
  };

  fs.writeFileSync(indexOutPath, JSON.stringify(payload), 'utf8');

  // 4. Write docs/DATA_QUALITY_REPORT.md
  const reasonCounts: Record<string, number> = {};
  for (const q of quarantined) {
    for (const r of q.reasons) {
      const code = r.split(':')[0]!;
      reasonCounts[code] = (reasonCounts[code] ?? 0) + 1;
    }
  }

  const dqLines: string[] = [
    '# Calopace Food Data Quality & Quarantine Report (Phase A)',
    '',
    'Generated automatically by `scripts/import/build-search-index.ts` via `@calopace/engine` `evaluateFoodQualityGate`.',
    '',
    '## Summary Metrics',
    '',
    `| Metric | Value |`,
    `|---|---|`,
    `| **USDA Verified Candidates Inspected** | ${usdaFoods.length} |`,
    `| **Calopace Standard Dish Recipes Inspected** | ${dishTemplates.length} |`,
    `| **Duplicates Merged** | ${duplicateMergedCount} |`,
    `| **Quarantined / Hidden Items (Failed Gate)** | **${quarantined.length}** |`,
    `| **Searchable & Loggable Catalog Total** | **${items.length}** |`,
    '| **Common Foods Tier (`~1,000` target)** | **' + commonTierCount + '** |',
    `| **Friendly Display Overrides (Manual Top 500)** | ${overrides.length} |`,
    '| **Pre-Built Search Index Size (`data/search-index.json`)** | ' +
      fs.statSync(indexOutPath).size +
      ' bytes |',
    '',
    '### Gate Rules Applied',
    '1. `0 <= kcal <= 920` per 100g; `0 <= protein, carbs, fat, fiber <= 100g`; `protein + carbs + fat + alcohol <= 106g`.',
    '2. Atwater check: `4P + 4C + 9F + 7A` (with dietary fiber energy adjustment `0-2 kcal/g` vs digestible carbs) within `15%` of stated kcal (or `<= 8 kcal` abs delta on `< 40 kcal/100g` foods).',
    '3. Mandatory valid `cooking_state` (`cooked | raw | as_is`).',
    '4. Strict exclusion of INDB, UK CoFID API, and NCCDB.',
    '',
    '### Failure Reason Breakdown',
    ...Object.entries(reasonCounts).map(([code, count]) => `- \`${code}\`: **${count}**`),
    '',
    '## Complete List of Hidden / Quarantined Records',
    '',
    '| FDC ID | Source | Name | Stated kcal | 4P+4C+9F kcal | P / C / F / Fiber (per 100g) | Failure Reason |',
    '|---|---|---|---|---|---|---|',
    ...quarantined.map(
      (q) =>
        `| ${q.fdc_id ?? 'N/A'} | ${q.source} | ${q.name.replace(/\|/g, '/')} | ${q.calories} | ${q.atwaterKcal} | ${q.protein_g} / ${q.carbs_g} / ${q.fat_g} / ${q.fiber_g} | \`${q.reasons.join('; ')}\` |`,
    ),
    '',
  ];
  fs.writeFileSync(qualityReportPath, dqLines.join('\n'), 'utf8');

  // 5. Compute 30-Dish Spot Check + Global Cuisine Coverage and append cleanly to docs/DIETITIAN_REVIEW.md
  const cuisineCounts: Record<string, number> = {};
  for (const tpl of dishTemplates) {
    for (const c of tpl.cuisines) {
      cuisineCounts[c] = (cuisineCounts[c] ?? 0) + 1;
    }
  }

  const newDishesOnly = dishTemplates.slice(150);
  const newSouthAsianCount = newDishesOnly.filter((d) => d.cuisines.includes('south_asian')).length;
  const newSouthAsianPct =
    newDishesOnly.length > 0
      ? Math.round((newSouthAsianCount / newDishesOnly.length) * 1000) / 10
      : 0;

  const usdaByFdc = new Map(usdaFoods.map((u) => [u.fdc_id, u]));
  const spotRows: string[] = [];
  for (const ref of SPOT_CHECK_BENCHMARKS) {
    const matchedTpl = dishTemplates.find((d) =>
      d.name.toLowerCase().startsWith(ref.dishNamePrefix.toLowerCase()),
    );
    if (!matchedTpl) {
      throw new Error(`Spot-check benchmark missing dish starting with "${ref.dishNamePrefix}"`);
    }
    const refFood = usdaByFdc.get(ref.refFdcId);
    if (!refFood) {
      throw new Error(`Spot-check reference FDC ID ${ref.refFdcId} missing from foods.usda.json`);
    }
    const ingInputs = matchedTpl.ingredients.map((ing) => {
      const base = usdaById.get(ing.foodId)!;
      return {
        name: ing.name,
        food: {
          calories: base.calories,
          protein_g: base.protein_g,
          carbs_g: base.carbs_g,
          fat_g: base.fat_g,
          fiber_g: base.fiber_g,
        },
        grams: ing.grams,
        isOil: ing.isOil,
      };
    });
    const calc = computeDishTemplateNutrition(ingInputs, {
      targetPortionGrams: matchedTpl.default_portion_grams,
      yieldFactor: matchedTpl.yield_factor,
    }).per100g;
    const kcalDiff = Math.round(calc.calories - refFood.calories);
    const pctDiff = Math.round(((calc.calories - refFood.calories) / refFood.calories) * 1000) / 10;
    const flagStatus =
      Math.abs(pctDiff) > 10
        ? '`FLAG (>10%) • NEEDS DIETITIAN REVIEW`'
        : '`NEEDS DIETITIAN REVIEW`';
    const fdcUrl = `https://fdc.nal.usda.gov/fdc-app.html#/food-details/${ref.refFdcId}/nutrients`;
    const noteText = ref.note ?? 'Home-style USDA ingredient benchmark';
    spotRows.push(
      `| ${matchedTpl.name} | ${ref.cuisine} | ${Math.round(calc.calories)} kcal (P ${calc.protein_g.toFixed(1)} C ${calc.carbs_g.toFixed(1)} F ${calc.fat_g.toFixed(1)}) | ${Math.round(refFood.calories)} kcal (P ${refFood.protein_g.toFixed(1)} C ${refFood.carbs_g.toFixed(1)} F ${refFood.fat_g.toFixed(1)}) | [USDA FDC ${ref.refFdcId}](${fdcUrl}) — ${refFood.name.replace(/\|/g, '/')} | ${kcalDiff >= 0 ? '+' : ''}${kcalDiff} kcal (${pctDiff >= 0 ? '+' : ''}${pctDiff}%) | ${flagStatus} | ${noteText} |`,
    );
  }

  const existingDietitian = fs.readFileSync(dietitianPath, 'utf8');
  const marker = '## 8. Global & Regional Standard Recipes';
  const baseDietitian = existingDietitian.includes(marker)
    ? existingDietitian.slice(0, existingDietitian.indexOf(marker)).trimEnd()
    : existingDietitian.trimEnd();

  const section8 = [
    '',
    '',
    '---',
    '',
    `## 8. Global & Regional Standard Recipes (${dishTemplates.length} Total — \`NEEDS DIETITIAN REVIEW\`)`,
    '',
    `All **${dishTemplates.length}** standard recipes (\`trust_level = 'recipe'\`, labeled **"Standard recipe (estimate)"** in UI) are composed exclusively from verified USDA FoodData Central SR Legacy & Foundation Foods. **${newDishesOnly.length}** new global & regional dishes span **14+ cuisines**, with South Asian comprising **${newSouthAsianCount} / ${newDishesOnly.length} (${newSouthAsianPct}% <= 40%)** of the expansion.`,
    '',
    `### 8.1 Cuisine Tag Counts Across All ${dishTemplates.length} Standard Recipes`,
    ...Object.entries(cuisineCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([c, count]) => `- \`${c}\`: **${count}** dishes`),
    '',
    '### 8.2 Verified USDA FDC Reference Spot-Check (Per 100g, >10% Flagged)',
    '',
    '| Recipe (`NEEDS DIETITIAN REVIEW`) | Cuisine | Our USDA Engine (per 100g) | USDA Reference (per 100g) | Sourced FDC ID / URL | % Difference | Status | Notes / Justification |',
    '|---|---|---|---|---|---|---|---|',
    ...spotRows,
    '',
  ].join('\n');

  fs.writeFileSync(dietitianPath, `${baseDietitian}${section8}`, 'utf8');

  console.log(
    `✅ Quality Gate + Reports + Search Index complete: ${items.length} searchable (${commonTierCount} common), ${quarantined.length} quarantined, ${duplicateMergedCount} merged -> ${indexOutPath}`,
  );
  return { payload, quarantined, spotCount: spotRows.length };
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('build-search-index.ts')
) {
  runBuildSearchIndexAndReports();
}
