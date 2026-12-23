import * as fs from 'node:fs';
import * as path from 'node:path';
import { getSearchTelemetry, resetSearchTelemetry } from '../../apps/mobile/src/lib/searchIndex';
import { searchFoodsStructured, type FoodCatalogItem } from '../../apps/mobile/src/lib/catalog';

interface QueryCase {
  category: string;
  query: string;
  expect_any: string[];
}

interface QueryFile {
  _readme?: string;
  queries: QueryCase[];
}

function getEffectiveTrustLevel(item: FoodCatalogItem): string {
  if (item.trust_level) return item.trust_level;
  if (item.source === 'dish_template') return 'recipe';
  if (item.is_verified) return 'verified';
  return 'estimate';
}

function isTrusted(item: FoodCatalogItem, query: string): boolean {
  const lvl = getEffectiveTrustLevel(item);
  if (lvl === 'verified' || lvl === 'recipe') return true;
  if (lvl === 'package' && /energy drink|diet cola|cola|red bull|coke zero/i.test(query)) {
    return true;
  }
  return false;
}

function itemMatches(item: FoodCatalogItem, keywords: string[]): boolean {
  const haystack = [item.displayName ?? '', item.name, ...(item.aliases ?? [])]
    .join(' | ')
    .toLowerCase();
  return keywords.some((kw) => haystack.includes(kw.toLowerCase()));
}

function main() {
  const root = path.resolve(__dirname, '..', '..');
  const raw = JSON.parse(
    fs.readFileSync(path.join(root, 'docs', 'everyday-foods-queries-v2.json'), 'utf8'),
  ) as QueryFile;
  const queries = raw.queries ?? [];

  resetSearchTelemetry();
  let totalPassed = 0;
  let deadEnds = 0;
  const byCategory: Record<string, { passed: number; total: number }> = {};
  const misses: Array<{
    index: number;
    category: string;
    query: string;
    expect_any: string[];
    top5: string[];
  }> = [];

  queries.forEach((tc, idx) => {
    const res = searchFoodsStructured(tc.query);
    if (res.items.length === 0) deadEnds += 1;

    const cat = (byCategory[tc.category] ??= { passed: 0, total: 0 });
    cat.total += 1;

    const top3 = res.items.slice(0, 3);
    const hit = top3.some((it) => isTrusted(it, tc.query) && itemMatches(it, tc.expect_any));
    if (hit) {
      totalPassed += 1;
      cat.passed += 1;
    } else {
      misses.push({
        index: idx + 1,
        category: tc.category,
        query: tc.query,
        expect_any: tc.expect_any,
        top5: res.items
          .slice(0, 5)
          .map((it) => `${it.displayName ?? it.name} [${getEffectiveTrustLevel(it)}]`),
      });
    }
  });

  const tele = getSearchTelemetry();
  const pct = Math.round((totalPassed / Math.max(1, queries.length)) * 1000) / 10;
  console.log(
    `EVERYDAY_V2_EVAL overall=${totalPassed}/${queries.length} (${pct}%) deadEnds=${deadEnds} p50=${tele.p50Ms}ms p95=${tele.p95Ms}ms`,
  );
  for (const [cat, stats] of Object.entries(byCategory)) {
    const cpct = Math.round((stats.passed / Math.max(1, stats.total)) * 1000) / 10;
    console.log(`  - ${cat}: ${stats.passed}/${stats.total} (${cpct}%)`);
  }
  console.log(`MISSES (${misses.length}):`);
  for (const m of misses) {
    console.log(
      `  ${m.index}. [${m.category}] "${m.query}" (expect: ${m.expect_any.join(' | ')}) -> ${
        m.top5.length > 0 ? m.top5.join(' ; ') : '0 results'
      }`,
    );
  }
}

main();
