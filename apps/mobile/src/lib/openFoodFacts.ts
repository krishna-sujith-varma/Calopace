import type { FoodCatalogItem } from './catalog';

export const OPEN_FOOD_FACTS_USER_AGENT = 'Calopace/1.0 (https://calopace.app; support@calopace.app)';
export const OPEN_FOOD_FACTS_ATTRIBUTION =
  'Packaged food data powered by Open Food Facts (ODbL). Package data - check the label.';

interface OffNutriments {
  'energy-kcal_100g'?: number | string;
  'energy-kcal_serving'?: number | string;
  proteins_100g?: number | string;
  carbohydrates_100g?: number | string;
  fat_100g?: number | string;
  fiber_100g?: number | string;
}

interface OffProductRaw {
  code?: string;
  product_name?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: OffNutriments;
}

interface OffSearchResponse {
  products?: OffProductRaw[];
}

function toFiniteNumber(val: unknown): number | null {
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'string' && val.trim().length > 0) {
    const parsed = Number.parseFloat(val);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function passesQualityChecks(
  kcal100: number,
  protein100: number,
  carbs100: number,
  fat100: number,
): boolean {
  if (kcal100 < 0 || kcal100 > 950) return false;
  if (protein100 < 0 || carbs100 < 0 || fat100 < 0) return false;
  if (protein100 + carbs100 + fat100 > 105) return false;
  const macroSum = protein100 + carbs100 + fat100;
  if (macroSum > 0) {
    const expected = protein100 * 4 + carbs100 * 4 + fat100 * 9;
    const tolerance = Math.max(60, kcal100 * 0.35);
    if (Math.abs(kcal100 - expected) > tolerance) return false;
  }
  return true;
}

export function mapOffProductToPackagedFood(product: OffProductRaw): FoodCatalogItem | null {
  const code = (product.code ?? '').trim();
  const rawName = (product.product_name ?? '').trim();
  if (!code || !rawName) return null;

  const n = product.nutriments;
  if (!n) return null;

  // Hide results with missing calories
  const kcal100 = toFiniteNumber(n['energy-kcal_100g']);
  if (kcal100 === null) return null;

  const protein100 = toFiniteNumber(n.proteins_100g) ?? 0;
  const carbs100 = toFiniteNumber(n.carbohydrates_100g) ?? 0;
  const fat100 = toFiniteNumber(n.fat_100g) ?? 0;
  const fiber100 = toFiniteNumber(n.fiber_100g) ?? 0;

  if (!passesQualityChecks(kcal100, protein100, carbs100, fat100)) return null;

  const brand = (product.brands ?? '').split(',')[0]?.trim() ?? '';
  const displayName = brand ? `${rawName} (${brand})` : rawName;

  const servingQty = toFiniteNumber(product.serving_quantity);
  const hasValidServing = servingQty !== null && servingQty > 0 && servingQty <= 2000;
  const servings = hasValidServing
    ? [
        {
          name: product.serving_size?.trim() ? `serving (${product.serving_size.trim()})` : 'serving',
          grams: Math.round(servingQty * 10) / 10,
        },
        { name: 'g', grams: 1 },
      ]
    : [{ name: 'g', grams: 1 }];

  return {
    id: `off-${code}`,
    name: displayName,
    displayName,
    brand,
    trust_level: 'package',
    trustLabel: 'Package data - check the label',
    calories: Math.round(kcal100 * 10) / 10,
    protein_g: Math.round(protein100 * 10) / 10,
    carbs_g: Math.round(carbs100 * 10) / 10,
    fat_g: Math.round(fat100 * 10) / 10,
    fiber_g: Math.round(fiber100 * 10) / 10,
    serving_size: hasValidServing ? Math.round(servingQty * 10) / 10 : 100,
    serving_unit: hasValidServing ? 'serving' : 'g',
    servings,
    is_verified: false,
    source: 'open_food_facts',
    barcode: code,
  };
}

/**
 * Online Open Food Facts search — invoked ONLY when the user explicitly taps
 * "Search packaged foods", never on every keystroke.
 */
export async function searchOpenFoodFactsOnline(
  query: string,
  fetchImpl: typeof fetch = fetch,
): Promise<FoodCatalogItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const url =
    'https://world.openfoodfacts.org/cgi/search.pl' +
    `?search_terms=${encodeURIComponent(trimmed)}` +
    '&search_simple=1&action=process&json=1&page_size=15' +
    '&fields=code,product_name,brands,serving_size,serving_quantity,nutriments';

  const res = await fetchImpl(url, {
    method: 'GET',
    headers: {
      'User-Agent': OPEN_FOOD_FACTS_USER_AGENT,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    throw new Error(`Open Food Facts returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as OffSearchResponse;
  const products = Array.isArray(data.products) ? data.products : [];
  const items: FoodCatalogItem[] = [];
  const seenCodes = new Set<string>();

  for (const product of products) {
    const mapped = mapOffProductToPackagedFood(product);
    if (!mapped || !mapped.barcode || seenCodes.has(mapped.barcode)) continue;
    seenCodes.add(mapped.barcode);
    items.push(mapped);
  }

  return items;
}
