/**
 * Idempotent, deduplicated importer for USDA FoodData Central
 * SR Legacy + Foundation Foods (Public Domain, CC0 1.0 / U.S. Government Work).
 *
 * Usage: pnpm exec tsx scripts/import/import-foods-usda.ts
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

export type CookingState = 'cooked' | 'raw' | 'as_is';

export interface UsdaServingOption {
  name: string;
  grams: number;
}

export interface ImportedUsdaFood {
  id: string;
  fdc_id: number;
  name: string;
  brand: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  serving_size: number;
  serving_unit: string;
  servings: UsdaServingOption[];
  cooking_state: CookingState;
  is_verified: boolean;
  source: 'usda';
  barcode: string | null;
}

interface RawNutrientEntry {
  amount?: number;
  nutrient?: {
    id?: number;
    number?: string;
    name?: string;
    unitName?: string;
  };
}

interface RawPortionEntry {
  amount?: number;
  value?: number;
  modifier?: string;
  gramWeight?: number;
  measureUnit?: {
    name?: string;
    abbreviation?: string;
  };
}

interface RawFdcFood {
  fdcId: number;
  description: string;
  ndbNumber?: number;
  foodCategory?: { description?: string } | string;
  foodNutrients?: RawNutrientEntry[];
  foodPortions?: RawPortionEntry[];
}

function deterministicUsdaUuid(fdcId: number): string {
  const tail = String(fdcId).replace(/\D/g, '').padStart(12, '0').slice(-12);
  return `11000000-0000-4000-8000-${tail}`;
}

function normalizeDescriptionKey(desc: string): string {
  return desc
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function getNutrientAmount(
  nutrients: RawNutrientEntry[] | undefined,
  numbers: string[],
  unitFilter?: string,
): number | null {
  if (!nutrients) return null;
  for (const targetNum of numbers) {
    for (const entry of nutrients) {
      const num = entry.nutrient?.number ? String(entry.nutrient.number) : '';
      const unit = (entry.nutrient?.unitName ?? '').toLowerCase();
      if (num === targetNum && typeof entry.amount === 'number' && Number.isFinite(entry.amount)) {
        if (unitFilter && unit && unit !== unitFilter.toLowerCase()) continue;
        return Math.round(entry.amount * 100) / 100;
      }
    }
  }
  return null;
}

const COOKED_RE =
  /\b(cooked|boiled|steamed|baked|roasted|grilled|fried|braised|simmered|stewed|poached|scrambled|sauteed|microwaved|prepared|broiled|toasted|pan-browned|dry heat|moist heat|rotisserie)\b/i;
const RAW_RE = /\b(raw|uncooked|dry)\b/i;
const GRAIN_PASTA_LEGUME_MEAT_VEG_RE =
  /\b(rice|oat|quinoa|pasta|spaghetti|macaroni|noodle|lentil|bean|chickpea|pea|chicken|turkey|beef|pork|lamb|salmon|tuna|fish|shrimp|broccoli|spinach|carrot|potato|onion|tomato|cauliflower|eggplant|okra)\b/i;

export function classifyCookingState(description: string, category: string): CookingState {
  if (COOKED_RE.test(description)) return 'cooked';
  if (RAW_RE.test(description)) return 'raw';

  const combined = `${description} ${category}`.toLowerCase();
  if (
    /\b(soup|stew|chili|casserole|bread|roll|bun|tortilla|pancake|waffle|muffin|cake|cookie|yogurt|curd|milk|cheese|oil|butter|ghee|honey|sugar|syrup|nut|almond|walnut|cashew|peanut|juice|tea|coffee|whey|protein powder)\b/.test(
      combined,
    )
  ) {
    return 'as_is';
  }
  if (GRAIN_PASTA_LEGUME_MEAT_VEG_RE.test(description)) {
    return /\b(flour|flake|dry)\b/i.test(description) ? 'raw' : 'cooked';
  }
  return 'as_is';
}

function extractServings(portions: RawPortionEntry[] | undefined): UsdaServingOption[] {
  if (!portions || portions.length === 0) return [];
  const seen = new Set<string>();
  const out: UsdaServingOption[] = [];

  for (const p of portions) {
    if (typeof p.gramWeight !== 'number' || !Number.isFinite(p.gramWeight) || p.gramWeight <= 0) {
      continue;
    }
    const qty = typeof p.amount === 'number' && p.amount > 0 ? p.amount : 1;
    const measureName = p.measureUnit?.name ?? '';
    const mod = (p.modifier ?? '').trim();
    let label = '';
    if (measureName && measureName.toLowerCase() !== 'undetermined') {
      label = `${qty} ${measureName}${mod ? ` (${mod})` : ''}`;
    } else if (mod) {
      label = `${qty} ${mod}`;
    } else {
      label = '1 serving';
    }
    label = label.replace(/\s+/g, ' ').trim();
    const key = `${label.toLowerCase()}:${Math.round(p.gramWeight * 10)}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ name: label, grams: Math.round(p.gramWeight * 10) / 10 });
    }
    if (out.length >= 4) break;
  }
  return out;
}

function convertFdcFood(
  raw: RawFdcFood,
  datasetLabel: 'USDA Foundation' | 'USDA SR Legacy',
): ImportedUsdaFood | null {
  if (!raw.fdcId || !raw.description) return null;
  const calories = getNutrientAmount(
    raw.foodNutrients,
    ['208', '957', '2047', '958', '2048'],
    'kcal',
  );
  const protein = getNutrientAmount(raw.foodNutrients, ['203']) ?? 0;
  const carbs = getNutrientAmount(raw.foodNutrients, ['205']) ?? 0;
  const fat = getNutrientAmount(raw.foodNutrients, ['204']) ?? 0;
  const fiber = getNutrientAmount(raw.foodNutrients, ['291']) ?? 0;

  if (calories === null && protein === 0 && carbs === 0 && fat === 0) {
    return null;
  }

  const categoryStr =
    typeof raw.foodCategory === 'string' ? raw.foodCategory : (raw.foodCategory?.description ?? '');

  return {
    id: deterministicUsdaUuid(raw.fdcId),
    fdc_id: raw.fdcId,
    name: raw.description.trim(),
    brand: datasetLabel,
    calories: calories ?? Math.round((protein * 4 + carbs * 4 + fat * 9) * 10) / 10,
    protein_g: protein,
    carbs_g: carbs,
    fat_g: fat,
    fiber_g: fiber,
    serving_size: 100,
    serving_unit: 'g',
    servings: extractServings(raw.foodPortions),
    cooking_state: classifyCookingState(raw.description, categoryStr),
    is_verified: true,
    source: 'usda',
    barcode: null,
  };
}

function findRawJsonFiles(): { foundationPath: string; srLegacyPath: string } {
  const baseTmp = path.join(os.tmpdir(), 'calopace-import');
  const findFirstJson = (dir: string): string => {
    if (!fs.existsSync(dir)) {
      throw new Error(`Missing directory: ${dir}`);
    }
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
    if (!files[0]) throw new Error(`No JSON file found inside ${dir}`);
    return path.join(dir, files[0]);
  };
  return {
    foundationPath: findFirstJson(path.join(baseTmp, 'foundation')),
    srLegacyPath: findFirstJson(path.join(baseTmp, 'sr_legacy')),
  };
}

export function runUsdaImport(
  foundationPath?: string,
  srLegacyPath?: string,
  outPath: string = path.resolve('data/foods.usda.json'),
) {
  const resolved =
    foundationPath && srLegacyPath ? { foundationPath, srLegacyPath } : findRawJsonFiles();

  const foundJson = JSON.parse(fs.readFileSync(resolved.foundationPath, 'utf8')) as Record<
    string,
    RawFdcFood[]
  >;
  const srJson = JSON.parse(fs.readFileSync(resolved.srLegacyPath, 'utf8')) as Record<
    string,
    RawFdcFood[]
  >;

  const foundArr = foundJson.FoundationFoods ?? Object.values(foundJson)[0] ?? [];
  const srArr = srJson.SRLegacyFoods ?? Object.values(srJson)[0] ?? [];

  const seenFdcIds = new Set<number>();
  const seenDescKeys = new Set<string>();
  const imported: ImportedUsdaFood[] = [];
  let duplicatesSkipped = 0;

  // Foundation Foods take priority over exact duplicate SR Legacy names
  for (const raw of foundArr) {
    const converted = convertFdcFood(raw, 'USDA Foundation');
    if (!converted) continue;
    const descKey = normalizeDescriptionKey(converted.name);
    if (seenFdcIds.has(converted.fdc_id) || seenDescKeys.has(descKey)) {
      duplicatesSkipped += 1;
      continue;
    }
    seenFdcIds.add(converted.fdc_id);
    seenDescKeys.add(descKey);
    imported.push(converted);
  }

  for (const raw of srArr) {
    const converted = convertFdcFood(raw, 'USDA SR Legacy');
    if (!converted) continue;
    const descKey = normalizeDescriptionKey(converted.name);
    if (seenFdcIds.has(converted.fdc_id) || seenDescKeys.has(descKey)) {
      duplicatesSkipped += 1;
      continue;
    }
    seenFdcIds.add(converted.fdc_id);
    seenDescKeys.add(descKey);
    imported.push(converted);
  }

  imported.sort((a, b) => a.name.localeCompare(b.name));
  fs.writeFileSync(outPath, JSON.stringify(imported), 'utf8');

  const cookedCount = imported.filter((f) => f.cooking_state === 'cooked').length;
  const rawCount = imported.filter((f) => f.cooking_state === 'raw').length;
  const asIsCount = imported.filter((f) => f.cooking_state === 'as_is').length;
  const stats = {
    foundationRaw: foundArr.length,
    srLegacyRaw: srArr.length,
    duplicatesSkipped,
    totalImported: imported.length,
    cookedCount,
    rawCount,
    asIsCount,
    fileBytes: fs.statSync(outPath).size,
  };
  console.log('✅ Imported USDA foods cleanly:', stats);
  return stats;
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('import-foods-usda.ts')
) {
  runUsdaImport();
}
