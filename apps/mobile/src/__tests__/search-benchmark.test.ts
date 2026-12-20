import { describe, expect, it } from '@jest/globals';
import usdaRaw from '../../../../data/foods.usda.json';
import { LOCAL_FOOD_CATALOG, rankAndFilterFoods, searchFoodsStructured } from '../lib/catalog';
import {
  GLOBAL_QUERY_SYNONYMS,
  getPrebuiltIndexEntry,
  getSearchTelemetry,
  resetSearchTelemetry,
} from '../lib/searchIndex';
import aliasesJson from '../../../../data/aliases.json';
import { BENCHMARK_200_QUERIES } from '../lib/benchmarkQueries';

describe('Phase A: Search Engine Relevance, Latency (<100ms), Quality Gates & Diet Isolation', () => {
  it('excludes all 61 quality-gate-quarantined items and loads pre-built search index < 100ms', () => {
    const rawUsda = usdaRaw as Array<{ id: string }>;
    const missingFromCatalog = rawUsda.filter(
      (u) => !LOCAL_FOOD_CATALOG.some((f) => f.id === u.id),
    );
    expect(missingFromCatalog.length).toBe(61);

    // Chicken spread (FDC 173858) is explicitly quarantined
    expect(getPrebuiltIndexEntry('11000000-0000-4000-8000-000000173858')).toBeUndefined();
    expect(LOCAL_FOOD_CATALOG.some((f) => f.fdc_id === 173858)).toBe(false);

    const tele = getSearchTelemetry();
    expect(tele.firstLaunchLoadMs).toBeLessThan(100);
    expect(tele.totalIndexedItems).toBe(LOCAL_FOOD_CATALOG.length);
  });

  it('passes 200-query worldwide benchmark: >= 95% Top-3 accuracy, 0 dead ends, and P95 < 100ms', () => {
    expect(BENCHMARK_200_QUERIES).toHaveLength(200);
    resetSearchTelemetry();

    let top3Hits = 0;
    let deadEnds = 0;
    const misses: Array<{ query: string; cuisine: string; top3: string[] }> = [];

    for (const tc of BENCHMARK_200_QUERIES) {
      const res = searchFoodsStructured(tc.query);
      if (res.items.length === 0) {
        deadEnds += 1;
      }
      const top3Names = res.items.slice(0, 3).map((item) => item.displayName ?? item.name);
      const top3Alt = res.items
        .slice(0, 3)
        .map((item) => `${item.name} ${item.aliases?.join(' ') ?? ''}`);
      const matched =
        top3Names.some((n) => tc.expectedRegex.test(n)) ||
        top3Alt.some((n) => tc.expectedRegex.test(n));
      if (matched) {
        top3Hits += 1;
      } else {
        misses.push({ query: tc.query, cuisine: tc.cuisine, top3: top3Names });
      }
    }

    const telemetry = getSearchTelemetry();
    const top3Pct = (top3Hits / BENCHMARK_200_QUERIES.length) * 100;

    expect(deadEnds).toBe(0);
    expect(misses.length).toBeLessThanOrEqual(10); // >= 95% Top-3 accuracy
    expect(top3Pct).toBeGreaterThanOrEqual(95);
    expect(telemetry.p95Ms).toBeLessThan(100);
  });

  it('enforces strict veg/vegan/halal/kosher/allergen filtering and Allow All override', () => {
    const vegChicken = searchFoodsStructured('chicken curry', { dietType: 'veg' });
    expect(vegChicken.items.every((f) => f.diet_type === 'veg' || f.diet_type === 'vegan')).toBe(
      true,
    );
    expect(vegChicken.excludedByDietCount).toBeGreaterThan(0);
    expect(vegChicken.items.some((f) => /chicken curry/i.test(f.name))).toBe(false);

    const vegEggs = searchFoodsStructured('omelette', { dietType: 'veg' });
    expect(vegEggs.items.some((f) => f.diet_type === 'eggetarian')).toBe(false);

    // Override toggle ("Include all foods") surfaces excluded items when explicitly enabled
    const withAll = searchFoodsStructured('chicken curry', {
      dietType: 'veg',
      includeAllFoods: true,
    });
    expect(withAll.items[0]?.name).toMatch(/Chicken Curry/i);

    // Halal strictly excludes pork dishes
    const halalPork = searchFoodsStructured('pork loin', {
      dietType: 'halal',
      halalPreference: true,
    });
    expect(halalPork.items.every((f) => f.halal_ok === true)).toBe(true);

    // Allergen filtering strictly excludes peanut dishes
    const noPeanuts = searchFoodsStructured('pad thai', {
      excludeAllergens: ['peanuts'],
    });
    expect(noPeanuts.items.every((f) => !(f.allergens ?? []).includes('peanuts'))).toBe(true);
  });

  it('provides Common Tier prioritization, Full DB split, and collapsed USDA variants', () => {
    const res = searchFoodsStructured('chicken breast');
    expect(res.commonItems.length).toBeGreaterThan(0);
    expect(res.collapsedGroups.length).toBeGreaterThan(0);
    expect(res.collapsedGroups.length).toBeLessThanOrEqual(res.items.length);

    // Cooked defaults precede raw unless requested
    const riceCookedDefault = rankAndFilterFoods(LOCAL_FOOD_CATALOG, 'rice');
    expect(riceCookedDefault[0]?.cooking_state).toBe('cooked');
    const riceRawAsked = rankAndFilterFoods(LOCAL_FOOD_CATALOG, 'raw white rice');
    expect(riceRawAsked[0]?.cooking_state).toBe('raw');
  });

  it('G1-3: loads data/aliases.json for misspellings and all 8 Romanized Indian languages', () => {
    const groups = aliasesJson.groups as Record<string, Record<string, string[]>>;
    for (const lang of [
      'misspellings_and_variants',
      'hindi',
      'telugu',
      'tamil',
      'kannada',
      'malayalam',
      'bengali',
      'gujarati',
      'marathi',
    ]) {
      expect(groups[lang]).toBeDefined();
      expect(Object.keys(groups[lang]!).length).toBeGreaterThanOrEqual(10);
    }

    expect(GLOBAL_QUERY_SYNONYMS['omlette']).toContain('omelette');
    expect(GLOBAL_QUERY_SYNONYMS['panner']).toContain('paneer');
    expect(GLOBAL_QUERY_SYNONYMS['perugu']).toContain('curd');
    expect(GLOBAL_QUERY_SYNONYMS['thayir']).toContain('curd');
    expect(GLOBAL_QUERY_SYNONYMS['mosaru']).toContain('curd');
    expect(GLOBAL_QUERY_SYNONYMS['choru']).toContain('rice');
    expect(GLOBAL_QUERY_SYNONYMS['bhaat']).toContain('rice');
    expect(GLOBAL_QUERY_SYNONYMS['rotli']).toContain('roti');
    expect(GLOBAL_QUERY_SYNONYMS['poli']).toContain('roti');

    for (const aliasQuery of [
      'omlette',
      'panner',
      'perugu',
      'thayir',
      'mosaru',
      'choru',
      'bhaat',
      'rotli',
    ]) {
      const res = searchFoodsStructured(aliasQuery);
      expect(res.items.length).toBeGreaterThan(0);
    }
  });

  it('G1-6: exact dish match outranks ingredients and plain food outranks composite dishes', () => {
    const eggCurry = searchFoodsStructured('egg curry');
    expect(eggCurry.items[0]?.source).toBe('dish_template');
    expect((eggCurry.items[0]?.displayName ?? eggCurry.items[0]?.name).toLowerCase()).toContain(
      'egg curry',
    );

    const plainRice = searchFoodsStructured('rice');
    expect(plainRice.items[0]?.source).toBe('usda');
    expect(plainRice.items[0]?.cooking_state).toBe('cooked');
    expect(
      (plainRice.items[0]?.displayName ?? plainRice.items[0]?.name).toLowerCase(),
    ).not.toContain('fried rice');
  });
});
