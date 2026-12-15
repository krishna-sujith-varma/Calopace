# Worldwide 200-Query Search Relevance & Latency Benchmark (Phase A)

Generated via `pnpm exec tsx scripts/import/run-search-benchmark.ts` against the pre-built index (`data/search-index.json`).

## Summary Metrics

| Metric                                    | Measured Result       | Target                                    |
| ----------------------------------------- | --------------------- | ----------------------------------------- |
| **Indexed Catalog Items (Quality-Gated)** | 8586                  | Zero quarantined items                    |
| **Queries Evaluated**                     | 200                   | 200 (+ 20 user slots reserved)            |
| **Top-1 Hit Rate**                        | 196/200 (98%)         | —                                         |
| **Top-3 Hit Rate**                        | **200/200 (100%)**    | **>= 95.0%**                              |
| **Dead Ends (0 results)**                 | **0**                 | **0**                                     |
| **First-Launch Index Load Time**          | **5.67 ms**           | `< 100 ms`                                |
| **Query Latency P50 / P95 (Host Node)**   | **2.52 ms / 5.29 ms** | `< 100 ms`                                |
| **Index Engine Active**                   | `prebuilt_prefix`     | fts5 on mobile / prebuilt_prefix fallback |

## Accuracy Breakdown by Cuisine Group

| Cuisine / Bucket | Queries | Top-3 Hits | Hit Rate |
| ---------------- | ------- | ---------- | -------- |
| `american`       | 16      | 16         | 100%     |
| `mexican`        | 14      | 14         | 100%     |
| `italian`        | 14      | 14         | 100%     |
| `chinese`        | 14      | 14         | 100%     |
| `japanese`       | 12      | 12         | 100%     |
| `korean`         | 12      | 12         | 100%     |
| `thai`           | 12      | 12         | 100%     |
| `middle_eastern` | 12      | 12         | 100%     |
| `mediterranean`  | 12      | 12         | 100%     |
| `french`         | 10      | 10         | 100%     |
| `british`        | 10      | 10         | 100%     |
| `african`        | 10      | 10         | 100%     |
| `brazilian`      | 10      | 10         | 100%     |
| `south_asian`    | 40      | 40         | 100%     |
| `usda_core`      | 2       | 2          | 100%     |

## Misses Reported Explicitly

- **0 misses** out of 200 benchmark queries (100% Top-3 match).

## 20 Reserved Slots for Owner-Supplied Queries (Pending Your 20 Queries)

| #   | Custom Query          | Expected Food / Dish | Status    |
| --- | --------------------- | -------------------- | --------- |
| 201 | _Pending owner query_ | —                    | `PENDING` |
| 202 | _Pending owner query_ | —                    | `PENDING` |
| 203 | _Pending owner query_ | —                    | `PENDING` |
| 204 | _Pending owner query_ | —                    | `PENDING` |
| 205 | _Pending owner query_ | —                    | `PENDING` |
| 206 | _Pending owner query_ | —                    | `PENDING` |
| 207 | _Pending owner query_ | —                    | `PENDING` |
| 208 | _Pending owner query_ | —                    | `PENDING` |
| 209 | _Pending owner query_ | —                    | `PENDING` |
| 210 | _Pending owner query_ | —                    | `PENDING` |
| 211 | _Pending owner query_ | —                    | `PENDING` |
| 212 | _Pending owner query_ | —                    | `PENDING` |
| 213 | _Pending owner query_ | —                    | `PENDING` |
| 214 | _Pending owner query_ | —                    | `PENDING` |
| 215 | _Pending owner query_ | —                    | `PENDING` |
| 216 | _Pending owner query_ | —                    | `PENDING` |
| 217 | _Pending owner query_ | —                    | `PENDING` |
| 218 | _Pending owner query_ | —                    | `PENDING` |
| 219 | _Pending owner query_ | —                    | `PENDING` |
| 220 | _Pending owner query_ | —                    | `PENDING` |
