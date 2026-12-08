# Everyday Foods Coverage Gaps (First-Run Baseline)

Generated via `pnpm exec tsx scripts/import/eval-everyday-foods.ts --write-gaps` BEFORE any G1 data, alias, or ranking edits.

## First-Run Pass Rates by Category

- **Overall:** 132/154 (85.7%) — Target: >= 95.0%
- **Dead Ends (0 results):** 15
- **Latency (Host Node):** P50 2.33 ms / P95 4.91 ms

| Category          | Passed | Total | Pass Rate |
| ----------------- | -----: | ----: | --------: |
| `indian_everyday` |     71 |    89 |     79.8% |
| `global_everyday` |     61 |    65 |     93.8% |

## Every Miss (22) & Top 5 Returned

1. **[indian_everyday]** `puri bhaji` _(expect: puri)_ -> Top 5: _0 results_
2. **[indian_everyday]** `bread omelette` _(expect: omelet | omelette)_ -> Top 5: `Bread (egg, toasted) [verified]`, `Bread (egg) [verified]`, `Bread (cornbread, dry mix) • Cooked [verified]`
3. **[indian_everyday]** `pakora` _(expect: pakora | bhajji | fritter)_ -> Top 5: _0 results_
4. **[indian_everyday]** `vada pav` _(expect: vada pav | vada)_ -> Top 5: _0 results_
5. **[indian_everyday]** `pav bhaji` _(expect: pav bhaji | pav)_ -> Top 5: _0 results_
6. **[indian_everyday]** `bhel puri` _(expect: bhel)_ -> Top 5: _0 results_
7. **[indian_everyday]** `chai` _(expect: tea)_ -> Top 5: `SILK Chai (soymilk) [verified]`, `Fast Food (Pizza Chain, 14" pizza) [verified]`, `Fast Food (Pizza Chain, 14" pizza) [verified]`, `Fast Food (Pizza Chain, 14" pizza) [verified]`, `Fast Food (Pizza Chain, 14" pizza) [verified]`
8. **[indian_everyday]** `tea with milk` _(expect: tea)_ -> Top 5: _0 results_
9. **[indian_everyday]** `filter coffee` _(expect: coffee)_ -> Top 5: _0 results_
10. **[indian_everyday]** `gulab jamun` _(expect: gulab)_ -> Top 5: _0 results_
11. **[indian_everyday]** `rasgulla` _(expect: rasgulla | rasagulla | rosogolla)_ -> Top 5: _0 results_
12. **[indian_everyday]** `jalebi` _(expect: jalebi)_ -> Top 5: _0 results_
13. **[indian_everyday]** `roasted chana` _(expect: chana | chickpea)_ -> Top 5: `Roast Chicken, Quinoa & Tahini Bowl [recipe]`, `West African Jollof Rice & Roast Chicken [recipe]`, `Roast Chicken, Boiled Potatoes & Green Peas [recipe]`
14. **[indian_everyday]** `makhana` _(expect: makhana | fox nut | lotus)_ -> Top 5: `Paneer Butter Masala (Home-Style) [recipe]`, `Dal Makhani (Home-Style Black Lentils) [recipe]`, `Punjabi Dal Makhani (Slow Creamed Lentils) [recipe]`, `Butter Chicken / Murgh Makhani (Home-Style) [recipe]`
15. **[indian_everyday]** `maggi noodles` _(expect: noodle | maggi)_ -> Top 5: _0 results_
16. **[indian_everyday]** `ragi roti` _(expect: ragi | finger millet)_ -> Top 5: `Beef Bolognese Pasta [recipe]`
17. **[indian_everyday]** `fish fry` _(expect: fish)_ -> Top 5: _0 results_
18. **[indian_everyday]** `kadhi` _(expect: kadhi | curry)_ -> Top 5: `Kadai Paneer (Home-Style) [recipe]`, `Kadai Chicken (Home-Style) [recipe]`
19. **[global_everyday]** `black coffee` _(expect: coffee)_ -> Top 5: _0 results_
20. **[global_everyday]** `sushi roll` _(expect: sushi)_ -> Top 5: _0 results_
21. **[global_everyday]** `bagel with cream cheese` _(expect: bagel)_ -> Top 5: `Cheese spread (cream cheese base) [verified]`, `Cream cheese [verified]`, `Cream cheese (low fat) [verified]`, `Cream cheese (fat free) [verified]`, `Cream cheese (full fat, block) [verified]`
22. **[global_everyday]** `jam on toast` _(expect: jam | toast)_ -> Top 5: _0 results_
