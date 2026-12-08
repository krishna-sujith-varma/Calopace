# Held-Out Search Benchmark Report (105 Queries)

Evaluated strictly via `scripts/import/eval-held-out.ts` using `_readme` pass rules (`docs/held-out-queries.json`).

## Overall Summary

| Metric                      | Measured Result    | Target       |
| --------------------------- | ------------------ | ------------ |
| **Overall Pass Rate**       | **92/105 (87.6%)** | **>= 90.0%** |
| **Unexpected Dead Ends**    | **8**              | **0**        |
| **Query Latency P50 / P95** | 3.2 ms / 9.21 ms   | < 100 ms     |

## Per-Category Pass Rates

| Category              | Passed | Total | Pass Rate |
| --------------------- | ------ | ----- | --------- |
| `plain_ingredient`    | 25     | 25    | 100%      |
| `dish`                | 38     | 42    | 90.5%     |
| `typo`                | 9      | 10    | 90%       |
| `regional_synonym`    | 6      | 10    | 60%       |
| `sentence`            | 6      | 8     | 75%       |
| `brand_or_restaurant` | 5      | 7     | 71.4%     |
| `nonsense`            | 3      | 3     | 100%      |

## All Misses (13) With Top 5 Results

- **#29 [dish] `sushi`** — None of [sushi, roll] found in Top 3 displayName/aliases
  Top 5: 1. "Canned Tuna in Water" [verified]; 2. "Atlantic Salmon (Cooked)" [verified]; 3. "Salmon (sockeye, canned) • Cooked" [verified]; 4. "Salmon nuggets (breaded, frozen) • Cooked" [verified]; 5. "Salmon nuggets (cooked as purchased, unheated)" [verified]
- **#40 [dish] `pho`** — None of [pho, noodle] found in Top 3 displayName/aliases
  Top 5: 1. "Beverages (Cocoa mix, low calorie)" [verified]; 2. "Gelatin desserts (dry mix, reduced calorie)" [verified]
- **#58 [dish] `moussaka`** — Dead end (0 results)
  Top 5: (no results)
- **#59 [dish] `paella`** — Dead end (0 results)
  Top 5: (no results)
- **#77 [typo] `samossa`** — Dead end (0 results)
  Top 5: (no results)
- **#79 [regional_synonym] `courgette`** — Dead end (0 results)
  Top 5: (no results)
- **#81 [regional_synonym] `capsicum`** — Dead end (0 results)
  Top 5: (no results)
- **#83 [regional_synonym] `rocket`** — Dead end (0 results)
  Top 5: (no results)
- **#86 [regional_synonym] `crisps`** — None of [chips] found in Top 3 displayName/aliases
  Top 5: 1. "KFC (Fried Chicken, EXTRA CRISPY)" [verified]; 2. "KFC (Fried Chicken, EXTRA CRISPY)" [verified]; 3. "KFC (Fried Chicken, EXTRA CRISPY)" [verified]; 4. "KFC (Fried Chicken, EXTRA CRISPY)" [verified]; 5. "KFC (Fried Chicken, EXTRA CRISPY)" [verified]
- **#89 [sentence] `chicken salad with olive oil`** — Dead end (0 results)
  Top 5: (no results)
- **#95 [sentence] `tea with milk and sugar`** — Dead end (0 results)
  Top 5: (no results)
- **#96 [brand_or_restaurant] `big mac`** — Returned 2 results without generic match [burger, hamburger] in Top 3 (preventing clean fallback)
  Top 5: 1. "McDONALD'S (BIG MAC)" [verified]; 2. "McDONALD'S (BIG MAC (without Big Mac Sauce))" [verified]
- **#100 [brand_or_restaurant] `snickers bar`** — Returned 9 results without generic match [chocolate, candy] in Top 3 (preventing clean fallback)
  Top 5: 1. "Candies (MARS SNACKFOOD US, SNICKERS Bar)" [verified]; 2. "Candies (MARS SNACKFOOD US, SNICKERS MUNCH bar)" [verified]; 3. "Candies (MARS SNACKFOOD US, SNICKERS Almond bar)" [verified]; 4. "Formulated bar (MARS SNACKFOOD US, SNICKERS MARATHON Chewy Chocolate Peanut Bar)" [verified]; 5. "Formulated bar (MARS SNACKFOOD US, SNICKERS MARATHON Double Chocolate Nut Bar)" [verified]
