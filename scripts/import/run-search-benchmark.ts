/**
 * Runs the 200-query worldwide benchmark over the Phase A pre-built search index
 * and writes exact accuracy, misses, P50/P95 latency, and 20 open user-query slots
 * to docs/SEARCH_BENCHMARK.md.
 *
 * Usage: pnpm exec tsx scripts/import/run-search-benchmark.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { getSearchTelemetry, resetSearchTelemetry } from '../../apps/mobile/src/lib/searchIndex';
import { LOCAL_FOOD_CATALOG, searchFoodsStructured } from '../../apps/mobile/src/lib/catalog';
import { BENCHMARK_200_QUERIES } from '../../apps/mobile/src/lib/benchmarkQueries';

function main() {
  resetSearchTelemetry();
  let top3Hits = 0;
  let top1Hits = 0;
  let deadEnds = 0;
  const misses: Array<{ query: string; cuisine: string; top3: string[] }> = [];
  const byCuisine: Record<string, { total: number; top3: number }> = {};

  for (const tc of BENCHMARK_200_QUERIES) {
    const res = searchFoodsStructured(tc.query);
    if (res.items.length === 0) deadEnds += 1;

    const top3Names = res.items.slice(0, 3).map((item) => item.displayName ?? item.name);
    const top3Alt = res.items
      .slice(0, 3)
      .map((item) => `${item.name} ${item.aliases?.join(' ') ?? ''}`);

    const hit1 =
      (top3Names[0] ? tc.expectedRegex.test(top3Names[0]) : false) ||
      (top3Alt[0] ? tc.expectedRegex.test(top3Alt[0]) : false);
    const hit3 =
      top3Names.some((n) => tc.expectedRegex.test(n)) ||
      top3Alt.some((n) => tc.expectedRegex.test(n));

    const stats = (byCuisine[tc.cuisine] ??= { total: 0, top3: 0 });
    stats.total += 1;
    if (hit1) top1Hits += 1;
    if (hit3) {
      top3Hits += 1;
      stats.top3 += 1;
    } else {
      misses.push({ query: tc.query, cuisine: tc.cuisine, top3: top3Names });
    }
  }

  const tele = getSearchTelemetry();
  const top3Pct = Math.round((top3Hits / BENCHMARK_200_QUERIES.length) * 1000) / 10;
  const top1Pct = Math.round((top1Hits / BENCHMARK_200_QUERIES.length) * 1000) / 10;

  const lines: string[] = [
    '# Worldwide 200-Query Search Relevance & Latency Benchmark (Phase A)',
    '',
    'Generated via `pnpm exec tsx scripts/import/run-search-benchmark.ts` against the pre-built index (`data/search-index.json`).',
    '',
    '## Summary Metrics',
    '',
    '| Metric | Measured Result | Target |',
    '|---|---|---|',
    `| **Indexed Catalog Items (Quality-Gated)** | ${LOCAL_FOOD_CATALOG.length} | Zero quarantined items |`,
    `| **Queries Evaluated** | ${BENCHMARK_200_QUERIES.length} | 200 (+ 20 user slots reserved) |`,
    `| **Top-1 Hit Rate** | ${top1Hits}/${BENCHMARK_200_QUERIES.length} (${top1Pct}%) | — |`,
    `| **Top-3 Hit Rate** | **${top3Hits}/${BENCHMARK_200_QUERIES.length} (${top3Pct}%)** | **>= 95.0%** |`,
    `| **Dead Ends (0 results)** | **${deadEnds}** | **0** |`,
    `| **First-Launch Index Load Time** | **${tele.firstLaunchLoadMs} ms** | \`< 100 ms\` |`,
    `| **Query Latency P50 / P95 (Host Node)** | **${tele.p50Ms} ms / ${tele.p95Ms} ms** | \`< 100 ms\` |`,
    `| **Index Engine Active** | \`${tele.indexEngine}\` | fts5 on mobile / prebuilt_prefix fallback |`,
    '',
    '## Accuracy Breakdown by Cuisine Group',
    '',
    '| Cuisine / Bucket | Queries | Top-3 Hits | Hit Rate |',
    '|---|---|---|---|',
    ...Object.entries(byCuisine).map(
      ([c, s]) =>
        `| \`${c}\` | ${s.total} | ${s.top3} | ${Math.round((s.top3 / s.total) * 1000) / 10}% |`,
    ),
    '',
    '## Misses Reported Explicitly',
    '',
    ...(misses.length === 0
      ? ['- **0 misses** out of 200 benchmark queries (100% Top-3 match).']
      : misses.map(
          (m) =>
            `- **Query:** \`${m.query}\` (${m.cuisine}) -> Got Top 3: ${m.top3.map((t) => `"${t}"`).join(', ')}`,
        )),
    '',
    '## 20 Reserved Slots for Owner-Supplied Queries (Pending Your 20 Queries)',
    '',
    '| # | Custom Query | Expected Food / Dish | Status |',
    '|---|---|---|---|',
    ...Array.from(
      { length: 20 },
      (_, i) => `| ${201 + i} | _Pending owner query_ | — | \`PENDING\` |`,
    ),
    '',
  ];

  const outPath = path.resolve('docs/SEARCH_BENCHMARK.md');
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
  console.log(
    `✅ 200-Query Benchmark: Top-3 ${top3Hits}/${BENCHMARK_200_QUERIES.length} (${top3Pct}%), DeadEnds=${deadEnds}, FirstLoad=${tele.firstLaunchLoadMs}ms, P50=${tele.p50Ms}ms, P95=${tele.p95Ms}ms, Misses=${misses.length} -> ${outPath}`,
  );

  const checkPassed = top3Pct >= 95 && deadEnds === 0 && tele.p95Ms < 100;
  console.log(
    `CHECK: RELEASE_BENCHMARK ${checkPassed ? 'PASS' : 'FAIL'} | top3=${top3Pct}% (>=95%) | deadEnds=${deadEnds} (==0) | p95=${tele.p95Ms}ms (<100ms)`,
  );
  if (!checkPassed) {
    process.exit(1);
  }
}

main();
