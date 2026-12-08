# Held-Out Exercise Search Benchmark (68 Queries)

Evaluated strictly via `scripts/import/eval-held-out-exercises.ts` against `docs/held-out-exercise-queries.json`.

## Overall Summary

| Metric                   | Result            | Target       |
| ------------------------ | ----------------- | ------------ |
| **Overall Pass Rate**    | **65/68 (95.6%)** | **>= 92.0%** |
| **Unexpected Dead Ends** | **1**             | **0**        |
| **Latency P50 / P95**    | 1.59 ms / 3.03 ms | < 100 ms     |

## Per-Category Pass Rates

| Category             | Passed | Total | Pass Rate |
| -------------------- | ------ | ----- | --------- |
| `common`             | 39     | 40    | 97.5%     |
| `typo_or_shorthand`  | 9      | 10    | 90%       |
| `muscle_word`        | 7      | 8     | 87.5%     |
| `cardio_or_activity` | 8      | 8     | 100%      |
| `nonsense`           | 2      | 2     | 100%      |

## All Misses (3) With Top 5 Results

- **#33 [common] `burpees`** — Unexpected 0 results (dead end) for expected [burpee]
  Top 5: 0 results (Create fallback only)
- **#42 [typo_or_shorthand] `deadlfit`** — Missing [deadlift] in Top 3 (2 total groups)
  Top 5: 1. "Dead Bug" [strength/body only]; 2. "Kettlebell Dead Clean" [strength/kettlebells]
- **#52 [muscle_word] `back`** — Missing [row, pull, lat] in Top 3 (106 total groups)
  Top 5: 1. "Back Extension" [strength/other]; 2. "Barbell Back Squat" [strength/barbell]; 3. "Back Flyes - With Bands" [strength/bands]; 4. "Backward Drag" [strongman/other]; 5. "Backward Medicine Ball Throw" [plyometrics/medicine ball]
