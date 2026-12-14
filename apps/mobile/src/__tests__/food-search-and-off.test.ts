import { describe, expect, it, jest } from '@jest/globals';
import {
  OPEN_FOOD_FACTS_ATTRIBUTION,
  OPEN_FOOD_FACTS_USER_AGENT,
  OpenFoodFactsFriendlyError,
  searchOpenFoodFactsOnline,
} from '../lib/openFoodFacts';
import { getCachedPackagedFood, upsertPackagedFoodCache } from '../lib/localDb';

describe('Open Food Facts packaged search & separate cache', () => {
  it('sends User-Agent, hides items missing calories, and labels Package data - check the label', async () => {
    const mockFetch = jest
      .fn<(url: string, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          products: [
            {
              code: '8901234567890',
              product_name: 'Masala Oats',
              brands: 'Saffola',
              serving_size: '40 g',
              serving_quantity: 40,
              nutriments: {
                'energy-kcal_100g': 380,
                proteins_100g: 11,
                carbohydrates_100g: 68,
                fat_100g: 6.5,
                fiber_100g: 8.2,
              },
            },
            {
              code: '8900000000001',
              product_name: 'Missing Calorie Snack',
              brands: 'Unknown',
              nutriments: {
                proteins_100g: 5,
              },
            },
            {
              code: '8900000000002',
              product_name: 'Impossible Macro Snack',
              nutriments: {
                'energy-kcal_100g': 50,
                proteins_100g: 40,
                carbohydrates_100g: 40,
                fat_100g: 20,
              },
            },
          ],
        }),
      } as Response);

    const results = await searchOpenFoodFactsOnline('masala oats', mockFetch);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [, init] = mockFetch.mock.calls[0]!;
    expect((init?.headers as Record<string, string>)['User-Agent']).toBe(
      OPEN_FOOD_FACTS_USER_AGENT,
    );

    expect(results).toHaveLength(1);
    expect(results[0]!.id).toBe('off-8901234567890');
    expect(results[0]!.trust_level).toBe('package');
    expect(results[0]!.trustLabel).toBe('Package data - check the label');
    expect(results[0]!.calories).toBe(380);
    expect(results[0]!.servings[0]).toEqual({ name: 'serving (40 g)', grams: 40 });
  });

  it('caches logged packaged foods in a separate packaged_foods_cache table', async () => {
    await upsertPackagedFoodCache({
      barcode: '8901234567890',
      name: 'Masala Oats (Saffola)',
      brand: 'Saffola',
      calories_per_100g: 380,
      protein_per_100g: 11,
      carbs_per_100g: 68,
      fat_per_100g: 6.5,
      fiber_per_100g: 8.2,
      serving_size: 40,
      serving_unit: 'serving',
      attribution: OPEN_FOOD_FACTS_ATTRIBUTION,
    });

    const row = await getCachedPackagedFood('8901234567890');
    expect(row).not.toBeNull();
    expect(row?.name).toBe('Masala Oats (Saffola)');
    expect(row?.attribution).toBe(OPEN_FOOD_FACTS_ATTRIBUTION);
  });

  it('throws friendly messages when Open Food Facts is busy, slow, or offline', async () => {
    const busyFetch = jest
      .fn<(url: string, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue({ ok: false, status: 429 } as Response);
    await expect(searchOpenFoodFactsOnline('oats', busyFetch)).rejects.toThrow(
      OpenFoodFactsFriendlyError,
    );
    await expect(searchOpenFoodFactsOnline('oats', busyFetch)).rejects.toThrow(/busy right now/i);

    const offlineFetch = jest
      .fn<(url: string, init?: RequestInit) => Promise<Response>>()
      .mockRejectedValue(new TypeError('Network request failed'));
    await expect(searchOpenFoodFactsOnline('oats', offlineFetch)).rejects.toThrow(
      /appear to be offline/i,
    );
  });
});
