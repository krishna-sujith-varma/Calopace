import {
  computeDishTemplateNutrition,
  formatFoodTrustLabel,
  scaleNutrition,
  type Exercise,
  type ExerciseLevel,
  type ExerciseMechanic,
  type FoodTrustLevel,
  type NutritionPer100g,
} from '@calopace/engine';
import type { AllergenType, CookingState } from '@calopace/shared';
import usdaFoodsRaw from '../../../../data/foods.usda.json';
import dishTemplatesRaw from '../../../../data/dishes.templates.json';
import exercisesData from '../../../../data/exercises.json';
import {
  ensurePrebuiltIndexLoaded,
  getPrebuiltIndexEntry,
  searchIndexedCatalog,
  type IndexedSearchResult,
  type SearchEngineOptions,
} from './searchIndex';

export interface FoodServingOption {
  name: string;
  grams: number;
}

export interface DishTemplateIngredientRef {
  foodId: string;
  fdcId: number;
  name: string;
  grams: number;
  isOil?: boolean;
}

export interface DishTemplateMeta {
  id: string;
  name: string;
  category: string;
  cuisines?: string[];
  diet_type?: 'vegan' | 'veg' | 'eggetarian' | 'non_veg';
  halal_ok?: boolean;
  kosher_ok?: boolean;
  allergens?: string[];
  meal_slots?: string[];
  aliases: string[];
  cooking_state: CookingState;
  default_portion_grams: number;
  default_unit: string;
  servings: FoodServingOption[];
  assumed_oil_grams: number;
  yield_factor?: number;
  oil_food_id: string | null;
  oil_name: string | null;
  ingredients: DishTemplateIngredientRef[];
  trust_level?: 'recipe';
  needs_dietitian_review: boolean;
  source: 'dish_template';
}

export interface FoodCatalogItem {
  id: string;
  fdc_id?: number;
  name: string;
  displayName?: string;
  variantGroupKey?: string;
  commonTier?: boolean;
  isRestaurantBrand?: boolean;
  trust_level?: FoodTrustLevel;
  trustLabel?: string;
  diet_type?: 'vegan' | 'veg' | 'eggetarian' | 'non_veg';
  halal_ok?: boolean;
  kosher_ok?: boolean;
  allergens?: AllergenType[];
  cuisines?: string[];
  meal_slots?: string[];
  brand: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  serving_size: number;
  serving_unit: string;
  servings: FoodServingOption[];
  cooking_state?: CookingState;
  is_verified: boolean;
  source: 'usda' | 'dish_template' | 'custom' | string;
  barcode: string | null;
  aliases?: string[];
  dishTemplate?: DishTemplateMeta;
  /** Pre-normalized search string for fast 8k+ item filtering. */
  _searchBlob?: string;
  /** Pre-split words (>= 3 chars) for fast O(1)-alloc typo fallback. */
  _words?: string[];
}

export interface ExerciseCatalogItem {
  id: string;
  external_id?: string;
  name: string;
  category: string;
  primary_muscle: string;
  secondary_muscles: string[];
  equipment: string;
  level?: string;
  mechanic?: string;
  force?: string;
  instructions: string[];
  images?: string[];
}

function buildSearchFields(rawText: string): { blob: string; words: string[] } {
  const blob = rawText.toLowerCase().replace(/-/g, ' ');
  const words = Array.from(new Set(blob.split(/[^a-z0-9]+/).filter((w) => w.length >= 3)));
  return { blob, words };
}

const USDA_FOODS: FoodCatalogItem[] = (usdaFoodsRaw as FoodCatalogItem[])
  .filter((item) => Boolean(getPrebuiltIndexEntry(item.id)))
  .map((item) => {
    const idxMeta = getPrebuiltIndexEntry(item.id)!;
    const aliases =
      item.fdc_id === 2346396
        ? ['oats', 'rolled oats', ...(item.aliases ?? [])]
        : item.fdc_id === 173944
          ? ['banana', 'bananas', ...(item.aliases ?? [])]
          : item.aliases;
    const search = buildSearchFields(
      `${idxMeta.d} ${item.name} ${item.brand} ${(aliases ?? []).join(' ')} ${item.cooking_state ?? 'as_is'}`,
    );
    return {
      ...item,
      displayName: idxMeta.d,
      variantGroupKey: idxMeta.vg,
      commonTier: idxMeta.ct === 1,
      isRestaurantBrand: idxMeta.rb === 1,
      trust_level: 'verified',
      trustLabel: formatFoodTrustLabel('verified', { isRestaurantBrand: idxMeta.rb === 1 }),
      diet_type: idxMeta.dt,
      halal_ok: (idxMeta.hk & 1) !== 0,
      kosher_ok: (idxMeta.hk & 2) !== 0,
      allergens: idxMeta.al,
      cuisines: idxMeta.cu,
      meal_slots: idxMeta.ml,
      aliases,
      _searchBlob: search.blob,
      _words: search.words,
    };
  });

const USDA_BY_ID = new Map<string, FoodCatalogItem>(
  (usdaFoodsRaw as FoodCatalogItem[]).map((f) => [f.id, f]),
);

export function toEngineFoodPer100g(food: FoodCatalogItem): NutritionPer100g {
  const base = food.serving_size > 0 ? food.serving_size : 100;
  const factor = 100 / base;
  return {
    calories: food.calories * factor,
    protein_g: food.protein_g * factor,
    carbs_g: food.carbs_g * factor,
    fat_g: food.fat_g * factor,
    fiber_g: (food.fiber_g ?? 0) * factor,
  };
}

/**
 * Computes exact nutrition for a dish template with editable oil/ghee grams and portion grams
 * using strictly @calopace/engine computeDishTemplateNutrition.
 */
export function computeDishNutritionWithCustomOil(
  dishItem: FoodCatalogItem,
  options?: {
    overrideOilGrams?: number;
    overrideIngredients?: Record<string, number>;
    targetPortionGrams?: number;
  },
) {
  if (!dishItem.dishTemplate) {
    const grams = options?.targetPortionGrams ?? (dishItem.servings[0]?.grams || 100);
    const total = scaleNutrition(toEngineFoodPer100g(dishItem), grams);
    return {
      total,
      per100g: toEngineFoodPer100g(dishItem),
      totalGrams: grams,
      oilGrams: 0,
      breakdown: [{ name: dishItem.name, grams, isOil: false, nutrition: total }],
    };
  }

  const ingInputs = dishItem.dishTemplate.ingredients.map((ing) => {
    const baseFood = USDA_BY_ID.get(ing.foodId);
    const per100 = baseFood
      ? toEngineFoodPer100g(baseFood)
      : { calories: 120, protein_g: 5, carbs_g: 15, fat_g: 4, fiber_g: 1 };
    return {
      name: ing.name,
      food: per100,
      grams: ing.grams,
      isOil: ing.isOil,
    };
  });

  return computeDishTemplateNutrition(ingInputs, {
    ...options,
    yieldFactor: dishItem.dishTemplate.yield_factor,
  });
}

export const DISH_TEMPLATES_CATALOG: DishTemplateMeta[] = dishTemplatesRaw as DishTemplateMeta[];

export const DISH_FOOD_CATALOG: FoodCatalogItem[] = DISH_TEMPLATES_CATALOG.filter((tpl) =>
  Boolean(getPrebuiltIndexEntry(tpl.id)),
).map((tpl) => {
  const idxMeta = getPrebuiltIndexEntry(tpl.id)!;
  const ingInputs = tpl.ingredients.map((ing) => {
    const baseFood = USDA_BY_ID.get(ing.foodId);
    const per100 = baseFood
      ? toEngineFoodPer100g(baseFood)
      : { calories: 120, protein_g: 5, carbs_g: 15, fat_g: 4, fiber_g: 1 };
    return { name: ing.name, food: per100, grams: ing.grams, isOil: ing.isOil };
  });
  const computed = computeDishTemplateNutrition(ingInputs, {
    targetPortionGrams: tpl.default_portion_grams,
    yieldFactor: tpl.yield_factor,
  });
  const aliases =
    tpl.id === 'two-egg-omelette' || tpl.name.startsWith('2-Egg Omelette')
      ? ['2 egg omelette', ...tpl.aliases]
      : tpl.aliases;
  const search = buildSearchFields(
    `${tpl.name} ${aliases.join(' ')} ${(tpl.cuisines ?? []).join(' ')} cooked`,
  );
  return {
    id: tpl.id,
    name: tpl.name,
    displayName: tpl.name,
    variantGroupKey: idxMeta.vg,
    commonTier: true,
    trust_level: 'recipe',
    trustLabel: formatFoodTrustLabel('recipe'),
    diet_type: idxMeta.dt,
    halal_ok: (idxMeta.hk & 1) !== 0,
    kosher_ok: (idxMeta.hk & 2) !== 0,
    allergens: idxMeta.al,
    cuisines: idxMeta.cu,
    meal_slots: idxMeta.ml,
    brand: `${formatFoodTrustLabel('recipe')} • Needs Dietitian Review`,
    calories: computed.per100g.calories,
    protein_g: computed.per100g.protein_g,
    carbs_g: computed.per100g.carbs_g,
    fat_g: computed.per100g.fat_g,
    fiber_g: computed.per100g.fiber_g ?? 0,
    serving_size: 100,
    serving_unit: 'g',
    servings: tpl.servings,
    cooking_state: 'cooked',
    is_verified: true,
    source: 'dish_template',
    barcode: null,
    aliases,
    dishTemplate: tpl,
    _searchBlob: search.blob,
    _words: search.words,
  };
});

/** Combined quality-gated verified catalog (USDA SR Legacy + Foundation + Global/Regional Recipes, Zero INDB/CoFID/NCCDB). */
export const LOCAL_FOOD_CATALOG: FoodCatalogItem[] = [...DISH_FOOD_CATALOG, ...USDA_FOODS];
export const LOCAL_FOOD_BY_ID = new Map<string, FoodCatalogItem>(
  LOCAL_FOOD_CATALOG.map((f) => [f.id, f]),
);
ensurePrebuiltIndexLoaded();

export const LOCAL_EXERCISE_CATALOG: ExerciseCatalogItem[] = exercisesData as ExerciseCatalogItem[];

const ISOLATION_NAME_RE =
  /curl|raise|extension|pushdown|fly|crunch|plank|calf|face pull|shrug|kickback/i;

export function inferExerciseMechanic(
  item: Pick<ExerciseCatalogItem, 'name' | 'mechanic'>,
): ExerciseMechanic {
  if (item.mechanic === 'compound' || item.mechanic === 'isolation') {
    return item.mechanic;
  }
  return ISOLATION_NAME_RE.test(item.name) ? 'isolation' : 'compound';
}

function normalizeEngineLevel(raw?: string): ExerciseLevel {
  if (raw === 'intermediate' || raw === 'expert') return raw;
  return 'beginner';
}

export const ENGINE_EXERCISE_LIBRARY: Exercise[] = LOCAL_EXERCISE_CATALOG.map((item) => ({
  id: item.id,
  name: item.name,
  level: normalizeEngineLevel(item.level),
  equipment: item.equipment || 'body only',
  primaryMuscles: [item.primary_muscle],
  secondaryMuscles: item.secondary_muscles ?? [],
  mechanic: inferExerciseMechanic(item),
  category: item.category || 'strength',
}));

/**
 * Synonym & Latin-transliteration map (Hindi + Telugu + English culinary terms + common plurals).
 * Expands a single query token to equivalent food terms for zero-dead-end search.
 */
const QUERY_SYNONYM_GROUPS: Record<string, string[]> = {
  roti: ['roti', 'phulka', 'wheat', 'chapati'],
  rotis: ['roti', 'phulka', 'wheat', 'chapati'],
  chapati: ['roti', 'phulka', 'chapati'],
  chapatis: ['roti', 'phulka', 'chapati'],
  chappathi: ['roti', 'phulka', 'chapati'],
  phulka: ['roti', 'phulka'],
  phulkas: ['roti', 'phulka'],
  pulka: ['roti', 'phulka'],
  curd: ['curd', 'yogurt', 'dahi', 'perugu'],
  dahi: ['curd', 'yogurt', 'dahi', 'perugu'],
  perugu: ['curd', 'yogurt', 'perugu'],
  thayir: ['curd', 'yogurt'],
  yogurt: ['yogurt', 'curd', 'dahi'],
  yoghurt: ['yogurt', 'curd', 'dahi'],
  dal: ['dal', 'lentil', 'pigeon', 'pappu', 'tadka'],
  daal: ['dal', 'lentil', 'pigeon', 'pappu'],
  pappu: ['pappu', 'dal', 'lentil', 'toor'],
  lentil: ['lentil', 'dal', 'pappu'],
  lentils: ['lentils', 'dal', 'pappu'],
  toor: ['toor', 'pigeon peas', 'dal'],
  kandipappu: ['toor', 'pappu', 'pigeon'],
  moong: ['moong', 'mung', 'pesarapappu'],
  mung: ['mung', 'moong'],
  pesarapappu: ['moong', 'mung', 'pesarattu'],
  pesalu: ['moong', 'mung'],
  urad: ['urad', 'mungo', 'idli', 'dosa'],
  minapa: ['urad', 'mungo', 'dosa'],
  chana: ['chana', 'chickpeas'],
  senagalu: ['chana', 'chickpeas'],
  rajma: ['rajma', 'kidney'],
  rice: ['rice', 'annam', 'chawal', 'biryani'],
  chawal: ['rice', 'white rice'],
  annam: ['rice', 'annam', 'curd rice'],
  bhat: ['rice', 'cooked rice'],
  chicken: ['chicken', 'murgh', 'kodi'],
  chiken: ['chicken'],
  murgh: ['chicken'],
  kodi: ['chicken', 'kodi'],
  egg: ['egg', 'anda', 'guddu', 'omelette'],
  eggs: ['egg', 'omelette'],
  anda: ['egg', 'omelette', 'bhurji'],
  guddu: ['egg', 'guddu'],
  kodiguddu: ['egg', 'omelette'],
  omelette: ['omelette', 'omelet', 'egg'],
  omelet: ['omelette', 'omelet', 'egg'],
  omlete: ['omelette', 'egg'],
  milk: ['milk', 'doodh', 'paalu'],
  doodh: ['milk', 'doodh'],
  paalu: ['milk', 'paalu'],
  paneer: ['paneer', 'queso fresco', 'cottage'],
  panner: ['paneer', 'queso fresco'],
  aloo: ['aloo', 'potato', 'potatoes'],
  alu: ['aloo', 'potato'],
  bangaladumpa: ['potato', 'aloo'],
  potato: ['potato', 'potatoes', 'aloo'],
  potatoes: ['potatoes', 'potato'],
  bhindi: ['bhindi', 'okra'],
  bendakaya: ['bhindi', 'okra', 'bendakaya'],
  okra: ['okra', 'bhindi'],
  baingan: ['eggplant', 'baingan', 'vankaya'],
  vankaya: ['eggplant', 'vankaya', 'brinjal'],
  eggplant: ['eggplant', 'baingan', 'vankaya'],
  palak: ['palak', 'spinach'],
  palakura: ['spinach', 'palak', 'palakura'],
  spinach: ['spinach', 'palak'],
  gobi: ['gobi', 'cauliflower'],
  matar: ['peas', 'matar'],
  peas: ['peas', 'matar'],
  pyaz: ['onions', 'onion'],
  ulli: ['onions', 'onion'],
  ullipaya: ['onions', 'onion'],
  tamatar: ['tomatoes', 'tomato'],
  poha: ['poha', 'atukulu', 'flattened'],
  atukulu: ['poha', 'atukulu'],
  idli: ['idli'],
  idlis: ['idli'],
  idly: ['idli'],
  dosa: ['dosa', 'minapattu'],
  dosas: ['dosa'],
  dosai: ['dosa'],
  minapattu: ['dosa', 'minapattu'],
  majjiga: ['buttermilk', 'chaas', 'majjiga'],
  chaas: ['chaas', 'majjiga', 'buttermilk'],
  ghee: ['ghee', 'clarified butter', 'neyyi'],
  neyyi: ['ghee', 'neyyi', 'clarified'],
  butter: ['butter', 'venna'],
  venna: ['butter'],
  kela: ['bananas', 'banana'],
  banana: ['banana', 'bananas'],
  bananas: ['banana', 'bananas'],
  seb: ['apples', 'apple'],
  apple: ['apple', 'apples'],
  apples: ['apple', 'apples'],
  aam: ['mangos', 'mango'],
  gajar: ['carrots', 'carrot'],
  kheera: ['cucumber', 'kheera'],
  dosakaya: ['cucumber'],
  besan: ['besan', 'chickpea flour'],
  senagapindi: ['besan', 'chickpea flour'],
  suji: ['semolina', 'upma', 'rava'],
  rava: ['semolina', 'rava', 'upma'],
  oats: ['oats', 'oatmeal'],
  oatmeal: ['oats', 'oatmeal'],
  almonds: ['almonds', 'badam'],
  badam: ['almonds', 'badam'],
  fish: ['fish', 'salmon', 'tuna'],
  machli: ['fish', 'salmon'],
  chepa: ['fish', 'salmon', 'chepala'],
  prawn: ['shrimp', 'prawn'],
  prawns: ['shrimp', 'prawn'],
  shrimp: ['shrimp'],
  royyalu: ['shrimp', 'royyala'],
  biriyani: ['biryani'],
  biryani: ['biryani'],
  khichidi: ['khichdi'],
  khichdi: ['khichdi'],
  sambhar: ['sambar'],
  sambar: ['sambar'],
  paratha: ['paratha', 'parantha'],
  parantha: ['paratha'],
};

const SIZE_STOPWORDS = new Set([
  'small',
  'medium',
  'large',
  'regular',
  'home',
  'style',
  'homemade',
]);

function normalizeToken(token: string): string {
  const clean = token.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!clean) return '';
  if (clean.length > 4 && clean.endsWith('es') && !QUERY_SYNONYM_GROUPS[clean]) {
    return clean.slice(0, -2);
  }
  if (clean.length > 3 && clean.endsWith('s') && !QUERY_SYNONYM_GROUPS[clean]) {
    return clean.slice(0, -1);
  }
  return clean;
}

function tokenizeNormalized(text: string): string[] {
  return text
    .split(/[^a-zA-Z0-9]+/)
    .map((raw) => raw.toLowerCase().replace(/[^a-z0-9]/g, ''))
    .filter((t) => t.length > 0 && !SIZE_STOPWORDS.has(t));
}

function expandTokenCandidates(rawTok: string): string[] {
  if (/^\d+$/.test(rawTok)) return [];
  const direct = QUERY_SYNONYM_GROUPS[rawTok];
  const stemmed = normalizeToken(rawTok);
  const fromStem = QUERY_SYNONYM_GROUPS[stemmed];
  const set = new Set<string>([rawTok, stemmed, ...(direct ?? []), ...(fromStem ?? [])]);
  return Array.from(set).filter((t) => t.length >= 2);
}

const LEV_DP = new Int16Array(128);

function levenshtein(a: string, b: string, maxDist = 4): number {
  if (a === b) return 0;
  const alen = a.length;
  const blen = b.length;
  if (!alen) return blen;
  if (!blen) return alen;
  if (Math.abs(alen - blen) > maxDist || blen >= LEV_DP.length) return maxDist + 1;
  for (let i = 0; i <= blen; i += 1) {
    LEV_DP[i] = i;
  }
  for (let i = 1; i <= alen; i += 1) {
    let prev = i - 1;
    LEV_DP[0] = i;
    let rowMin = i;
    const ac = a.charCodeAt(i - 1);
    for (let j = 1; j <= blen; j += 1) {
      const temp = LEV_DP[j]!;
      const cost = ac === b.charCodeAt(j - 1) ? 0 : 1;
      const val = Math.min(temp + 1, LEV_DP[j - 1]! + 1, prev + cost);
      LEV_DP[j] = val;
      if (val < rowMin) rowMin = val;
      prev = temp;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return LEV_DP[blen]!;
}

export type RankFoodOptions = SearchEngineOptions;

function computeFastFoodScore(
  food: FoodCatalogItem,
  trimmedLower: string,
  tokenGroups: string[][],
  asksRaw: boolean,
  options?: RankFoodOptions,
): number {
  if (options?.cookingStateFilter === 'cooked' && food.cooking_state !== 'cooked') return -1;
  if (options?.cookingStateFilter === 'raw' && food.cooking_state !== 'raw') return -1;

  const personalBoost =
    (options?.favoriteIds?.has(food.id) ? 60 : 0) +
    (options?.recentIds?.has(food.id) ? 35 : 0) +
    Math.min(40, (options?.frequentCounts?.get(food.id) ?? 0) * 4);

  const sourceBoost =
    food.source === 'dish_template'
      ? 350
      : food.source === 'custom'
        ? 220
        : food.is_verified
          ? 300
          : 0;

  // Dishes & grains default to cooked unless the user asks for raw/dry
  const stateBoost = asksRaw
    ? food.cooking_state === 'raw'
      ? 120
      : 0
    : food.cooking_state === 'cooked'
      ? 140
      : food.cooking_state === 'as_is'
        ? 50
        : -40;

  if (!trimmedLower) {
    return sourceBoost + stateBoost + personalBoost;
  }

  const blob =
    food._searchBlob ??
    `${food.name} ${food.brand} ${(food.aliases ?? []).join(' ')}`.toLowerCase();
  const nameLower = food.name.toLowerCase().replace(/-/g, ' ');
  const stemmedQuery = normalizeToken(trimmedLower);
  const synonymRoot = QUERY_SYNONYM_GROUPS[trimmedLower]?.[0];
  const aliasExact =
    food.aliases?.some((a) => {
      const al = a.toLowerCase().replace(/-/g, ' ');
      return (
        al === trimmedLower ||
        (stemmedQuery.length >= 3 && al === stemmedQuery) ||
        (synonymRoot !== undefined && al === synonymRoot)
      );
    }) ?? false;

  if (
    aliasExact ||
    nameLower === trimmedLower ||
    (stemmedQuery.length >= 3 && nameLower === stemmedQuery) ||
    (synonymRoot !== undefined && nameLower === synonymRoot)
  ) {
    return 1200 + sourceBoost + stateBoost + personalBoost;
  }

  let matchScore = 0;
  if (
    nameLower.startsWith(trimmedLower) ||
    (stemmedQuery.length >= 3 && nameLower.startsWith(stemmedQuery)) ||
    (synonymRoot !== undefined && nameLower.startsWith(synonymRoot))
  ) {
    matchScore = 700;
  } else if (
    blob.includes(trimmedLower) ||
    (stemmedQuery.length >= 3 && blob.includes(stemmedQuery))
  ) {
    matchScore = 520;
  }

  if (tokenGroups.length > 0) {
    let matchedCount = 0;
    for (const candidates of tokenGroups) {
      if (candidates.some((cand) => blob.includes(cand))) {
        matchedCount += 1;
      }
    }
    if (matchedCount === 0 && matchScore === 0) return -1;
    const coverage = matchedCount / tokenGroups.length;
    if (
      matchScore === 0 &&
      coverage < 1 &&
      tokenGroups.length > 1 &&
      matchedCount < tokenGroups.length
    ) {
      // Allow partial coverage only when single-word or >= 60% matched
      if (coverage < 0.6) return -1;
    }
    matchScore = Math.max(matchScore, Math.round(coverage * 460));
  } else if (matchScore === 0) {
    return -1;
  }

  // Boost Foundation / canonical concise descriptions over long restaurant/brand variants
  const brevityBoost = Math.max(0, 60 - Math.min(60, food.name.length));
  return matchScore + sourceBoost + stateBoost + brevityBoost + personalBoost;
}

/**
 * Ranks and filters the quality-gated catalog via pre-built inverted prefix index (< 100 ms),
 * honoring diet type (veg strictly excludes non-veg/eggs), allergens, cuisines, and cooked defaults.
 */
export function rankAndFilterFoods(
  foods: ReadonlyArray<FoodCatalogItem>,
  query: string,
  options?: RankFoodOptions,
): FoodCatalogItem[] {
  if (foods === LOCAL_FOOD_CATALOG || foods.length >= 1000) {
    const customExtras =
      foods === LOCAL_FOOD_CATALOG
        ? options?.extraFoods
        : [...foods.filter((f) => !LOCAL_FOOD_BY_ID.has(f.id)), ...(options?.extraFoods ?? [])];
    return searchIndexedCatalog(LOCAL_FOOD_BY_ID, foods, query, {
      ...options,
      extraFoods: customExtras,
    }).items;
  }

  const trimmedLower = query.trim().toLowerCase().replace(/-/g, ' ');
  const asksRaw = /\b(raw|uncooked|dry)\b/i.test(trimmedLower);

  // Fast-path for empty search bar so opening Food tab doesn't score/sort 8,188 rows
  if (!trimmedLower) {
    const scoredEmpty: Array<{ food: FoodCatalogItem; score: number }> = [];
    for (const food of foods) {
      const isPriority =
        food.source !== 'usda' ||
        options?.favoriteIds?.has(food.id) ||
        options?.recentIds?.has(food.id) ||
        (options?.frequentCounts?.get(food.id) ?? 0) > 0 ||
        scoredEmpty.length < 180;
      if (!isPriority) continue;
      const score = computeFastFoodScore(food, '', [], asksRaw, options);
      if (score >= 0) {
        scoredEmpty.push({ food, score });
      }
    }
    scoredEmpty.sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name));
    return scoredEmpty.map((entry) => entry.food);
  }

  const rawTokens = tokenizeNormalized(trimmedLower).filter((t) => !/^\d+$/.test(t));
  const tokenGroups = rawTokens.map(expandTokenCandidates);

  const scored: Array<{ food: FoodCatalogItem; score: number }> = [];
  for (const food of foods) {
    const score = computeFastFoodScore(food, trimmedLower, tokenGroups, asksRaw, options);
    if (score >= 0) {
      scored.push({ food, score });
    }
  }

  // Fallback typo-tolerance pass if fast pass had few matches and query is >= 4 chars
  if (scored.length < 5 && rawTokens.length > 0 && trimmedLower.length >= 4) {
    const seenIds = new Set(scored.map((s) => s.food.id));
    for (const food of foods) {
      if (seenIds.has(food.id)) continue;
      if (options?.cookingStateFilter === 'cooked' && food.cooking_state !== 'cooked') continue;
      if (options?.cookingStateFilter === 'raw' && food.cooking_state !== 'raw') continue;

      const words =
        food._words ??
        `${food.name} ${(food.aliases ?? []).join(' ')}`
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length >= 3);
      let hits = 0;
      let penalty = 0;
      for (const qt of rawTokens) {
        const maxDist = qt.length >= 6 ? 2 : qt.length >= 4 ? 1 : 0;
        if (maxDist === 0) continue;
        const c0 = qt[0]!;
        const c1 = qt[1] ?? c0;
        const c2 = qt[2] ?? c1;
        for (const w of words) {
          if (Math.abs(w.length - qt.length) > maxDist) continue;
          const w0 = w[0]!;
          const w1 = w[1] ?? w0;
          if (maxDist === 1 && w0 !== c0 && w0 !== c1 && w1 !== c0) continue;
          if (maxDist === 2 && !w.includes(c0) && !w.includes(c1) && !w.includes(c2)) continue;
          const dist = levenshtein(qt, w, maxDist);
          if (dist <= maxDist) {
            hits += 1;
            penalty += dist * 15;
            break;
          }
        }
      }
      if (hits > 0 && hits >= Math.ceil(rawTokens.length * 0.5)) {
        const baseScore =
          (food.source === 'dish_template' ? 350 : food.is_verified ? 300 : 100) +
          Math.round((hits / rawTokens.length) * 320) -
          penalty;
        scored.push({ food, score: baseScore });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name));
  return scored.map((entry) => entry.food);
}

/**
 * Fuzzy-matches a free-text food phrase against dish templates & USDA foods.
 * Defaults to cooked dishes/grains unless "raw" or "dry" is requested.
 */
export function fuzzyMatchFood(
  query: string,
  foods: ReadonlyArray<FoodCatalogItem> = LOCAL_FOOD_CATALOG,
): {
  food: FoodCatalogItem | null;
  confidence: 'verified_exact' | 'verified_fuzzy' | 'user' | 'unmatched';
  score: number;
} {
  const trimmed = query.trim();
  if (!trimmed) {
    return { food: null, confidence: 'unmatched', score: 0 };
  }
  const cleaned = trimmed
    .toLowerCase()
    .replace(/-/g, ' ')
    .replace(/^(small|medium|large|regular)\s+/i, '')
    .trim();
  const ranked = rankAndFilterFoods(foods, cleaned || trimmed);
  const top = ranked[0];
  if (!top) {
    return { food: null, confidence: 'unmatched', score: 0 };
  }

  const lower = cleaned || trimmed.toLowerCase().replace(/-/g, ' ');
  const blob =
    top._searchBlob ??
    `${top.name} ${(top.aliases ?? []).join(' ')}`.toLowerCase().replace(/-/g, ' ');
  const rawQTokens = tokenizeNormalized(lower);
  const nonDigitTokens = rawQTokens.filter((t) => !/^\d+$/.test(t));
  const qTokens = nonDigitTokens.length > 0 ? nonDigitTokens : rawQTokens;
  const expanded = qTokens.map(expandTokenCandidates);
  const coveredTokens = expanded.filter((cands) => cands.some((c) => blob.includes(c))).length;
  const exactOrAlias =
    top.name.toLowerCase() === lower ||
    (top.aliases?.some((a) => a.toLowerCase() === lower) ?? false);

  if (!exactOrAlias && qTokens.length > 0 && coveredTokens === 0) {
    const words = top._words ?? blob.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
    // Allow only close typo single/2-token matches (e.g. "chiken", "paner")
    const fuzzyOnly = qTokens.some((qt) => {
      const maxDist = qt.length >= 6 ? 2 : qt.length >= 4 ? 1 : 0;
      return (
        maxDist > 0 &&
        words.some(
          (w) =>
            Math.abs(w.length - qt.length) <= maxDist && levenshtein(qt, w, maxDist) <= maxDist,
        )
      );
    });
    if (!fuzzyOnly) {
      return { food: null, confidence: 'unmatched', score: 0 };
    }
  }
  if (
    !exactOrAlias &&
    qTokens.length >= 2 &&
    coveredTokens < qTokens.length &&
    !blob.includes(lower)
  ) {
    const words = top._words ?? blob.split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
    // Require all meaningful tokens (or a strong fuzzy hit) for multi-word phrases so "pesto pasta" stays unmatched
    const strongFuzzy = qTokens.every((qt) => {
      if (expandTokenCandidates(qt).some((c) => blob.includes(c))) return true;
      const maxDist = qt.length >= 6 ? 2 : qt.length >= 4 ? 1 : 0;
      return (
        maxDist > 0 &&
        words.some(
          (w) =>
            w.length >= 4 &&
            Math.abs(w.length - qt.length) <= maxDist &&
            levenshtein(qt, w, maxDist) <= maxDist,
        )
      );
    });
    if (!strongFuzzy) {
      return { food: null, confidence: 'unmatched', score: 0 };
    }
  }

  return {
    food: top,
    confidence: !top.is_verified ? 'user' : exactOrAlias ? 'verified_exact' : 'verified_fuzzy',
    score: exactOrAlias ? 500 : 250,
  };
}

/**
 * Fuzzy-matches a free-text exercise phrase (e.g. "bench", "ohp", "squat", "lat pulldown")
 * against the 876-exercise free-exercise-db catalog.
 */
export function fuzzyMatchExercise(
  query: string,
  exercises: ReadonlyArray<ExerciseCatalogItem> = LOCAL_EXERCISE_CATALOG,
): { exercise: ExerciseCatalogItem | null; score: number } {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return { exercise: null, score: 0 };

  const hasSpecificVariant =
    /\b(dumbbell|db|incline|decline|close|machine|smith|romanian|rdl|sumo|stiff|deficit|snatch|trap|cable)\b/.test(
      normalized,
    );
  const aliasExpanded = normalized
    .replace(/\bohp\b/g, 'standing military press')
    .replace(/\brdl\b/g, 'romanian deadlift')
    .replace(/\bdb\b/g, 'dumbbell')
    .replace(/\bbb\b/g, 'barbell')
    .replace(/\bbp\b/g, hasSpecificVariant ? 'bench press' : 'barbell bench press')
    .replace(/\bbench press\b|\bbench\b/g, (m) => (hasSpecificVariant ? m : 'barbell bench press'))
    .replace(/\bsquat\b/g, (m) => (hasSpecificVariant ? m : 'barbell full squat'))
    .replace(/\bdeadlift\b/g, (m) => (hasSpecificVariant ? m : 'barbell deadlift'))
    .replace(/\bpullups?\b|\bpull-ups?\b/g, 'pullups')
    .replace(/\bpushups?\b/g, 'pushups');

  const qTokens = tokenizeNormalized(aliasExpanded);
  let best: ExerciseCatalogItem | null = null;
  let bestScore = 0;

  for (const ex of exercises) {
    const nameLower = ex.name.toLowerCase();
    let score = 0;
    if (nameLower === aliasExpanded || nameLower === normalized) score = 600;
    else if (nameLower.startsWith(aliasExpanded)) score = 500;
    else if (nameLower.includes(aliasExpanded)) score = 460;
    else if (nameLower.startsWith(normalized)) score = 400;
    else if (nameLower.includes(normalized)) score = 340;
    else {
      const exTokens = tokenizeNormalized(ex.name);
      let hits = 0;
      for (const qt of qTokens) {
        if (exTokens.some((et) => et === qt || et.includes(qt) || levenshtein(qt, et) <= 1)) {
          hits += 1;
        }
      }
      if (hits > 0 && qTokens.length > 0) {
        score = Math.round((hits / qTokens.length) * 200) + hits * 20;
        if (/barbell|dumbbell/.test(nameLower) && hits === qTokens.length) {
          score += 25;
        }
      }
    }
    if (ex.id.startsWith('e0000001-')) {
      score += 15;
    }
    if (score > bestScore) {
      bestScore = score;
      best = ex;
    }
  }

  return bestScore >= 120 ? { exercise: best, score: bestScore } : { exercise: null, score: 0 };
}

/** Filters the 876-exercise library by text query, muscle group, equipment, and category. */
export function filterExercises(
  exercises: ReadonlyArray<ExerciseCatalogItem>,
  filters: {
    query?: string;
    muscle?: string;
    equipment?: string;
    category?: string;
  },
): ExerciseCatalogItem[] {
  const q = (filters.query ?? '').trim().toLowerCase();
  const muscle = (filters.muscle ?? 'all').toLowerCase();
  const equipment = (filters.equipment ?? 'all').toLowerCase();
  const category = (filters.category ?? 'all').toLowerCase();

  return exercises.filter((ex) => {
    if (category !== 'all' && ex.category.toLowerCase() !== category) return false;
    if (equipment !== 'all' && ex.equipment.toLowerCase() !== equipment) return false;
    if (muscle !== 'all') {
      const primary = ex.primary_muscle.toLowerCase();
      const secondary = (ex.secondary_muscles ?? []).map((m) => m.toLowerCase());
      if (muscle === 'back') {
        if (
          !['lats', 'middle back', 'lower back', 'traps'].includes(primary) &&
          !secondary.some((m) => ['lats', 'middle back', 'lower back'].includes(m))
        ) {
          return false;
        }
      } else if (primary !== muscle && !secondary.includes(muscle)) {
        return false;
      }
    }
    if (q) {
      const blob = `${ex.name} ${ex.primary_muscle} ${ex.equipment} ${ex.category}`.toLowerCase();
      return q.split(/\s+/).every((tok) => blob.includes(tok));
    }
    return true;
  });
}

/**
 * Searches quality-gated foods with full Phase A breakdown:
 * Common tier vs Full DB, collapsed variants, diet/allergen filtering, and latency ms.
 */
export function searchFoodsStructured(
  query: string,
  options?: RankFoodOptions & { extraFoods?: ReadonlyArray<FoodCatalogItem> },
): IndexedSearchResult {
  return searchIndexedCatalog(LOCAL_FOOD_BY_ID, LOCAL_FOOD_CATALOG, query, options);
}

/**
 * Searches verified USDA + Global/Regional Dish Templates + Custom Foods (< 100 ms on device).
 */
export async function searchFoods(
  query: string,
  options?: RankFoodOptions & {
    extraFoods?: ReadonlyArray<FoodCatalogItem>;
  },
): Promise<FoodCatalogItem[]> {
  return searchIndexedCatalog(LOCAL_FOOD_BY_ID, LOCAL_FOOD_CATALOG, query, options).items.slice(
    0,
    30,
  );
}

/**
 * Scales per-100g nutrition values exclusively via @calopace/engine scaleNutrition.
 */
export function scaleFoodNutrition(food: FoodCatalogItem, grams: number) {
  return scaleNutrition(toEngineFoodPer100g(food), grams);
}

/**
 * Fetches verified exercises from local 876-exercise free-exercise-db catalog with filter support.
 */
export async function getExercises(muscleFilter?: string): Promise<ExerciseCatalogItem[]> {
  return filterExercises(LOCAL_EXERCISE_CATALOG, { muscle: muscleFilter ?? 'all' });
}
