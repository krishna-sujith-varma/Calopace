/**
 * Evaluates docs/everyday-foods-queries.json against the mobile catalog & search index.
 *
 * Pass criteria (from _readme):
 *   A query passes if ANY expect_any keyword (case-insensitive) appears in the
 *   display name or alias of one of the top 3 results AND that result has
 *   trust level 'verified' or 'recipe' (standard recipe, not a made-up estimate).
 *
 * Usage:
 *   pnpm exec tsx scripts/import/eval-everyday-foods.ts --write-gaps
 *   pnpm exec tsx scripts/import/eval-everyday-foods.ts --enforce
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { getSearchTelemetry, resetSearchTelemetry } from '../../apps/mobile/src/lib/searchIndex';
import { searchFoodsStructured, type CatalogFood } from '../../apps/mobile/src/lib/catalog';

interface EverydayQueryCase {
  category: string;
  query: string;
  expect_any: string[];
}

interface EverydayQueryFile {
  _readme?: string;
  queries: EverydayQueryCase[];
}

function getEffectiveTrustLevel(item: CatalogFood): string {
  if (item.trust_level) return item.trust_level;
  if (item.source === 'dish_template') return 'recipe';
  if (item.is_verified) return 'verified';
  return 'estimate';
}

function isTrustedForEveryday(item: CatalogFood): boolean {
  const lvl = getEffectiveTrustLevel(item);
  return lvl === 'verified' || lvl === 'recipe';
}

function itemMatchesAnyKeyword(item: CatalogFood, keywords: string[]): boolean {
  const haystack = [item.displayName ?? '', item.name, ...(item.aliases ?? [])]
    .join(' | ')
    .toLowerCase();
  return keywords.some((kw) => haystack.includes(kw.toLowerCase()));
}

function main() {
  const args = new Set(process.argv.slice(2));
  const writeGaps = args.has('--write-gaps');
  const writeReport = args.has('--write-report');
  const enforce = args.has('--enforce');

  const rootDir = path.resolve(__dirname, '..', '..');
  const queryPath = path.join(rootDir, 'docs', 'everyday-foods-queries.json');
  const raw = JSON.parse(fs.readFileSync(queryPath, 'utf8')) as EverydayQueryFile;
  const queries = raw.queries ?? [];

  resetSearchTelemetry();
  let totalPassed = 0;
  let deadEnds = 0;
  const byCategory: Record<string, { total: number; passed: number }> = {};
  const misses: Array<{
    category: string;
    query: string;
    expect_any: string[];
    top5: string[];
  }> = [];

  for (const tc of queries) {
    const res = searchFoodsStructured(tc.query);
    if (res.items.length === 0) deadEnds += 1;

    const top3 = res.items.slice(0, 3);
    const passed = top3.some(
      (item) => isTrustedForEveryday(item) && itemMatchesAnyKeyword(item, tc.expect_any),
    );

    const catStats = (byCategory[tc.category] ??= { total: 0, passed: 0 });
    catStats.total += 1;
    if (passed) {
      totalPassed += 1;
      catStats.passed += 1;
    } else {
      const top5 = res.items
        .slice(0, 5)
        .map((i) => `${i.displayName ?? i.name} [${getEffectiveTrustLevel(i)}]`);
      misses.push({
        category: tc.category,
        query: tc.query,
        expect_any: tc.expect_any,
        top5,
      });
    }
  }

  const tele = getSearchTelemetry();
  const overallPct =
    queries.length > 0 ? Math.round((totalPassed / queries.length) * 1000) / 10 : 0;
  const indianStats = byCategory['indian_everyday'] ?? { total: 0, passed: 0 };
  const indianPct =
    indianStats.total > 0 ? Math.round((indianStats.passed / indianStats.total) * 1000) / 10 : 0;

  console.log(
    `EVERYDAY_EVAL overall=${totalPassed}/${queries.length} (${overallPct}%) indian_everyday=${indianStats.passed}/${indianStats.total} (${indianPct}%) deadEnds=${deadEnds} p50=${tele.p50Ms}ms p95=${tele.p95Ms}ms`,
  );
  console.log('CATEGORY_BREAKDOWN:');
  for (const [cat, stats] of Object.entries(byCategory)) {
    const pct = Math.round((stats.passed / stats.total) * 1000) / 10;
    console.log(`  - ${cat}: ${stats.passed}/${stats.total} (${pct}%)`);
  }
  console.log(`MISSES (${misses.length}):`);
  for (const m of misses) {
    console.log(
      `  - [${m.category}] "${m.query}" (expect: ${m.expect_any.join(' | ')}) -> Top 5: ${
        m.top5.length > 0 ? m.top5.join(' ; ') : '(none)'
      }`,
    );
  }

  if (writeGaps) {
    const gapsLines: string[] = [
      '# Everyday Foods Coverage Gaps (First-Run Baseline)',
      '',
      'Generated via `pnpm exec tsx scripts/import/eval-everyday-foods.ts --write-gaps` BEFORE any G1 data, alias, or ranking edits.',
      '',
      '## First-Run Pass Rates by Category',
      '',
      `- **Overall:** ${totalPassed}/${queries.length} (${overallPct}%) — Target: >= 95.0%`,
      `- **Dead Ends (0 results):** ${deadEnds}`,
      `- **Latency (Host Node):** P50 ${tele.p50Ms} ms / P95 ${tele.p95Ms} ms`,
      '',
      '| Category | Passed | Total | Pass Rate |',
      '|---|---:|---:|---:|',
      ...Object.entries(byCategory).map(([cat, s]) => {
        const pct = Math.round((s.passed / s.total) * 1000) / 10;
        return `| \`${cat}\` | ${s.passed} | ${s.total} | ${pct}% |`;
      }),
      '',
      `## Every Miss (${misses.length}) & Top 5 Returned`,
      '',
      ...misses.map((m, idx) => {
        const top5Text =
          m.top5.length > 0 ? m.top5.map((t) => `\`${t}\``).join(', ') : '_0 results_';
        return `${idx + 1}. **[${m.category}]** \`${m.query}\` _(expect: ${m.expect_any.join(' | ')})_ -> Top 5: ${top5Text}`;
      }),
      '',
    ];
    fs.writeFileSync(path.join(rootDir, 'docs', 'COVERAGE_GAPS.md'), gapsLines.join('\n'), 'utf8');
  }

  if (writeReport) {
    const reportLines: string[] = [
      '# Everyday Foods Coverage Benchmark (After G1 Fixes)',
      '',
      `- **Overall:** ${totalPassed}/${queries.length} (${overallPct}%) (Target: >= 95.0%)`,
      `- **indian_everyday:** ${indianStats.passed}/${indianStats.total} (${indianPct}%) (Target: >= 95.0%)`,
      `- **Dead Ends:** ${deadEnds}`,
      `- **Latency (Host Node):** P50 ${tele.p50Ms} ms / P95 ${tele.p95Ms} ms (Load ${tele.firstLaunchLoadMs} ms)`,
      '',
      '| Category | Passed | Total | Pass Rate |',
      '|---|---:|---:|---:|',
      ...Object.entries(byCategory).map(([cat, s]) => {
        const pct = Math.round((s.passed / s.total) * 1000) / 10;
        return `| \`${cat}\` | ${s.passed} | ${s.total} | ${pct}% |`;
      }),
      '',
      misses.length === 0
        ? '## Misses\n\n- **0 misses** (100% pass rate).'
        : `## Remaining Misses (${misses.length})\n\n${misses
            .map(
              (m, i) =>
                `${i + 1}. **[${m.category}]** \`${m.query}\` -> Top 5: ${
                  m.top5.length > 0 ? m.top5.join(' ; ') : '(0 results)'
                }`,
            )
            .join('\n')}`,
      '',
    ];
    fs.writeFileSync(
      path.join(rootDir, 'docs', 'EVERYDAY_FOODS_BENCHMARK.md'),
      reportLines.join('\n'),
      'utf8',
    );
  }

  if (enforce) {
    if (overallPct < 95.0 || indianPct < 95.0) {
      console.error(
        `FAIL: Everyday foods targets not met (overall=${overallPct}%, indian_everyday=${indianPct}%, target>=95.0%).`,
      );
      process.exit(1);
    }
  }
}

main();
