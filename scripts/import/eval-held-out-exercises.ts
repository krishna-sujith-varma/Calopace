/**
 * Evaluates docs/held-out-exercise-queries.json against searchCuratedExercises
 * strictly using the pass rules in _readme.
 *
 * Usage: pnpm exec tsx scripts/import/eval-held-out-exercises.ts [--out docs/HELD_OUT_EXERCISE_FIRST_RUN.md]
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { searchCuratedExercises } from '../../apps/mobile/src/lib/exerciseSearch';

interface HeldOutQuery {
  category: string;
  query: string;
  expect_any?: string[];
  allow_fallback?: boolean;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return sorted[idx]!;
}

export function runHeldOutExerciseEval(outPath?: string) {
  const raw = JSON.parse(
    fs.readFileSync(path.resolve('docs/held-out-exercise-queries.json'), 'utf8'),
  ) as { _readme: string; queries: HeldOutQuery[] };

  const latencies: number[] = [];
  const byCat: Record<string, { passed: number; total: number }> = {};
  const misses: Array<{
    index: number;
    category: string;
    query: string;
    reason: string;
    top5: string[];
  }> = [];

  let passedTotal = 0;
  let deadEnds = 0;

  raw.queries.forEach((q, idx) => {
    const cat = q.category;
    byCat[cat] ??= { passed: 0, total: 0 };
    byCat[cat]!.total += 1;

    const res = searchCuratedExercises(q.query);
    latencies.push(res.elapsedMs);

    const top3 = res.collapsedGroups.slice(0, 3).map((g) => g.primary);
    const top5Formatted = res.collapsedGroups
      .slice(0, 5)
      .map(
        (g, i) =>
          `${i + 1}. "${g.primary.displayName}" [${g.primary.category}/${g.primary.equipment}]`,
      );

    let pass = false;
    let failReason = '';

    if (cat === 'nonsense') {
      // nonsense: no results and Create exercise fallback offered
      if (res.collapsedGroups.length === 0) {
        pass = true;
      } else {
        failReason = `Expected 0 results for nonsense query, got ${res.collapsedGroups.length}`;
      }
    } else {
      const expects = (q.expect_any ?? []).map((k) => k.toLowerCase());
      const top3Match = top3.some((ex) => {
        const hay = `${ex.displayName} ${ex.name} ${ex.aliases.join(' ')}`.toLowerCase();
        return expects.some((kw) => hay.includes(kw));
      });

      if (top3Match) {
        pass = true;
      } else if (q.allow_fallback && res.collapsedGroups.length === 0) {
        pass = true;
      } else {
        if (res.collapsedGroups.length === 0 && !q.allow_fallback) {
          deadEnds += 1;
          failReason = `Unexpected 0 results (dead end) for expected [${expects.join(', ')}]`;
        } else {
          failReason = `Missing [${expects.join(', ')}] in Top 3 (${res.collapsedGroups.length} total groups)`;
        }
      }
    }

    if (pass) {
      passedTotal += 1;
      byCat[cat]!.passed += 1;
    } else {
      misses.push({
        index: idx + 1,
        category: cat,
        query: q.query,
        reason: failReason,
        top5: top5Formatted,
      });
    }
  });

  const sortedLat = [...latencies].sort((a, b) => a - b);
  const p50 = Math.round(percentile(sortedLat, 0.5) * 100) / 100;
  const p95 = Math.round(percentile(sortedLat, 0.95) * 100) / 100;
  const pct = Math.round((passedTotal / raw.queries.length) * 1000) / 10;

  const lines = [
    `# Held-Out Exercise Search Benchmark (${raw.queries.length} Queries)`,
    '',
    'Evaluated strictly via `scripts/import/eval-held-out-exercises.ts` against `docs/held-out-exercise-queries.json`.',
    '',
    '## Overall Summary',
    '',
    '| Metric | Result | Target |',
    '|---|---|---|',
    `| **Overall Pass Rate** | **${passedTotal}/${raw.queries.length} (${pct}%)** | **>= 92.0%** |`,
    `| **Unexpected Dead Ends** | **${deadEnds}** | **0** |`,
    `| **Latency P50 / P95** | ${p50} ms / ${p95} ms | < 100 ms |`,
    '',
    '## Per-Category Pass Rates',
    '',
    '| Category | Passed | Total | Pass Rate |',
    '|---|---|---|---|',
    ...Object.entries(byCat).map(
      ([cat, s]) =>
        `| \`${cat}\` | ${s.passed} | ${s.total} | ${Math.round((s.passed / s.total) * 1000) / 10}% |`,
    ),
    '',
    `## All Misses (${misses.length}) With Top 5 Results`,
    '',
    ...(misses.length === 0
      ? ['None!']
      : misses.map(
          (m) =>
            `- **#${m.index} [${m.category}] \`${m.query}\`** — ${m.reason}\n  Top 5: ${m.top5.length > 0 ? m.top5.join('; ') : '0 results (Create fallback only)'}`,
        )),
    '',
  ];

  if (outPath) {
    fs.writeFileSync(path.resolve(outPath), lines.join('\n'), 'utf8');
  }

  console.log(lines.join('\n'));
}

if (require.main === module) {
  const outIdx = process.argv.indexOf('--out');
  const outFile = outIdx !== -1 ? process.argv[outIdx + 1] : undefined;
  runHeldOutExerciseEval(outFile);
}
