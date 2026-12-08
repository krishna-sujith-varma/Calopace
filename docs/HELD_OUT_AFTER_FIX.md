# Held-Out Search Benchmark Report (105 Queries)

Evaluated strictly via `scripts/import/eval-held-out.ts` using `_readme` pass rules (`docs/held-out-queries.json`).

## Overall Summary

| Metric                      | Measured Result     | Target       |
| --------------------------- | ------------------- | ------------ |
| **Overall Pass Rate**       | **103/105 (98.1%)** | **>= 90.0%** |
| **Unexpected Dead Ends**    | **0**               | **0**        |
| **Query Latency P50 / P95** | 2.88 ms / 7.01 ms   | < 100 ms     |

## Per-Category Pass Rates

| Category              | Passed | Total | Pass Rate |
| --------------------- | ------ | ----- | --------- |
| `plain_ingredient`    | 25     | 25    | 100%      |
| `dish`                | 42     | 42    | 100%      |
| `typo`                | 10     | 10    | 100%      |
| `regional_synonym`    | 10     | 10    | 100%      |
| `sentence`            | 8      | 8     | 100%      |
| `brand_or_restaurant` | 5      | 7     | 71.4%     |
| `nonsense`            | 3      | 3     | 100%      |

## All Misses (2) With Top 5 Results

- **#96 [brand_or_restaurant] `big mac`** — Returned 2 results without generic match [burger, hamburger] in Top 3 (preventing clean fallback)
  Top 5: 1. "McDONALD'S (BIG MAC)" [verified]; 2. "McDONALD'S (BIG MAC, without Big Mac Sauce)" [verified]
- **#100 [brand_or_restaurant] `snickers bar`** — Returned 9 results without generic match [chocolate, candy] in Top 3 (preventing clean fallback)
  Top 5: 1. "Candies (MARS SNACKFOOD US, SNICKERS Bar)" [verified]; 2. "Candies (MARS SNACKFOOD US, SNICKERS MUNCH bar)" [verified]; 3. "Candies (MARS SNACKFOOD US, SNICKERS Almond bar)" [verified]; 4. "Formulated bar (MARS SNACKFOOD US, SNICKERS MARATHON Chewy Chocolate Peanut Bar)" [verified]; 5. "Formulated bar (MARS SNACKFOOD US, SNICKERS MARATHON Double Chocolate Nut Bar)" [verified]
