/**
 * Evaluates docs/held-out-queries.json (105 queries) strictly against the rules in its _readme.
 * Never adds held-out queries to the benchmark tuning set.
 *
 * Usage:
 *   pnpm exec tsx scripts/import/eval-held-out.ts --out docs/HELD_OUT_FIRST_RUN.md
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { getSearchTelemetry, resetSearchTelemetry } from '../../apps/mobile/src/lib/searchIndex';
import { searchFoodsStructured, type FoodCatalogItem } from '../../apps/mobile/src/lib/catalog';

interface HeldOutQuery {
  category: string;
  query: string;
  expect_any?: string[];
  top1_not_recipe?: boolean;
  allow_fallback?: boolean;
  expect_no_results?: boolean;
}

interface HeldOutFile {
  _readme: string;
  queries: HeldOutQuery[];
}

function itemMatchesAnyKeyword(item: FoodCatalogItem, keywords: string[]): boolean {
  const display = (item.displayName ?? item.name).toLowerCase();
  const aliases = (item.aliases ?? []).map((a) => a.toLowerCase());
  return keywords.some((kw) => {
    const needle = kw.toLowerCase();
    return display.includes(needle) || aliases.some((a) => a.includes(needle));
  });
}

function main() {
  const outIdx = process.argv.indexOf('--out');
  const outPath =
    outIdx >= 0 && process.argv[outIdx + 1]
      ? path.resolve(process.argv[outIdx + 1]!)
      : path.resolve('docs/HELD_OUT_RESULTS.md');

  const raw = JSON.parse(
    fs.readFileSync(path.resolve('docs/held-out-queries.json'), 'utf8'),
  ) as HeldOutFile;

  resetSearchTelemetry();

  let passedCount = 0;
  let unexpectedDeadEnds = 0;
  const byCategory: Record<string, { total: number; passed: number }> = {};
  const misses: Array<{
    index: number;
    category: string;
    query: string;
    reason: string;
    top5: Array<{ name: string; trust_level: string }>;
  }> = [];

  raw.queries.forEach((tc, idx) => {
    const res = searchFoodsStructured(tc.query);
    const catStats = (byCategory[tc.category] ??= { total: 0, passed: 0 });
    catStats.total += 1;

    const top3 = res.items.slice(0, 3);
    const top5Formatted = res.items.slice(0, 5).map((it) => ({
      name: it.displayName ?? it.name,
      trust_level: it.trust_level ?? it.source ?? 'unknown',
    }));

    const keywords = tc.expect_any ?? [];
    const top3KeywordHit =
      keywords.length > 0 ? top3.some((item) => itemMatchesAnyKeyword(item, keywords)) : false;

    let passed = false;
    let missReason = '';

    if (tc.expect_no_results) {
      // Nonsense queries must return 0 results so Create food / Quick add fallback shows cleanly.
      if (res.items.length === 0) {
        passed = true;
      } else {
        missReason = `Expected 0 results for nonsense query, got ${res.items.length}`;
      }
    } else if (tc.allow_fallback) {
      // allow_fallback passes if a generic match is in Top 3 OR 0 results trigger Create food / Quick add fallback.
      if (top3KeywordHit || res.items.length === 0) {
        passed = true;
      } else {
        missReason = `Returned ${res.items.length} results without generic match [${keywords.join(', ')}] in Top 3 (preventing clean fallback)`;
      }
    } else {
      if (res.items.length === 0) {
        unexpectedDeadEnds += 1;
        missReason = 'Dead end (0 results)';
      } else if (!top3KeywordHit) {
        missReason = `None of [${keywords.join(', ')}] found in Top 3 displayName/aliases`;
      } else if (tc.top1_not_recipe && res.items[0]!.trust_level === 'recipe') {
        missReason = `Top-1 was recipe ("${res.items[0]!.displayName ?? res.items[0]!.name}") instead of non-recipe plain food`;
      } else {
        passed = true;
      }
    }

    if (passed) {
      passedCount += 1;
      catStats.passed += 1;
    } else {
      misses.push({
        index: idx + 1,
        category: tc.category,
        query: tc.query,
        reason: missReason,
        top5: top5Formatted,
      });
    }
  });

  const tele = getSearchTelemetry();
  const total = raw.queries.length;
  const passPct = Math.round((passedCount / total) * 1000) / 10;

  const lines: string[] = [
    '# Held-Out Search Benchmark Report (105 Queries)',
    '',
    'Evaluated strictly via `scripts/import/eval-held-out.ts` using `_readme` pass rules (`docs/held-out-queries.json`).',
    '',
    '## Overall Summary',
    '',
    '| Metric | Measured Result | Target |',
    '|---|---|---|',
    `| **Overall Pass Rate** | **${passedCount}/${total} (${passPct}%)** | **>= 90.0%** |`,
    `| **Unexpected Dead Ends** | **${unexpectedDeadEnds}** | **0** |`,
    `| **Query Latency P50 / P95** | ${tele.p50Ms} ms / ${tele.p95Ms} ms | < 100 ms |`,
    '',
    '## Per-Category Pass Rates',
    '',
    '| Category | Passed | Total | Pass Rate |',
    '|---|---|---|---|',
    ...Object.entries(byCategory).map(([cat, st]) => {
      const pct = Math.round((st.passed / st.total) * 1000) / 10;
      return `| \`${cat}\` | ${st.passed} | ${st.total} | ${pct}% |`;
    }),
    '',
    `## All Misses (${misses.length}) With Top 5 Results`,
    '',
  ];

  if (misses.length === 0) {
    lines.push('- **0 misses** out of 105 queries.');
  } else {
    for (const m of misses) {
      const top5Text =
        m.top5.length === 0
          ? '(no results)'
          : m.top5.map((t, i) => `${i + 1}. "${t.name}" [${t.trust_level}]`).join('; ');
      lines.push(
        `- **#${m.index} [${m.category}] \`${m.query}\`** — ${m.reason}\n  Top 5: ${top5Text}`,
      );
    }
  }

  lines.push('');
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
  console.log(
    `Held-Out Eval: ${passedCount}/${total} (${passPct}%), DeadEnds=${unexpectedDeadEnds}, Misses=${misses.length}, P95=${tele.p95Ms}ms -> ${outPath}`,
  );
  console.log('\n--- Per-Category ---');
  for (const [cat, st] of Object.entries(byCategory)) {
    const pct = Math.round((st.passed / st.total) * 1000) / 10;
    console.log(`  ${cat}: ${st.passed}/${st.total} (${pct}%)`);
  }
}

main();
