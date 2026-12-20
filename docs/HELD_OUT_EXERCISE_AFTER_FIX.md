# Held-Out Exercise Search Benchmark (68 Queries)

Evaluated strictly via `scripts/import/eval-held-out-exercises.ts` against `docs/held-out-exercise-queries.json`.

## Overall Summary

| Metric                   | Result           | Target       |
| ------------------------ | ---------------- | ------------ |
| **Overall Pass Rate**    | **68/68 (100%)** | **>= 92.0%** |
| **Unexpected Dead Ends** | **0**            | **0**        |
| **Latency P50 / P95**    | 1.78 ms / 3.5 ms | < 100 ms     |

## Per-Category Pass Rates

| Category             | Passed | Total | Pass Rate |
| -------------------- | ------ | ----- | --------- |
| `common`             | 40     | 40    | 100%      |
| `typo_or_shorthand`  | 10     | 10    | 100%      |
| `muscle_word`        | 8      | 8     | 100%      |
| `cardio_or_activity` | 8      | 8     | 100%      |
| `nonsense`           | 2      | 2     | 100%      |

## All Misses (0) With Top 5 Results

None!
