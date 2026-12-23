import type {
  AllergenType,
  DietType,
  PrebuiltSearchIndexPayload,
  SearchIndexItem,
} from '@calopace/shared';
import prebuiltIndexRaw from '../../../../data/search-index.json';
import aliasesRaw from '../../../../data/aliases.json';
import type { FoodCatalogItem } from './catalog';

export const DIET_ALLERGEN_DISCLAIMER =
  'Diet, halal, kosher, and allergen tags are based on standard recipes and USDA descriptors — check product labels.';

export interface SearchTelemetrySnapshot {
  indexEngine: 'fts5' | 'prebuilt_prefix';
  firstLaunchLoadMs: number;
  lastQuery: string;
  lastQueryMs: number;
  p50Ms: number;
  p95Ms: number;
  sampleCount: number;
  totalIndexedItems: number;
  commonTierCount: number;
}

export interface SearchEngineOptions {
  favoriteIds?: ReadonlySet<string>;
  recentIds?: ReadonlySet<string>;
  frequentCounts?: ReadonlyMap<string, number>;
  cookingStateFilter?: 'all' | 'cooked' | 'raw';
  dietType?: DietType | null;
  halalPreference?: boolean;
  kosherPreference?: boolean;
  excludeAllergens?: ReadonlyArray<AllergenType>;
  userCuisines?: ReadonlyArray<string>;
  mealSlot?: 'breakfast' | 'lunch' | 'dinner' | 'snack' | null;
  includeAllFoods?: boolean;
  extraFoods?: ReadonlyArray<FoodCatalogItem>;
}

export interface CollapsedVariantGroup {
  variantGroupKey: string;
  primary: FoodCatalogItem;
  variants: FoodCatalogItem[];
  isCommonTier: boolean;
}

export interface IndexedSearchResult {
  items: FoodCatalogItem[];
  commonItems: FoodCatalogItem[];
  fullDbItems: FoodCatalogItem[];
  collapsedGroups: CollapsedVariantGroup[];
  excludedByDietCount: number;
  durationMs: number;
}

const PREBUILT_INDEX = prebuiltIndexRaw as PrebuiltSearchIndexPayload;

let runtimeInitialized = false;
let firstLaunchLoadMs = 0;
let activeIndexEngine: 'fts5' | 'prebuilt_prefix' = 'prebuilt_prefix';
let prefixMap: Map<string, number[]> | null = null;
let indexById: Map<string, number> | null = null;
let vocabByChar: Map<string, string[]> | null = null;
const queryDurationsMs: number[] = [];
let lastQueryStr = '';
let lastQueryMs = 0;

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function roundMs(val: number): number {
  return Math.round(val * 100) / 100;
}

export function setActiveSearchEngineKind(engine: 'fts5' | 'prebuilt_prefix'): void {
  activeIndexEngine = engine;
}

/**
 * Initializes prefix lookup structures from pre-built data/search-index.json ONCE
 * and records exact first-launch index initialization duration.
 */
export function ensurePrebuiltIndexLoaded(): {
  payload: PrebuiltSearchIndexPayload;
  prefixMap: Map<string, number[]>;
  indexById: Map<string, number>;
  vocabByChar: Map<string, string[]>;
  firstLaunchLoadMs: number;
} {
  if (runtimeInitialized && prefixMap && indexById && vocabByChar) {
    return { payload: PREBUILT_INDEX, prefixMap, indexById, vocabByChar, firstLaunchLoadMs };
  }
  const t0 = nowMs();
  const pMap = new Map<string, number[]>();
  const rawBuckets = PREBUILT_INDEX.prefixBuckets;
  for (const key in rawBuckets) {
    if (Object.prototype.hasOwnProperty.call(rawBuckets, key)) {
      pMap.set(key, rawBuckets[key]!);
    }
  }
  const idMap = new Map<string, number>();
  for (let i = 0; i < PREBUILT_INDEX.items.length; i += 1) {
    idMap.set(PREBUILT_INDEX.items[i]!.id, i);
  }
  const charMap = new Map<string, string[]>();
  for (const w of PREBUILT_INDEX.vocab) {
    const ch = w[0]!;
    const bucket = charMap.get(ch);
    if (bucket) bucket.push(w);
    else charMap.set(ch, [w]);
  }
  prefixMap = pMap;
  indexById = idMap;
  vocabByChar = charMap;
  firstLaunchLoadMs = roundMs(nowMs() - t0);
  runtimeInitialized = true;
  return {
    payload: PREBUILT_INDEX,
    prefixMap: pMap,
    indexById: idMap,
    vocabByChar: charMap,
    firstLaunchLoadMs,
  };
}

export function getPrebuiltIndexEntry(foodId: string): SearchIndexItem | undefined {
  const { payload, indexById: idMap } = ensurePrebuiltIndexLoaded();
  const idx = idMap.get(foodId);
  return idx !== undefined ? payload.items[idx] : undefined;
}

export function getSearchTelemetry(): SearchTelemetrySnapshot {
  const { payload, firstLaunchLoadMs: loadMs } = ensurePrebuiltIndexLoaded();
  const sorted = [...queryDurationsMs].sort((a, b) => a - b);
  const p50 = sorted.length > 0 ? sorted[Math.floor(sorted.length * 0.5)]! : 0;
  const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  const p95 = sorted.length > 0 ? sorted[p95Idx]! : 0;

  return {
    indexEngine: activeIndexEngine,
    firstLaunchLoadMs: loadMs,
    lastQuery: lastQueryStr,
    lastQueryMs,
    p50Ms: roundMs(p50),
    p95Ms: roundMs(p95),
    sampleCount: sorted.length,
    totalIndexedItems: payload.totalItems,
    commonTierCount: payload.commonTierCount,
  };
}

export function recordSearchLatency(query: string, durationMs: number): void {
  const rounded = roundMs(durationMs);
  lastQueryStr = query;
  lastQueryMs = rounded;
  queryDurationsMs.push(rounded);
  if (queryDurationsMs.length > 250) {
    queryDurationsMs.shift();
  }
}

export function resetSearchTelemetry(): void {
  queryDurationsMs.length = 0;
  lastQueryStr = '';
  lastQueryMs = 0;
}

const BASE_QUERY_SYNONYMS: Record<string, string[]> = {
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
  yogurt: ['yogurt', 'yoghurt', 'curd', 'dahi'],
  yoghurt: ['yogurt', 'yoghurt', 'curd', 'dahi'],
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
  chana: ['chana', 'chickpeas'],
  chole: ['chole', 'choley', 'chana', 'chickpeas'],
  choley: ['chole', 'choley', 'chana', 'chickpeas'],
  senagalu: ['chana', 'chickpeas'],
  rajma: ['rajma', 'kidney'],
  rice: ['rice', 'annam', 'chawal', 'biryani'],
  chawal: ['rice', 'white rice', 'chawal', 'chaawal'],
  chaawal: ['rice', 'white rice', 'chawal', 'chaawal'],
  sabzi: ['sabzi', 'sabji', 'bhaji', 'curry'],
  sabji: ['sabzi', 'sabji', 'bhaji', 'curry'],
  donut: ['donut', 'doughnut', 'doughnuts'],
  doughnut: ['doughnut', 'donut', 'doughnuts'],
  brinjal: ['eggplant', 'aubergine', 'baingan', 'brinjal'],
  grilled: ['grilled', 'cooked', 'roasted', 'broiled', 'dry heat'],
  roasted: ['roasted', 'cooked', 'baked', 'dry heat'],
  baked: ['baked', 'cooked', 'roasted'],
  broiled: ['broiled', 'cooked', 'grilled', 'dry heat'],
  boiled: ['boiled', 'cooked', 'steamed'],
  fried: ['fried', 'cooked'],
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
  bhindi: ['bhindi', 'okra', 'bendakaya'],
  bendakaya: ['bhindi', 'okra', 'bendakaya'],
  okra: ['okra', 'bhindi'],
  baingan: ['eggplant', 'baingan', 'vankaya'],
  vankaya: ['eggplant', 'vankaya', 'brinjal'],
  eggplant: ['eggplant', 'baingan', 'vankaya', 'aubergine'],
  palak: ['palak', 'spinach'],
  palakura: ['spinach', 'palak', 'palakura'],
  spinach: ['spinach', 'palak'],
  gobi: ['gobi', 'cauliflower'],
  matar: ['peas', 'matar'],
  peas: ['peas', 'matar'],
  pyaz: ['onions', 'onion'],
  ulli: ['onions', 'onion'],
  tamatar: ['tomatoes', 'tomato'],
  poha: ['poha', 'atukulu', 'flattened'],
  idli: ['idli'],
  idlis: ['idli'],
  idly: ['idli'],
  dosa: ['dosa', 'minapattu', 'pesarattu'],
  dosas: ['dosa'],
  dosai: ['dosa'],
  majjiga: ['buttermilk', 'chaas', 'majjiga'],
  chaas: ['chaas', 'majjiga', 'buttermilk'],
  ghee: ['ghee', 'clarified butter', 'neyyi'],
  butter: ['butter', 'venna'],
  kela: ['bananas', 'banana'],
  banana: ['banana', 'bananas'],
  bananas: ['banana', 'bananas'],
  seb: ['apples', 'apple'],
  apple: ['apple', 'apples'],
  apples: ['apple', 'apples'],
  aam: ['mangos', 'mango'],
  gajar: ['carrots', 'carrot'],
  kheera: ['cucumber', 'kheera'],
  suji: ['semolina', 'upma', 'rava'],
  rava: ['semolina', 'rava', 'upma'],
  ladyfinger: ['ladyfinger', 'okra', 'bhindi'],
  oats: ['oats', 'oatmeal'],
  oat: ['oat', 'oats', 'oatmeal'],
  oatmeal: ['oats', 'oatmeal'],
  porridge: ['porridge', 'oatmeal', 'oats'],
  almonds: ['almonds', 'badam'],
  badam: ['almonds', 'badam'],
  fish: ['fish', 'salmon', 'tuna', 'cod'],
  machli: ['fish', 'salmon'],
  chepa: ['fish', 'salmon', 'cod'],
  prawn: ['shrimp', 'prawn'],
  prawns: ['shrimp', 'prawn'],
  shrimp: ['shrimp'],
  mince: ['mince', 'ground beef'],
  courgette: ['courgette', 'zucchini'],
  courgettes: ['courgette', 'zucchini'],
  zucchini: ['zucchini', 'courgette'],
  capsicum: ['capsicum', 'peppers', 'bell pepper'],
  rocket: ['rocket', 'arugula'],
  arugula: ['arugula', 'rocket'],
  crisps: ['crisps', 'potato chips', 'chips'],
  aubergine: ['aubergine', 'eggplant', 'baingan', 'brinjal'],
  coriander: ['coriander', 'cilantro'],
  cilantro: ['cilantro', 'coriander'],
  beetroot: ['beetroot', 'beets'],
  maize: ['maize', 'corn'],
  semolina: ['semolina', 'rava', 'upma'],
  soy: ['soy', 'soybean', 'tofu'],
  biriyani: ['biryani'],
  biryani: ['biryani'],
  khichidi: ['khichdi'],
  khichdi: ['khichdi'],
  sambhar: ['sambar'],
  sambar: ['sambar'],
  paratha: ['paratha', 'parantha'],
  parantha: ['paratha'],
  tacos: ['tacos', 'taco'],
  taco: ['tacos', 'taco'],
  burito: ['burrito'],
  quesadilla: ['quesadilla'],
  bibimbap: ['bibimbap'],
  shawarma: ['shawarma'],
  hummus: ['hummus'],
  falafel: ['falafel'],
  jollof: ['jollof'],
  feijoada: ['feijoada'],
  moqueca: ['moqueca'],
  shakshuka: ['shakshuka'],
  ratatouille: ['ratatouille'],
  risotto: ['risotto'],
  dhokla: ['dhokla'],
  pesarattu: ['pesarattu'],
  pongal: ['pongal'],
  puttu: ['puttu'],
  avial: ['avial'],
  thepla: ['thepla'],
  misal: ['misal'],
  vada: ['vada'],
  pasta: ['pasta', 'spaghetti'],
  spaghetti: ['spaghetti', 'pasta'],
  mac: ['mac', 'macaroni'],
  sugar: ['sugar', 'sugars', 'sweetened'],
  latte: ['latte', 'coffee'],
  noodles: ['noodles', 'soba', 'chow mein'],
  ramen: ['noodles', 'soba'],
  sushi: ['sushi', 'maki'],
  poke: ['bowl', 'salmon'],
  steak: ['steak', 'sirloin', 'beef'],
  burger: ['burger', 'cheeseburger'],
  tofu: ['tofu'],
};

const ALIAS_GROUPS =
  (aliasesRaw as { groups?: Record<string, Record<string, string[]>> }).groups ?? {};
export const GLOBAL_QUERY_SYNONYMS: Record<string, string[]> = (() => {
  const merged: Record<string, string[]> = {};
  for (const [key, vals] of Object.entries(BASE_QUERY_SYNONYMS)) {
    merged[key] = [...vals];
  }
  for (const groupMap of Object.values(ALIAS_GROUPS)) {
    for (const [key, vals] of Object.entries(groupMap)) {
      const existing = merged[key] ?? [];
      merged[key] = Array.from(new Set([...existing, ...vals]));
    }
  }
  return merged;
})();

const SIZE_STOPWORDS = new Set([
  'small',
  'medium',
  'large',
  'regular',
  'home',
  'style',
  'homemade',
  'with',
  'and',
  'or',
  'in',
  'on',
  'of',
  'the',
  'a',
  'an',
  'for',
  'to',
  'by',
  'from',
  'my',
  'some',
  'had',
  'ate',
  'eat',
  'plus',
  'extra',
  'without',
]);
const DISH_OR_PREPARED_CUE_RE =
  /\b(curry|curries|biryani|biriyani|taco|tacos|burrito|burritos|quesadilla|quesadillas|fajita|fajitas|pasta|spaghetti|noodle|noodles|soba|chow|soup|stew|sandwich|sandwiches|burger|burgers|cheeseburger|salad|salads|smoothie|shake|bowl|wrap|wraps|pie|risotto|marinara|alfredo|bolognese|frittata|minestrone|bruschetta|teriyaki|bibimbap|bulgogi|dakgalbi|soondubu|gyudon|oyakodon|tamagoyaki|pad|shawarma|hummus|falafel|kofta|mujadara|shakshuka|tabbouleh|ganoush|fattoush|souvlaki|tzatziki|ratatouille|nicoise|croque|moqueca|feijoada|jollof|maafe|harira|masala|tadka|bhature|chole|rajma|dhokla|thepla|pongal|puttu|vada|vadas|avial|misal|pesarattu|omelette|omelettes|omelet|omelets|porridge|pancake|pancakes|roti|rotis|chapati|chapatis|chappathi|phulka|phulkas|pulka|paratha|parathas|parantha|idli|idlis|idly|dosa|dosas|dosai|uttapam|upma|poha|khichdi|halwa|lassi|chaas|sambar|pappu|kura|chitranna|saag|makhani|parotta|patty|skillet|fried|scrambled|sushi|maki|sashimi|pho|paella|moussaka|samosa|samosas)\b/i;

function isPlainIngredientQuery(trimmedLower: string, rawTokens: string[]): boolean {
  if (!trimmedLower || rawTokens.length === 0 || rawTokens.length > 4) return false;
  return !DISH_OR_PREPARED_CUE_RE.test(trimmedLower);
}
const LEV_DP = new Int16Array(128);

const COOKING_METHOD_TOKENS = new Set([
  'grilled',
  'roasted',
  'baked',
  'broiled',
  'boiled',
  'fried',
  'steamed',
  'sauteed',
  'poached',
  'seared',
]);

export function normalizeQueryToken(token: string): string {
  const clean = token.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!clean) return '';
  if (clean.length > 4 && clean.endsWith('ies') && !GLOBAL_QUERY_SYNONYMS[clean]) {
    return `${clean.slice(0, -3)}y`;
  }
  if (clean.length > 4 && clean.endsWith('es') && !GLOBAL_QUERY_SYNONYMS[clean]) {
    return clean.slice(0, -2);
  }
  if (clean.length > 3 && clean.endsWith('s') && !GLOBAL_QUERY_SYNONYMS[clean]) {
    return clean.slice(0, -1);
  }
  return clean;
}

export function tokenizeNormalizedQuery(text: string): string[] {
  return text
    .split(/[^a-zA-Z0-9]+/)
    .map((raw) => raw.toLowerCase().replace(/[^a-z0-9]/g, ''))
    .filter((t) => t.length > 0 && !SIZE_STOPWORDS.has(t));
}

export function expandQueryTokenCandidates(rawTok: string): string[] {
  if (/^\d+$/.test(rawTok)) return [];
  const direct = GLOBAL_QUERY_SYNONYMS[rawTok];
  const stemmed = normalizeQueryToken(rawTok);
  const fromStem = GLOBAL_QUERY_SYNONYMS[stemmed];
  const set = new Set<string>([rawTok, stemmed, ...(direct ?? []), ...(fromStem ?? [])]);
  // General Romanized Indian vowel / ending variants (e.g. chaawal -> chawal, choley -> chole)
  const deDoubled = stemmed.replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u');
  if (deDoubled !== stemmed && deDoubled.length >= 2) {
    set.add(deDoubled);
    for (const syn of GLOBAL_QUERY_SYNONYMS[deDoubled] ?? []) set.add(syn);
  }
  if (stemmed.endsWith('ey') && stemmed.length > 3) {
    const altE = `${stemmed.slice(0, -2)}e`;
    set.add(altE);
    for (const syn of GLOBAL_QUERY_SYNONYMS[altE] ?? []) set.add(syn);
  }
  return Array.from(set).filter((t) => t.length >= 2);
}

export function fastLevenshtein(a: string, b: string, maxDist = 4): number {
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

/**
 * Checks strict diet & allergen compliance against SearchIndexItem / FoodCatalogItem metadata.
 * Veg users NEVER see meat, poultry, fish, seafood, or eggs unless includeAllFoods is toggled.
 */
export function passesDietAndAllergenGate(
  meta: Pick<SearchIndexItem, 'dt' | 'hk' | 'al'>,
  options?: Pick<
    SearchEngineOptions,
    'dietType' | 'halalPreference' | 'kosherPreference' | 'excludeAllergens' | 'includeAllFoods'
  >,
): boolean {
  if (options?.includeAllFoods) return true;

  if (options?.dietType === 'veg' && (meta.dt === 'non_veg' || meta.dt === 'eggetarian')) {
    return false;
  }
  if ((options?.dietType === 'vegan' || options?.dietType === 'jain') && meta.dt !== 'vegan') {
    return false;
  }
  if (options?.dietType === 'eggetarian' && meta.dt === 'non_veg') {
    return false;
  }
  if (options?.dietType === 'pescatarian' && meta.dt === 'non_veg') {
    const isSeafood = meta.al.includes('fish') || meta.al.includes('shellfish');
    if (!isSeafood) return false;
  }
  if ((options?.dietType === 'halal' || options?.halalPreference) && (meta.hk & 1) === 0) {
    return false;
  }
  if ((options?.dietType === 'kosher' || options?.kosherPreference) && (meta.hk & 2) === 0) {
    return false;
  }
  if (options?.excludeAllergens && options.excludeAllergens.length > 0 && meta.al.length > 0) {
    for (const bad of options.excludeAllergens) {
      if (meta.al.includes(bad)) return false;
    }
  }
  return true;
}

/**
 * Sub-100ms indexed search engine using pre-built inverted prefix buckets +
 * diet/allergen hard filters + cuisine/time-of-day affinity + Common Tier + Variant Collapsing.
 */
export function searchIndexedCatalog(
  foodsById: ReadonlyMap<string, FoodCatalogItem>,
  orderedFoods: ReadonlyArray<FoodCatalogItem>,
  query: string,
  options?: SearchEngineOptions,
): IndexedSearchResult {
  const t0 = nowMs();
  const {
    payload,
    prefixMap: pMap,
    indexById: idMap,
    vocabByChar: vCharMap,
  } = ensurePrebuiltIndexLoaded();
  const trimmedLower = query
    .trim()
    .toLowerCase()
    .replace(/-/g, ' ')
    .replace(/\bpan\s+(fried|seared|roasted|grilled)\b/g, '$1')
    .replace(/^(small|medium|large|regular)\s+/i, '')
    .trim();
  const asksRaw = /\b(raw|uncooked|dry)\b/i.test(trimmedLower);
  const rawTokens = tokenizeNormalizedQuery(trimmedLower).filter((t) => !/^\d+$/.test(t));
  const asksCookedByMethod = !asksRaw && rawTokens.some((t) => COOKING_METHOD_TOKENS.has(t));
  const methodTokens = asksCookedByMethod
    ? rawTokens.filter((t) => COOKING_METHOD_TOKENS.has(t))
    : [];
  const coreTokens = rawTokens.filter((t) => !COOKING_METHOD_TOKENS.has(t));
  const effectiveTokens = asksCookedByMethod && coreTokens.length > 0 ? coreTokens : rawTokens;
  const tokenGroups = effectiveTokens.map(expandQueryTokenCandidates);
  const plainQuery = isPlainIngredientQuery(trimmedLower, effectiveTokens);

  const userCuisineSet =
    options?.userCuisines && options.userCuisines.length > 0
      ? new Set(options.userCuisines.map((c) => c.toLowerCase()))
      : null;

  const extraItems: FoodCatalogItem[] = [...(options?.extraFoods ?? [])];
  for (const f of orderedFoods) {
    if (!idMap.has(f.id)) {
      extraItems.push(f);
    }
  }

  let excludedByDietCount = 0;

  // Step 1: Collect narrow candidate indices via O(1) prefix bucket lookup
  let candidateIndices: number[] | null = null;
  const allGroupUnion = new Set<number>();
  if (!trimmedLower) {
    // Pre-search state: scan Common Tier (~1,208 items) + favorites/recents instead of all 8,287
    const preIndices: number[] = [];
    for (let i = 0; i < payload.items.length; i += 1) {
      const idxMeta = payload.items[i]!;
      const isPersonal =
        options?.favoriteIds?.has(idxMeta.id) ||
        options?.recentIds?.has(idxMeta.id) ||
        (options?.frequentCounts?.get(idxMeta.id) ?? 0) > 0;
      if (idxMeta.ct === 1 || isPersonal) {
        preIndices.push(i);
      }
    }
    candidateIndices = preIndices;
  } else if (tokenGroups.length > 0) {
    // Intersect candidate sets across query token groups using 2..3 char prefix buckets
    let intersected: Set<number> | null = null;
    for (let gi = 0; gi < tokenGroups.length; gi += 1) {
      const cands = tokenGroups[gi]!;
      const groupHits = new Set<number>();
      for (const c of cands) {
        const subToks = c.split(/\s+/).filter((s) => s.length >= 2);
        if (subToks.length <= 1) {
          const keyTok = subToks[0] ?? c;
          const p3 = keyTok.length >= 3 ? keyTok.slice(0, 3) : '';
          const p2 = keyTok.slice(0, 2);
          const bucket = (p3 ? pMap.get(p3) : undefined) ?? pMap.get(p2);
          if (bucket) {
            for (const idx of bucket) groupHits.add(idx);
          }
        } else {
          // Multi-word synonym phrase (e.g. 'potato chips'): intersect its sub-token buckets
          let phraseSet: Set<number> | null = null;
          for (const st of subToks) {
            const sp3 = st.length >= 3 ? st.slice(0, 3) : '';
            const sp2 = st.slice(0, 2);
            const bucket = (sp3 ? pMap.get(sp3) : undefined) ?? pMap.get(sp2);
            if (!bucket) {
              phraseSet = new Set<number>();
              break;
            }
            if (phraseSet === null) {
              phraseSet = new Set(bucket);
            } else {
              const narrowed = new Set<number>();
              for (const idx of bucket) {
                if (phraseSet.has(idx)) narrowed.add(idx);
              }
              phraseSet = narrowed;
            }
          }
          if (phraseSet) {
            for (const idx of phraseSet) groupHits.add(idx);
          }
        }
      }

      // Per-token typo recovery using first-char partitioned vocab ONLY when prefix lookup had 0 hits
      if (groupHits.size === 0) {
        const qt = rawTokens[gi];
        if (qt && qt.length >= 4) {
          const maxDist = qt.length >= 6 ? 2 : 1;
          const c0 = qt[0]!;
          const c1 = qt[1] ?? c0;
          const searchBuckets =
            c0 === c1 ? [vCharMap.get(c0)] : [vCharMap.get(c0), vCharMap.get(c1)];
          for (const charVocab of searchBuckets) {
            if (!charVocab) continue;
            for (const w of charVocab) {
              if (Math.abs(w.length - qt.length) > maxDist) continue;
              if (fastLevenshtein(qt, w, maxDist) <= maxDist) {
                const bucket = pMap.get(w.slice(0, 3)) ?? pMap.get(w.slice(0, 2));
                if (bucket) {
                  for (const idx of bucket) groupHits.add(idx);
                }
              }
            }
          }
        }
      }

      for (const idx of groupHits) allGroupUnion.add(idx);

      if (intersected === null) {
        intersected = groupHits;
      } else if (groupHits.size > 0) {
        const nextSet = new Set<number>();
        for (const idx of groupHits) {
          if (intersected.has(idx)) nextSet.add(idx);
        }
        intersected = nextSet.size > 0 ? nextSet : intersected;
      }
    }
    candidateIndices = intersected ? Array.from(intersected) : [];
  } else {
    candidateIndices = [];
  }

  const scoreFood = (
    food: FoodCatalogItem,
    meta: SearchIndexItem | undefined,
    minCoverage = 0.6,
    allowTypo = true,
  ): number => {
    const csCode =
      meta?.cs ??
      (food.cooking_state === 'cooked' ? 'c' : food.cooking_state === 'raw' ? 'r' : 'a');
    if (options?.cookingStateFilter === 'cooked' && csCode !== 'c') return -1;
    if (options?.cookingStateFilter === 'raw' && csCode !== 'r') return -1;

    if (meta) {
      if (!passesDietAndAllergenGate(meta, options)) {
        excludedByDietCount += 1;
        return -1;
      }
    }

    const personalBoost =
      (options?.favoriteIds?.has(food.id) ? 90 : 0) +
      (options?.recentIds?.has(food.id) ? 55 : 0) +
      Math.min(60, (options?.frequentCounts?.get(food.id) ?? 0) * 6);

    const isRestBrand = Boolean(meta?.rb === 1 || food.isRestaurantBrand);
    const trustBoost = isRestBrand
      ? -900
      : food.source === 'dish_template'
        ? 340
        : food.source === 'custom'
          ? 240
          : food.is_verified
            ? 310
            : 0;

    const commonBoost = meta?.ct === 1 ? 130 : 0;

    const stateBoost = asksRaw
      ? csCode === 'r'
        ? 140
        : 0
      : asksCookedByMethod
        ? csCode === 'c'
          ? 240
          : csCode === 'a'
            ? 50
            : -80
        : csCode === 'c'
          ? 140
          : csCode === 'a'
            ? 50
            : -40;

    let cuisineBoost = 0;
    if (userCuisineSet && meta?.cu) {
      for (const c of meta.cu) {
        if (userCuisineSet.has(c.toLowerCase())) {
          cuisineBoost += 75;
          break;
        }
      }
    }
    if (options?.mealSlot && meta?.ml?.includes(options.mealSlot)) {
      cuisineBoost += 35;
    }

    if (!trimmedLower) {
      return trustBoost + commonBoost + stateBoost + cuisineBoost + personalBoost;
    }

    const displayLower = (meta?.d ?? food.name).toLowerCase().replace(/-/g, ' ');
    const nameLower = food.name.toLowerCase().replace(/-/g, ' ');
    const aliasBlob = (food.aliases ?? []).join(' ').toLowerCase().replace(/-/g, ' ');
    const blob = food._searchBlob ?? `${displayLower} ${nameLower} ${aliasBlob}`;
    const stemmedQuery = normalizeQueryToken(trimmedLower);
    const synonymRoot = GLOBAL_QUERY_SYNONYMS[trimmedLower]?.[0];

    // Prevent lone "pan" from matching hidden raw USDA cooking suffixes (e.g. "pan-fried" liver/sausage)
    if (!asksCookedByMethod && rawTokens.length === 1 && rawTokens[0] === 'pan') {
      if (!/\bpan\b/.test(displayLower) && !/\bpan\b/.test(aliasBlob)) {
        return -1;
      }
    }

    // Rule (a): Compute token coverage FIRST so full all-token matches ALWAYS outrank partial hits
    const words = food._words ?? blob.split(/[^a-z0-9]+/).filter((w) => w.length >= 2);
    let matchedCount = 0;
    let typoFallbackScore = 0;
    if (tokenGroups.length > 0) {
      for (const candidates of tokenGroups) {
        const hit = candidates.some((cand) => {
          if (cand.includes(' ')) return blob.includes(cand);
          if (cand.length <= 3) {
            return words.some((w) => w === cand || w === `${cand}s` || w === `${cand}es`);
          }
          return blob.includes(cand);
        });
        if (hit) {
          matchedCount += 1;
        }
      }
      if (matchedCount === 0) {
        if (!allowTypo) return -1;
        let typoHits = 0;
        for (const qt of rawTokens) {
          const maxDist = qt.length >= 6 ? 2 : qt.length >= 4 ? 1 : 0;
          if (maxDist === 0) continue;
          if (
            words.some(
              (w) =>
                Math.abs(w.length - qt.length) <= maxDist &&
                fastLevenshtein(qt, w, maxDist) <= maxDist,
            )
          ) {
            typoHits += 1;
          }
        }
        if (typoHits === 0 || typoHits < Math.ceil(rawTokens.length * 0.5)) return -1;
        typoFallbackScore = Math.round((typoHits / rawTokens.length) * 300);
      } else {
        const coverage = matchedCount / tokenGroups.length;
        const phraseContained =
          blob.includes(trimmedLower) || (stemmedQuery.length >= 3 && blob.includes(stemmedQuery));
        if (!phraseContained && coverage < minCoverage && tokenGroups.length > 1) return -1;
        if (minCoverage === 0 && matchedCount < 2) return -1;
      }
    }

    const allTokensMatched = tokenGroups.length > 0 && matchedCount === tokenGroups.length;
    const partialPhraseMatched =
      blob.includes(trimmedLower) || (stemmedQuery.length >= 3 && blob.includes(stemmedQuery));
    if (tokenGroups.length === 0 && !partialPhraseMatched) return -1;

    const fullTokenTierBoost = allTokensMatched ? 3000 : 0;

    // Reward candidates that literally match the user's explicit cooking method token (e.g. "boiled" -> "hard-boiled")
    let methodMatchBoost = 0;
    if (methodTokens.length > 0) {
      for (const mt of methodTokens) {
        if (blob.includes(mt)) {
          methodMatchBoost += 400;
        }
      }
    }

    // Rule (b): For plain-food queries, single-ingredient verified foods outrank multi-ingredient recipes
    const isCompositeRecipe =
      food.source === 'dish_template' && (food.dishTemplate?.ingredients?.length ?? 2) > 1;
    const plainFoodBoost =
      plainQuery && allTokensMatched
        ? food.source === 'usda'
          ? 1200
          : isCompositeRecipe
            ? -600
            : 400
        : 0;

    const aliasExact =
      food.aliases?.some((a) => {
        const al = a.toLowerCase().replace(/-/g, ' ');
        return (
          al === trimmedLower ||
          (stemmedQuery.length >= 3 && al === stemmedQuery) ||
          (synonymRoot !== undefined && al === synonymRoot)
        );
      }) ?? false;

    let matchScore = typoFallbackScore;
    if (
      aliasExact ||
      displayLower === trimmedLower ||
      nameLower === trimmedLower ||
      (stemmedQuery.length >= 3 && (displayLower === stemmedQuery || nameLower === stemmedQuery)) ||
      (synonymRoot !== undefined && (displayLower === synonymRoot || nameLower === synonymRoot))
    ) {
      matchScore = 1400;
    } else if (
      displayLower.startsWith(trimmedLower) ||
      nameLower.startsWith(trimmedLower) ||
      (stemmedQuery.length >= 3 &&
        (displayLower.startsWith(stemmedQuery) || nameLower.startsWith(stemmedQuery))) ||
      (synonymRoot !== undefined &&
        (displayLower.startsWith(synonymRoot) || nameLower.startsWith(synonymRoot)))
    ) {
      matchScore = 760;
    } else if (partialPhraseMatched) {
      matchScore = 540;
    } else if (matchedCount > 0) {
      matchScore = Math.max(matchScore, Math.round((matchedCount / tokenGroups.length) * 480));
    }

    const exactDishBoost =
      !plainQuery &&
      allTokensMatched &&
      food.source === 'dish_template' &&
      (aliasExact ||
        displayLower === trimmedLower ||
        displayLower.startsWith(trimmedLower) ||
        nameLower.startsWith(trimmedLower))
        ? 400
        : 0;

    const brevityBoost = Math.max(0, 60 - Math.min(60, (meta?.d ?? food.name).length));
    return (
      fullTokenTierBoost +
      methodMatchBoost +
      plainFoodBoost +
      exactDishBoost +
      matchScore +
      trustBoost +
      commonBoost +
      stateBoost +
      cuisineBoost +
      brevityBoost +
      personalBoost
    );
  };

  const scored: Array<{ food: FoodCatalogItem; meta?: SearchIndexItem; score: number }> = [];

  for (const idx of candidateIndices) {
    const meta = payload.items[idx]!;
    const food = foodsById.get(meta.id);
    if (!food) continue;
    const score = scoreFood(food, meta, 0.6);
    if (score >= 0) {
      scored.push({ food, meta, score });
    }
  }

  for (const extraFood of extraItems) {
    const score = scoreFood(extraFood, undefined, 0.6);
    if (score >= 0) {
      scored.push({ food: extraFood, score });
    }
  }

  // Adaptive sentence fallback: if strict >=60% token coverage returned 0 hits on a multi-word
  // query (e.g. "chicken salad with olive oil"), relax ONLY to items matching >=2 real content
  // tokens (never 1/3 generic noise words or typo guesses, keeping nonsense & unknown brands at 0).
  if (scored.length === 0 && tokenGroups.length >= 2 && allGroupUnion.size > 0) {
    for (const idx of allGroupUnion) {
      const meta = payload.items[idx]!;
      const food = foodsById.get(meta.id);
      if (!food) continue;
      const score = scoreFood(food, meta, 0, false);
      if (score >= 0) {
        scored.push({ food, meta, score });
      }
    }
    for (const extraFood of extraItems) {
      const score = scoreFood(extraFood, undefined, 0, false);
      if (score >= 0) {
        scored.push({ food: extraFood, score });
      }
    }
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      (a.food.displayName ?? a.food.name).localeCompare(b.food.displayName ?? b.food.name),
  );

  const commonItems: FoodCatalogItem[] = [];
  const fullDbItems: FoodCatalogItem[] = [];
  const allItems: FoodCatalogItem[] = [];
  const variantBuckets = new Map<string, CollapsedVariantGroup>();

  for (const { food, meta } of scored) {
    allItems.push(food);
    const isCommon = Boolean(meta?.ct === 1 || food.source !== 'usda');
    if (isCommon) {
      commonItems.push(food);
    } else {
      fullDbItems.push(food);
    }
    const vg = meta?.vg ?? food.variantGroupKey ?? food.id;
    const existingGroup = variantBuckets.get(vg);
    if (!existingGroup) {
      variantBuckets.set(vg, {
        variantGroupKey: vg,
        primary: food,
        variants: [food],
        isCommonTier: isCommon,
      });
    } else {
      existingGroup.variants.push(food);
    }
  }

  const durationMs = roundMs(nowMs() - t0);
  recordSearchLatency(query, durationMs);

  return {
    items: allItems,
    commonItems,
    fullDbItems,
    collapsedGroups: Array.from(variantBuckets.values()),
    excludedByDietCount,
    durationMs,
  };
}
