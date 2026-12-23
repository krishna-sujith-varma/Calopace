/**
 * 100-Query Exercise Search Benchmark + Release Gate (>= 95% Top-3, 0 dead ends, P95 < 100ms).
 *
 * Usage: pnpm exec tsx scripts/import/run-exercise-benchmark.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { searchCuratedExercises } from '../../apps/mobile/src/lib/exerciseSearch';

interface BenchCase {
  category: string;
  query: string;
  expectAny?: string[];
  expectEmpty?: boolean;
}

const EXERCISE_BENCHMARK_100: BenchCase[] = [
  // Common compound & isolation (45)
  { category: 'compound', query: 'bench press', expectAny: ['bench press'] },
  { category: 'compound', query: 'incline dumbbell press', expectAny: ['incline dumbbell'] },
  { category: 'compound', query: 'incline barbell bench', expectAny: ['incline barbell'] },
  { category: 'compound', query: 'decline bench press', expectAny: ['decline'] },
  { category: 'compound', query: 'dumbbell bench press', expectAny: ['dumbbell bench press'] },
  { category: 'compound', query: 'squat', expectAny: ['squat'] },
  { category: 'compound', query: 'barbell back squat', expectAny: ['squat'] },
  { category: 'compound', query: 'front squat', expectAny: ['front squat'] },
  { category: 'compound', query: 'goblet squat', expectAny: ['goblet squat'] },
  { category: 'compound', query: 'hack squat', expectAny: ['hack squat'] },
  { category: 'compound', query: 'leg press', expectAny: ['leg press'] },
  {
    category: 'compound',
    query: 'bulgarian split squat',
    expectAny: ['bulgarian split squat', 'split squat'],
  },
  { category: 'compound', query: 'deadlift', expectAny: ['deadlift'] },
  { category: 'compound', query: 'sumo deadlift', expectAny: ['sumo deadlift'] },
  { category: 'compound', query: 'trap bar deadlift', expectAny: ['trap bar deadlift'] },
  { category: 'compound', query: 'romanian deadlift', expectAny: ['romanian deadlift'] },
  { category: 'compound', query: 'barbell row', expectAny: ['barbell row'] },
  { category: 'compound', query: 'dumbbell row', expectAny: ['dumbbell row'] },
  { category: 'compound', query: 'lat pulldown', expectAny: ['lat pulldown', 'pulldown'] },
  { category: 'compound', query: 'seated cable row', expectAny: ['seated cable row', 'cable row'] },
  { category: 'compound', query: 't bar row', expectAny: ['t-bar row'] },
  {
    category: 'compound',
    query: 'overhead press',
    expectAny: ['overhead', 'military', 'shoulder press'],
  },
  {
    category: 'compound',
    query: 'dumbbell shoulder press',
    expectAny: ['dumbbell shoulder press', 'seated dumbbell press'],
  },
  { category: 'compound', query: 'arnold press', expectAny: ['arnold press'] },
  { category: 'isolation', query: 'lateral raise', expectAny: ['lateral raise'] },
  { category: 'isolation', query: 'face pull', expectAny: ['face pull'] },
  { category: 'isolation', query: 'rear delt fly', expectAny: ['rear delt'] },
  { category: 'isolation', query: 'bicep curl', expectAny: ['curl'] },
  { category: 'isolation', query: 'barbell curl', expectAny: ['barbell', 'curl'] },
  { category: 'isolation', query: 'hammer curl', expectAny: ['hammer curl'] },
  { category: 'isolation', query: 'preacher curl', expectAny: ['preacher curl'] },
  { category: 'isolation', query: 'tricep pushdown', expectAny: ['pushdown'] },
  { category: 'isolation', query: 'rope pushdown', expectAny: ['pushdown'] },
  { category: 'isolation', query: 'skull crusher', expectAny: ['skull'] },
  { category: 'isolation', query: 'overhead tricep extension', expectAny: ['tricep', 'extension'] },
  { category: 'isolation', query: 'chest fly', expectAny: ['fly'] },
  { category: 'isolation', query: 'pec deck', expectAny: ['pec deck', 'butterfly'] },
  { category: 'isolation', query: 'leg extension', expectAny: ['leg extension'] },
  { category: 'isolation', query: 'leg curl', expectAny: ['leg curl'] },
  { category: 'isolation', query: 'hip thrust', expectAny: ['hip thrust'] },
  { category: 'isolation', query: 'calf raise', expectAny: ['calf raise'] },
  { category: 'isolation', query: 'seated calf raise', expectAny: ['seated calf'] },
  { category: 'isolation', query: 'shrug', expectAny: ['shrug'] },
  { category: 'isolation', query: 'upright row', expectAny: ['upright'] },
  { category: 'isolation', query: 'cable crunch', expectAny: ['crunch'] },

  // Abbreviations / shorthands (15)
  { category: 'shorthand', query: 'rdl', expectAny: ['romanian deadlift'] },
  {
    category: 'shorthand',
    query: 'ohp',
    expectAny: ['overhead', 'military press', 'shoulder press'],
  },
  { category: 'shorthand', query: 'bp', expectAny: ['bench press'] },
  { category: 'shorthand', query: 'db bench', expectAny: ['dumbbell bench press'] },
  { category: 'shorthand', query: 'bb row', expectAny: ['barbell row'] },
  { category: 'shorthand', query: 'db row', expectAny: ['dumbbell row'] },
  { category: 'shorthand', query: 'ez curl', expectAny: ['ez-bar', 'curl'] },
  { category: 'shorthand', query: 'bss', expectAny: ['bulgarian split squat'] },
  { category: 'shorthand', query: 'cgbp', expectAny: ['close-grip bench press'] },
  { category: 'shorthand', query: 'sldl', expectAny: ['stiff-legged', 'romanian deadlift'] },
  { category: 'shorthand', query: 'dl', expectAny: ['deadlift'] },
  { category: 'shorthand', query: 'kb swing', expectAny: ['kettlebell swing'] },
  { category: 'shorthand', query: 'hspu', expectAny: ['handstand push-up'] },
  { category: 'shorthand', query: 'incline db press', expectAny: ['incline dumbbell press'] },
  { category: 'shorthand', query: 'smith bench', expectAny: ['smith machine bench'] },

  // Bodyweight / Assisted / Timed (12)
  { category: 'bw_timed', query: 'pullup', expectAny: ['pull-up', 'pullup'] },
  { category: 'bw_timed', query: 'pullups', expectAny: ['pull-up', 'pullup'] },
  { category: 'bw_timed', query: 'chin up', expectAny: ['chin-up'] },
  { category: 'bw_timed', query: 'assisted pull up', expectAny: ['assisted pull-up'] },
  { category: 'bw_timed', query: 'push up', expectAny: ['push-up', 'pushup'] },
  { category: 'bw_timed', query: 'dips', expectAny: ['dip'] },
  { category: 'bw_timed', query: 'plank', expectAny: ['plank'] },
  { category: 'bw_timed', query: 'side plank', expectAny: ['side plank'] },
  { category: 'bw_timed', query: 'hanging leg raise', expectAny: ['hanging leg raise'] },
  { category: 'bw_timed', query: 'ab wheel', expectAny: ['ab roller'] },
  { category: 'bw_timed', query: 'walking lunge', expectAny: ['lunge'] },
  { category: 'bw_timed', query: 'farmers walk', expectAny: ['farmer'] },

  // Typos (10)
  { category: 'typo', query: 'benhc press', expectAny: ['bench press'] },
  { category: 'typo', query: 'deadlfit', expectAny: ['deadlift'] },
  { category: 'typo', query: 'sqaut', expectAny: ['squat'] },
  { category: 'typo', query: 'puldown', expectAny: ['pulldown'] },
  { category: 'typo', query: 'bicepp curl', expectAny: ['curl'] },
  { category: 'typo', query: 'latral raise', expectAny: ['lateral raise'] },
  { category: 'typo', query: 'romanan deadlift', expectAny: ['romanian deadlift'] },
  { category: 'typo', query: 'tricep pushdwon', expectAny: ['pushdown'] },
  { category: 'typo', query: 'shouldre press', expectAny: ['shoulder press', 'overhead'] },
  { category: 'typo', query: 'hammr curl', expectAny: ['hammer curl'] },

  // Muscle words (10)
  { category: 'muscle', query: 'chest', expectAny: ['bench', 'press', 'fly', 'chest', 'push'] },
  { category: 'muscle', query: 'back', expectAny: ['row', 'pulldown', 'pull', 'deadlift'] },
  { category: 'muscle', query: 'shoulders', expectAny: ['shoulder', 'press', 'raise', 'delt'] },
  { category: 'muscle', query: 'legs', expectAny: ['squat', 'leg', 'lunge', 'deadlift'] },
  { category: 'muscle', query: 'quads', expectAny: ['squat', 'leg press', 'leg extension'] },
  {
    category: 'muscle',
    query: 'hamstrings',
    expectAny: ['curl', 'deadlift', 'rdl', 'good morning'],
  },
  { category: 'muscle', query: 'glutes', expectAny: ['thrust', 'bridge', 'glute', 'squat'] },
  { category: 'muscle', query: 'biceps', expectAny: ['curl', 'chin'] },
  {
    category: 'muscle',
    query: 'triceps',
    expectAny: ['pushdown', 'dip', 'extension', 'skull', 'press'],
  },
  { category: 'muscle', query: 'abs', expectAny: ['crunch', 'plank', 'raise', 'ab'] },

  // Explicit cardio / stretching (5) & nonsense fallback (3)
  { category: 'cardio_stretch', query: 'treadmill running', expectAny: ['running', 'treadmill'] },
  { category: 'cardio_stretch', query: 'stationary bike', expectAny: ['bike', 'bicycling'] },
  { category: 'cardio_stretch', query: 'rowing machine', expectAny: ['rowing'] },
  { category: 'cardio_stretch', query: 'hamstring stretch', expectAny: ['hamstring', 'stretch'] },
  { category: 'cardio_stretch', query: 'jump rope', expectAny: ['jump rope'] },
  { category: 'nonsense', query: 'xyzqwerty movement', expectEmpty: true },
  { category: 'nonsense', query: 'flurbpress 9000', expectEmpty: true },
  { category: 'nonsense', query: 'zqxjkl mvt', expectEmpty: true },
];

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))]!;
}

export function runExerciseBenchmarkGate() {
  const latencies: number[] = [];
  let passed = 0;
  let deadEnds = 0;
  const misses: string[] = [];

  for (const c of EXERCISE_BENCHMARK_100) {
    const res = searchCuratedExercises(c.query);
    latencies.push(res.elapsedMs);
    const top3 = res.collapsedGroups.slice(0, 3).map((g) => g.primary);

    if (c.expectEmpty) {
      if (res.collapsedGroups.length === 0) passed += 1;
      else misses.push(`[${c.category}] "${c.query}" expected empty, got ${top3[0]?.displayName}`);
      continue;
    }

    if (res.collapsedGroups.length === 0) {
      deadEnds += 1;
      misses.push(`[${c.category}] "${c.query}" dead end (0 results)`);
      continue;
    }

    const expects = (c.expectAny ?? []).map((x) => x.toLowerCase());
    const hit = top3.some((ex) => {
      const hay = `${ex.displayName} ${ex.name} ${ex.aliases.join(' ')}`.toLowerCase();
      return expects.some((k) => hay.includes(k));
    });
    if (hit) {
      passed += 1;
    } else {
      misses.push(
        `[${c.category}] "${c.query}" missed [${expects.join(', ')}] — got: ${top3
          .map((t) => t.displayName)
          .join(', ')}`,
      );
    }
  }

  const sortedLat = [...latencies].sort((a, b) => a - b);
  const p50 = Math.round(percentile(sortedLat, 0.5) * 100) / 100;
  const p95 = Math.round(percentile(sortedLat, 0.95) * 100) / 100;
  const pct = Math.round((passed / EXERCISE_BENCHMARK_100.length) * 1000) / 10;

  const md = [
    '# Calopace Exercise Search Benchmark (100 Queries)',
    '',
    `- **Top-3 Pass Rate:** **${passed}/${EXERCISE_BENCHMARK_100.length} (${pct}%)** (Target >= 95%)`,
    `- **Unexpected Dead Ends:** **${deadEnds}** (Target = 0)`,
    `- **Latency P50 / P95:** **${p50} ms / ${p95} ms** (Target < 100 ms)`,
    '',
    '## Misses',
    ...(misses.length === 0 ? ['None!'] : misses.map((m) => `- ${m}`)),
    '',
  ].join('\n');

  const outPath = path.resolve('docs/EXERCISE_BENCHMARK.md');
  fs.writeFileSync(outPath, md, 'utf8');

  console.log(
    `✅ Exercise 100-Query Benchmark: Top-3 ${passed}/${EXERCISE_BENCHMARK_100.length} (${pct}%), DeadEnds=${deadEnds}, P50=${p50}ms, P95=${p95}ms, Misses=${misses.length} -> ${outPath}`,
  );
  if (misses.length > 0) {
    console.log('Misses:', misses);
  }
  const ok = pct >= 95 && deadEnds === 0 && p95 < 100;
  console.log(
    `CHECK: EXERCISE_BENCHMARK ${ok ? 'PASS' : 'FAIL'} | top3=${pct}% (>=95%) | deadEnds=${deadEnds} (==0) | p95=${p95}ms (<100ms)`,
  );
  if (!ok) process.exit(1);
}

if (require.main === module) {
  runExerciseBenchmarkGate();
}
