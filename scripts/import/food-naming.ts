import * as fs from 'node:fs';
import * as path from 'node:path';
import { isUsdaRestaurantOrBrandName } from '../../packages/engine/src/nutrition';
import type { ImportedUsdaFood } from './import-foods-usda';

export interface DisplayNameOverrideEntry {
  fdc_id: number;
  display_name: string;
  variant_group_key: string;
  common_tier: boolean;
}

const PINNED_TOP_OVERRIDES: Array<{
  fdc_id: number;
  display_name: string;
  variant_group_key: string;
}> = [
  {
    fdc_id: 2346396,
    display_name: 'Rolled Oats (Old-Fashioned, Dry)',
    variant_group_key: 'oats-dry',
  },
  { fdc_id: 2346397, display_name: 'Steel-Cut Oats (Dry)', variant_group_key: 'oats-dry' },
  { fdc_id: 173905, display_name: 'Oatmeal (Cooked With Water)', variant_group_key: 'oats-cooked' },
  { fdc_id: 171287, display_name: 'Whole Egg (Fresh, Raw)', variant_group_key: 'egg-whole' },
  { fdc_id: 173424, display_name: 'Boiled Egg (Hard-Cooked)', variant_group_key: 'egg-whole' },
  { fdc_id: 172183, display_name: 'Egg White (Raw)', variant_group_key: 'egg-white' },
  {
    fdc_id: 168935,
    display_name: 'White Rice (Long-Grain, Cooked)',
    variant_group_key: 'white-rice-cooked',
  },
  {
    fdc_id: 169756,
    display_name: 'White Rice (Long-Grain, Raw)',
    variant_group_key: 'white-rice-raw',
  },
  {
    fdc_id: 169704,
    display_name: 'Brown Rice (Long-Grain, Cooked)',
    variant_group_key: 'brown-rice-cooked',
  },
  {
    fdc_id: 331960,
    display_name: 'Chicken Breast (Skinless, Cooked)',
    variant_group_key: 'chicken-breast-cooked',
  },
  {
    fdc_id: 171477,
    display_name: 'Chicken Breast (Skinless, Roasted)',
    variant_group_key: 'chicken-breast-cooked',
  },
  {
    fdc_id: 171077,
    display_name: 'Chicken Breast (Skinless, Raw)',
    variant_group_key: 'chicken-breast-raw',
  },
  {
    fdc_id: 172388,
    display_name: 'Chicken Thigh (Meat Only, Roasted)',
    variant_group_key: 'chicken-thigh-cooked',
  },
  { fdc_id: 746782, display_name: 'Whole Milk (3.25% Fat)', variant_group_key: 'milk-dairy' },
  { fdc_id: 746778, display_name: 'Reduced-Fat Milk (2% Fat)', variant_group_key: 'milk-dairy' },
  {
    fdc_id: 2259793,
    display_name: 'Plain Whole-Milk Yogurt / Curd',
    variant_group_key: 'yogurt-plain',
  },
  {
    fdc_id: 330137,
    display_name: 'Greek Yogurt (Plain, Nonfat)',
    variant_group_key: 'greek-yogurt',
  },
  {
    fdc_id: 172223,
    display_name: 'Fresh Paneer / Queso Fresco Cheese',
    variant_group_key: 'paneer-fresh-cheese',
  },
  {
    fdc_id: 172437,
    display_name: 'Toor Dal / Pigeon Peas (Cooked)',
    variant_group_key: 'toor-dal-cooked',
  },
  { fdc_id: 172421, display_name: 'Brown Lentils (Cooked)', variant_group_key: 'lentils-cooked' },
  {
    fdc_id: 174257,
    display_name: 'Moong Dal / Mung Beans (Cooked)',
    variant_group_key: 'moong-dal-cooked',
  },
  {
    fdc_id: 173757,
    display_name: 'Chickpeas / Kabuli Chana (Cooked)',
    variant_group_key: 'chickpeas-cooked',
  },
  {
    fdc_id: 175194,
    display_name: 'Rajma / Kidney Beans (Cooked)',
    variant_group_key: 'kidney-beans-cooked',
  },
  { fdc_id: 175239, display_name: 'Black Beans (Cooked)', variant_group_key: 'black-beans-cooked' },
  { fdc_id: 172448, display_name: 'Firm Tofu', variant_group_key: 'tofu' },
  { fdc_id: 173944, display_name: 'Banana (Fresh)', variant_group_key: 'banana' },
  { fdc_id: 171688, display_name: 'Apple (Fresh, With Skin)', variant_group_key: 'apple' },
  { fdc_id: 171705, display_name: 'Avocado (Fresh)', variant_group_key: 'avocado' },
  { fdc_id: 169910, display_name: 'Mango (Fresh)', variant_group_key: 'mango' },
  { fdc_id: 175168, display_name: 'Atlantic Salmon (Cooked)', variant_group_key: 'salmon-cooked' },
  { fdc_id: 334194, display_name: 'Canned Tuna in Water', variant_group_key: 'tuna' },
  { fdc_id: 175180, display_name: 'Shrimp / Prawns (Cooked)', variant_group_key: 'shrimp-cooked' },
  { fdc_id: 171956, display_name: 'Atlantic Cod (Cooked)', variant_group_key: 'cod-cooked' },
  {
    fdc_id: 174032,
    display_name: 'Lean Ground Beef (Cooked)',
    variant_group_key: 'ground-beef-cooked',
  },
  {
    fdc_id: 169457,
    display_name: 'Top Sirloin Beef Steak (Cooked)',
    variant_group_key: 'beef-steak-cooked',
  },
  { fdc_id: 168234, display_name: 'Pork Loin (Lean, Raw)', variant_group_key: 'pork-loin' },
  {
    fdc_id: 171492,
    display_name: 'Turkey Breast (Roasted)',
    variant_group_key: 'turkey-breast-cooked',
  },
  { fdc_id: 168928, display_name: 'Pasta (Enriched, Cooked)', variant_group_key: 'pasta-cooked' },
  { fdc_id: 168917, display_name: 'Quinoa (Cooked)', variant_group_key: 'quinoa-cooked' },
  { fdc_id: 169700, display_name: 'Couscous (Cooked)', variant_group_key: 'couscous-cooked' },
  {
    fdc_id: 168914,
    display_name: 'Rice Noodles (Cooked)',
    variant_group_key: 'rice-noodles-cooked',
  },
  {
    fdc_id: 168907,
    display_name: 'Soba Buckwheat Noodles (Cooked)',
    variant_group_key: 'soba-cooked',
  },
  { fdc_id: 335240, display_name: 'Whole-Wheat Bread', variant_group_key: 'bread-whole-wheat' },
  { fdc_id: 325871, display_name: 'White Bread', variant_group_key: 'bread-white' },
  { fdc_id: 174915, display_name: 'White Pita Bread', variant_group_key: 'pita-bread' },
  {
    fdc_id: 329370,
    display_name: 'Mozzarella Cheese (Part-Skim)',
    variant_group_key: 'mozzarella',
  },
  { fdc_id: 325036, display_name: 'Parmesan Cheese (Grated)', variant_group_key: 'parmesan' },
  { fdc_id: 328637, display_name: 'Cheddar Cheese', variant_group_key: 'cheddar' },
  { fdc_id: 170567, display_name: 'Almonds (Whole)', variant_group_key: 'almonds' },
  { fdc_id: 172469, display_name: 'Peanut Butter (Smooth)', variant_group_key: 'peanut-butter' },
  { fdc_id: 171413, display_name: 'Olive Oil', variant_group_key: 'olive-oil' },
  { fdc_id: 172336, display_name: 'Canola / Vegetable Oil', variant_group_key: 'vegetable-oil' },
  { fdc_id: 171314, display_name: 'Ghee / Clarified Butter', variant_group_key: 'ghee' },
  { fdc_id: 173410, display_name: 'Salted Butter', variant_group_key: 'butter' },
  { fdc_id: 173167, display_name: 'Whey Protein Powder', variant_group_key: 'whey-protein' },
  { fdc_id: 170438, display_name: 'Boiled Potato', variant_group_key: 'potato-cooked' },
  { fdc_id: 168483, display_name: 'Baked Sweet Potato', variant_group_key: 'sweet-potato-cooked' },
  { fdc_id: 168463, display_name: 'Spinach (Cooked)', variant_group_key: 'spinach-cooked' },
  { fdc_id: 169967, display_name: 'Broccoli (Cooked)', variant_group_key: 'broccoli-cooked' },
  { fdc_id: 170000, display_name: 'Onions (Raw)', variant_group_key: 'onion' },
  { fdc_id: 170457, display_name: 'Tomatoes (Fresh)', variant_group_key: 'tomato' },
  { fdc_id: 168411, display_name: 'Edamame (Prepared)', variant_group_key: 'edamame' },
  { fdc_id: 172442, display_name: 'Miso Paste', variant_group_key: 'miso' },
  { fdc_id: 170189, display_name: 'Tahini (Sesame Paste)', variant_group_key: 'tahini' },
];

const BOILERPLATE_PATTERNS: RegExp[] = [
  /\s*\([^)]*food distribution[^)]*\)/gi,
  /\s*\(\s*0% moisture\s*\)/gi,
  /\s*\(\s*includes gluten\s*\)/gi,
  /\s*\(\s*most common type\s*\)/gi,
  /\s*\(\s*average\s*\)/gi,
  /,?\s*0% moisture/gi,
  /,?\s*broilers or fryers/gi,
  /,?\s*broiler/gi,
  /,?\s*all commercial varieties/gi,
  /,?\s*all classes/gi,
  /,?\s*all types/gi,
  /,?\s*all grades/gi,
  /,?\s*commercially prepared/gi,
  /,?\s*retail cuts/gi,
  /,?\s*mature seeds/gi,
  /,?\s*year round average/gi,
  /,?\s*most common type/gi,
  /,?\s*meat only/gi,
  /,?\s*separable lean and fat/gi,
  /,?\s*separable lean only/gi,
  /,?\s*trimmed to \d+\/?"?\s*fat/gi,
  /,?\s*with added vitamin [ad](?: and vitamin [ad])?/gi,
  /,?\s*vitamin [ad] fortified/gi,
  /,?\s*without added salt/gi,
  /,?\s*without salt added/gi,
  /,?\s*with salt added/gi,
  /,?\s*with added salt/gi,
  /,?\s*with salt/gi,
  /,?\s*without salt/gi,
  /,?\s*sodium added/gi,
  /,?\s*drained and rinsed/gi,
  /,?\s*drained solids/gi,
  /,?\s*solids and liquids/gi,
  /,?\s*total can contents/gi,
  /,?\s*drained/gi,
  /,?\s*unenriched/gi,
  /,?\s*enriched/gi,
  /,?\s*unprepared/gi,
  /,?\s*regular/gi,
  /,?\s*from concentrate/gi,
  /,?\s*stabilized/gi,
  /,?\s*glucose reduced/gi,
  /,?\s*partially defatted/gi,
  /,?\s*moisture enhanced/gi,
  /,?\s*soluble/gi,
  /,?\s*precipitated/gi,
];

function stripNestedParens(text: string): string {
  // Replace inline parentheticals with comma-separated clean prose so "(x (y))" never occurs
  return text
    .replace(/\(\s*([^()]+?)\s*\)/g, ', $1')
    .replace(/[()]/g, '')
    .replace(/\s*,\s*,+/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeNaturalFoodOrdering(parts: string[]): { head: string; restParts: string[] } {
  if (parts.length === 0) return { head: 'Food', restParts: [] };
  const p0 = parts[0]!;
  const p1 = parts[1];
  const restAfter1 = parts.slice(2);

  // "Melons, honeydew, raw" -> "Honeydew melon", ["raw"]
  if (/^melons$/i.test(p0) && p1) {
    return {
      head: `${p1.charAt(0).toUpperCase()}${p1.slice(1)} melon`,
      restParts: restAfter1,
    };
  }
  // "Nuts, cashew nuts, raw" / "Nuts, almonds" -> "Cashew nuts" / "Almonds"
  if (/^nuts$/i.test(p0) && p1) {
    return {
      head: `${p1.charAt(0).toUpperCase()}${p1.slice(1)}`,
      restParts: restAfter1,
    };
  }
  // "Fish, haddock, raw" / "Crustaceans, shrimp, cooked" -> "Haddock" / "Shrimp"
  if (/^(fish|crustaceans|molluscs|spices)$/i.test(p0) && p1) {
    return {
      head: `${p1.charAt(0).toUpperCase()}${p1.slice(1)}`,
      restParts: restAfter1,
    };
  }
  // "Cheese, swiss" / "Cheese, cheddar" -> "Swiss cheese"
  if (/^cheese$/i.test(p0) && p1 && p1.split(/\s+/).length <= 2) {
    return {
      head: `${p1.charAt(0).toUpperCase()}${p1.slice(1)} cheese`,
      restParts: restAfter1,
    };
  }
  // "Oil, olive" -> "Olive oil"
  if (/^oil$/i.test(p0) && p1 && p1.split(/\s+/).length <= 2) {
    return {
      head: `${p1.charAt(0).toUpperCase()}${p1.slice(1)} oil`,
      restParts: restAfter1,
    };
  }
  // "Lettuce, iceberg, raw" -> "Iceberg lettuce"
  if (/^(lettuce|squash)$/i.test(p0) && p1 && p1.split(/\s+/).length <= 2) {
    return {
      head: `${p1.charAt(0).toUpperCase()}${p1.slice(1)} ${p0.toLowerCase()}`,
      restParts: restAfter1,
    };
  }
  // Friendly singulars for common USDA plurals
  const headSingular = p0
    .replace(/^Bananas$/i, 'Banana')
    .replace(/^Apples$/i, 'Apple')
    .replace(/^Carrots$/i, 'Carrot')
    .replace(/^Tomatoes$/i, 'Tomato')
    .replace(/^Onions$/i, 'Onion')
    .replace(/^Potatoes$/i, 'Potato')
    .replace(/^Plantains$/i, 'Plantain');
  return { head: headSingular, restParts: parts.slice(1) };
}

/**
 * Rule-based friendly display-name generator for USDA SR Legacy + Foundation entries.
 * Produces natural human phrasing with zero double parentheses, duplicated state words, or USDA jargon.
 */
export function cleanUsdaDisplayName(rawName: string, cookingState?: string): string {
  let cleaned = rawName.trim();
  for (const pat of BOILERPLATE_PATTERNS) {
    cleaned = cleaned.replace(pat, '');
  }
  cleaned = stripNestedParens(cleaned).replace(/,\s*$/, '').trim();

  const rawParts = cleaned
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  const { head, restParts } = normalizeNaturalFoodOrdering(rawParts);

  const STATE_TOKEN_RE =
    /^(raw|fresh|dry|cooked|boiled|baked|roasted|grilled|steamed|fried|broiled|toasted)$/i;
  let seenState: string | null = null;
  const dedupedRest: string[] = [];
  for (const part of restParts) {
    if (cookingState === 'cooked' && /^raw$/i.test(part)) continue;
    if (cookingState === 'raw' && /^(cooked|boiled|baked|roasted)$/i.test(part)) continue;
    const lc = part.toLowerCase();
    if (STATE_TOKEN_RE.test(lc)) {
      if (seenState === lc) continue;
      seenState = lc;
    }
    if (!dedupedRest.some((existing) => existing.toLowerCase() === lc)) {
      dedupedRest.push(part);
    }
    if (dedupedRest.length >= 2) break;
  }

  if (
    cookingState === 'raw' &&
    !/\b(raw|fresh|dry|uncooked)\b/i.test(head) &&
    !dedupedRest.some((p) => /\b(raw|fresh|dry|uncooked)\b/i.test(p))
  ) {
    dedupedRest.push('raw');
  }

  const combined = dedupedRest.length > 0 ? `${head} (${dedupedRest.join(', ')})` : head;

  if (
    cookingState === 'cooked' &&
    !/\b(cooked|boiled|baked|roasted|grilled|steamed|fried|braised|broiled|toasted|canned|prepared)\b/i.test(
      combined,
    )
  ) {
    return `${combined} • Cooked`;
  }
  return combined;
}

/**
 * Generates a canonical grouping key so near-identical USDA cuts/brands collapse neatly in Search.
 */
export function buildVariantGroupKey(displayName: string, cookingState: string): string {
  const tokens = displayName
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(
      (t) => t.length >= 2 && !['with', 'and', 'all', 'the', 'for', 'from', 'style'].includes(t),
    )
    .slice(0, 3);
  return `${tokens.join('-') || 'food'}-${cookingState}`;
}

const COMMON_PRIORITY_RE =
  /^(chicken|egg|rice|oats|milk|yogurt|cheese|lentil|beans|chickpea|pigeon|tofu|salmon|tuna|cod|shrimp|beef|pork|turkey|lamb|bread|pasta|noodle|quinoa|couscous|bulgur|potato|sweet potato|spinach|broccoli|carrot|tomato|onion|cucumber|avocado|banana|apple|mango|orange|berry|berries|almond|walnut|peanut|butter|oil|ghee|honey|sugar|flour|semolina|whey|soy|edamame|miso|tahini)/i;

const EXCLUDE_COMMON_RE = /babyfood|infant formula|fast foods|restaurant|medical food|military/i;

/**
 * Builds the curated Top 500 friendly display-name overrides map and writes data/food-display-names.overrides.json.
 */
export function runBuildTop500Overrides(
  foodsPath: string = path.resolve('data/foods.usda.json'),
  outPath: string = path.resolve('data/food-display-names.overrides.json'),
): DisplayNameOverrideEntry[] {
  const foods = JSON.parse(fs.readFileSync(foodsPath, 'utf8')) as ImportedUsdaFood[];
  const byFdc = new Map<number, ImportedUsdaFood>(foods.map((f) => [f.fdc_id, f]));
  const resultMap = new Map<number, DisplayNameOverrideEntry>();

  for (const pin of PINNED_TOP_OVERRIDES) {
    if (!byFdc.has(pin.fdc_id)) continue;
    resultMap.set(pin.fdc_id, {
      fdc_id: pin.fdc_id,
      display_name: pin.display_name,
      variant_group_key: pin.variant_group_key,
      common_tier: true,
    });
  }

  // Score remaining generic USDA items to promote everyday whole foods & core staples up to 500 overrides
  const scoredCandidates = foods
    .filter(
      (f) =>
        !resultMap.has(f.fdc_id) &&
        !EXCLUDE_COMMON_RE.test(f.name) &&
        !isUsdaRestaurantOrBrandName(f.name),
    )
    .map((f) => {
      let score = 0;
      if (f.brand === 'USDA Foundation') score += 300;
      if (COMMON_PRIORITY_RE.test(f.name)) score += 220;
      if (f.servings.length > 0) score += 60;
      if (f.cooking_state === 'cooked') score += 40;
      score += Math.max(0, 70 - f.name.length);
      return { food: f, score };
    })
    .sort((a, b) => b.score - a.score || a.food.fdc_id - b.food.fdc_id);

  // Preserve priority order for top-200 CSV review export (pinned first, then highest scored common foods)
  const orderedOverrides: DisplayNameOverrideEntry[] = [...resultMap.values()];
  for (const { food } of scoredCandidates) {
    if (resultMap.size >= 500) break;
    const displayName = cleanUsdaDisplayName(food.name, food.cooking_state);
    const entry: DisplayNameOverrideEntry = {
      fdc_id: food.fdc_id,
      display_name: displayName,
      variant_group_key: buildVariantGroupKey(displayName, food.cooking_state),
      common_tier: true,
    };
    resultMap.set(food.fdc_id, entry);
    orderedOverrides.push(entry);
  }

  const overrides = Array.from(resultMap.values()).sort((a, b) => a.fdc_id - b.fdc_id);
  fs.writeFileSync(outPath, JSON.stringify(overrides, null, 2), 'utf8');
  console.log(`✅ Built ${overrides.length} manual display-name overrides -> ${outPath}`);

  // Export Top 200 most common display names for human review
  const csvPath = path.resolve('docs/NAMES_REVIEW.csv');
  const csvEscape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csvLines = [
    'rank,fdc_id,cooking_state,display_name,usda_name',
    ...orderedOverrides.slice(0, 200).map((ov, i) => {
      const f = byFdc.get(ov.fdc_id);
      return [
        i + 1,
        ov.fdc_id,
        f?.cooking_state ?? 'as_is',
        csvEscape(ov.display_name),
        csvEscape(f?.name ?? ''),
      ].join(',');
    }),
  ];
  fs.writeFileSync(csvPath, csvLines.join('\n') + '\n', 'utf8');
  console.log(`✅ Exported Top 200 display names for review -> ${csvPath}`);
  return overrides;
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('food-naming.ts')
) {
  runBuildTop500Overrides();
}
