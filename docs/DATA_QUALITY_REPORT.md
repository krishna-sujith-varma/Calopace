# Calopace Food Data Quality & Quarantine Report (Phase A)

Generated automatically by `scripts/import/build-search-index.ts` via `@calopace/engine` `evaluateFoodQualityGate`.

## Summary Metrics

| Metric                                                     | Value         |
| ---------------------------------------------------------- | ------------- |
| **USDA Verified Candidates Inspected**                     | 8038          |
| **Calopace Standard Dish Recipes Inspected**               | 314           |
| **Duplicates Merged**                                      | 0             |
| **Quarantined / Hidden Items (Failed Gate)**               | **61**        |
| **Searchable & Loggable Catalog Total**                    | **8291**      |
| **Common Foods Tier (`~1,000` target)**                    | **1182**      |
| **Friendly Display Overrides (Manual Top 500)**            | 500           |
| **Pre-Built Search Index Size (`data/search-index.json`)** | 2409368 bytes |

### Gate Rules Applied

1. `0 <= kcal <= 920` per 100g; `0 <= protein, carbs, fat, fiber <= 100g`; `protein + carbs + fat + alcohol <= 106g`.
2. Atwater check: `4P + 4C + 9F + 7A` (with dietary fiber energy adjustment `0-2 kcal/g` vs digestible carbs) within `15%` of stated kcal (or `<= 8 kcal` abs delta on `< 40 kcal/100g` foods).
3. Mandatory valid `cooking_state` (`cooked | raw | as_is`).
4. Strict exclusion of INDB, UK CoFID API, and NCCDB.

### Failure Reason Breakdown

- `atwater_mismatch`: **53**
- `non_finite_or_negative_nutrient`: **8**

## Complete List of Hidden / Quarantined Records

| FDC ID  | Source | Name                                                                                                | Stated kcal | 4P+4C+9F kcal | P / C / F / Fiber (per 100g) | Failure Reason                                    |
| ------- | ------ | --------------------------------------------------------------------------------------------------- | ----------- | ------------- | ---------------------------- | ------------------------------------------------- |
| 168391  | usda   | Balsam-pear (bitter gourd), leafy tips, raw                                                         | 30          | 41            | 5.3 / 3.29 / 0.69 / 0        | `atwater_mismatch:stated=30,atwater=41,err=26%`   |
| 169315  | usda   | Beans, kidney, mature seeds, sprouted, cooked, boiled, drained, with salt                           | 33          | 43            | 4.83 / 4.72 / 0.58 / 0       | `atwater_mismatch:stated=33,atwater=43,err=24%`   |
| 168395  | usda   | Beans, kidney, mature seeds, sprouted, cooked, boiled, drained, without salt                        | 33          | 43            | 4.83 / 4.72 / 0.58 / 0       | `atwater_mismatch:stated=33,atwater=43,err=24%`   |
| 169213  | usda   | Beans, kidney, mature seeds, sprouted, raw                                                          | 29          | 38            | 4.2 / 4.1 / 0.5 / 0          | `atwater_mismatch:stated=29,atwater=38,err=23%`   |
| 168500  | usda   | Beans, navy, mature seeds, sprouted, cooked, boiled, drained, with salt                             | 78          | 96            | 7.07 / 15 / 0.81 / 0         | `atwater_mismatch:stated=78,atwater=96,err=18%`   |
| 169140  | usda   | Beans, navy, mature seeds, sprouted, cooked, boiled, drained, without salt                          | 78          | 96            | 7.07 / 15 / 0.81 / 0         | `atwater_mismatch:stated=78,atwater=96,err=18%`   |
| 169139  | usda   | Beans, navy, mature seeds, sprouted, raw                                                            | 67          | 83            | 6.15 / 13 / 0.7 / 0          | `atwater_mismatch:stated=67,atwater=83,err=19%`   |
| 170086  | usda   | Beans, pinto, mature seeds, sprouted, raw                                                           | 62          | 76            | 5.25 / 11.6 / 0.9 / 0        | `atwater_mismatch:stated=62,atwater=76,err=18%`   |
| 167681  | usda   | Beverages, fruit-flavored drink, dry powdered mix, low calorie, with aspartame                      | 218         | 352           | 0.45 / 87.4 / 0.04 / 0.1     | `atwater_mismatch:stated=218,atwater=352,err=38%` |
| 167707  | usda   | Beverages, fruit-flavored drink, powder, with high vitamin C with other added vitamins, low calorie | 227         | 366           | 0.25 / 91 / 0.16 / 2.2       | `atwater_mismatch:stated=227,atwater=366,err=36%` |
| 173237  | usda   | Beverages, Orange-flavor drink, breakfast type, low calorie, powder                                 | 217         | 358           | 3.6 / 85.9 / 0 / 3.8         | `atwater_mismatch:stated=217,atwater=358,err=35%` |
| 2727571 | usda   | Bison, ground, raw                                                                                  | 159         | 159           | 19.9 / -0.15 / 8.88 / 0      | `non_finite_or_negative_nutrient`                 |
| 169331  | usda   | Broccoli, stalks, raw                                                                               | 28          | 36            | 2.98 / 5.24 / 0.35 / 0       | `atwater_mismatch:stated=28,atwater=36,err=22%`   |
| 169882  | usda   | Chewing gum, sugarless                                                                              | 268         | 383           | 0 / 94.8 / 0.4 / 2.4         | `atwater_mismatch:stated=268,atwater=383,err=28%` |
| 173858  | usda   | Chicken spread                                                                                      | 158         | 247           | 18 / 4.05 / 17.6 / 0.3       | `atwater_mismatch:stated=158,atwater=247,err=35%` |
| 2727569 | usda   | Chicken, breast, meat and skin, raw                                                                 | 127         | 127           | 21.4 / -0.43 / 4.78 / 0      | `non_finite_or_negative_nutrient`                 |
| 2727566 | usda   | Chicken, drumstick, meat and skin, raw                                                              | 125         | 125           | 18.4 / -0.47 / 5.94 / 0      | `non_finite_or_negative_nutrient`                 |
| 2727567 | usda   | Chicken, thigh, meat and skin, raw                                                                  | 188         | 188           | 17.1 / -0.17 / 13.4 / 0      | `non_finite_or_negative_nutrient`                 |
| 2727568 | usda   | Chicken, wing, meat and skin, raw                                                                   | 168         | 167           | 18.4 / -0.46 / 10.6 / 0      | `non_finite_or_negative_nutrient`                 |
| 169594  | usda   | Cocoa, dry powder, unsweetened, processed with alkali                                               | 220         | 424           | 18.1 / 58.3 / 13.1 / 29.8    | `atwater_mismatch:stated=220,atwater=424,err=20%` |
| 168529  | usda   | Cowpeas, leafy tips, cooked, boiled, drained, with salt                                             | 22          | 31            | 4.67 / 2.8 / 0.1 / 0         | `atwater_mismatch:stated=22,atwater=31,err=28%`   |
| 168406  | usda   | Cowpeas, leafy tips, cooked, boiled, drained, without salt                                          | 22          | 31            | 4.67 / 2.8 / 0.1 / 0         | `atwater_mismatch:stated=22,atwater=31,err=28%`   |
| 169224  | usda   | Cowpeas, leafy tips, raw                                                                            | 29          | 38            | 4.1 / 4.82 / 0.25 / 0        | `atwater_mismatch:stated=29,atwater=38,err=24%`   |
| 168584  | usda   | Fiddlehead ferns, frozen, unprepared                                                                | 34          | 43            | 4.31 / 5.74 / 0.35 / 0       | `atwater_mismatch:stated=34,atwater=43,err=22%`   |
| 169405  | usda   | Fiddlehead ferns, raw                                                                               | 34          | 44            | 4.55 / 5.54 / 0.4 / 0        | `atwater_mismatch:stated=34,atwater=44,err=23%`   |
| 169597  | usda   | Gelatin desserts, dry mix, reduced calorie, with aspartame                                          | 198         | 384           | 15.7 / 80.2 / 0 / 0.1        | `atwater_mismatch:stated=198,atwater=384,err=48%` |
| 169058  | usda   | Jams and preserves, no sugar (with sodium saccharin), any flavor                                    | 132         | 217           | 0.3 / 53.4 / 0.3 / 2.5       | `atwater_mismatch:stated=132,atwater=217,err=35%` |
| 168419  | usda   | Jute, potherb, raw                                                                                  | 34          | 44            | 4.65 / 5.8 / 0.25 / 0        | `atwater_mismatch:stated=34,atwater=44,err=23%`   |
| 2727570 | usda   | Lamb, ground, raw                                                                                   | 237         | 236           | 17.5 / -0.25 / 18.6 / 0      | `non_finite_or_negative_nutrient`                 |
| 172803  | usda   | Leavening agents, baking powder, double-acting, sodium aluminum sulfate                             | 53          | 111           | 0 / 27.7 / 0 / 0.2           | `atwater_mismatch:stated=53,atwater=111,err=51%`  |
| 172804  | usda   | Leavening agents, baking powder, double-acting, straight phosphate                                  | 51          | 97            | 0.1 / 24.1 / 0 / 0.2         | `atwater_mismatch:stated=51,atwater=97,err=47%`   |
| 172805  | usda   | Leavening agents, baking powder, low-sodium                                                         | 97          | 192           | 0.1 / 46.9 / 0.4 / 2.2       | `atwater_mismatch:stated=97,atwater=192,err=45%`  |
| 168551  | usda   | Lentils, sprouted, cooked, stir-fried, with salt                                                    | 101         | 124           | 8.8 / 21.2 / 0.45 / 0        | `atwater_mismatch:stated=101,atwater=124,err=19%` |
| 168428  | usda   | Lentils, sprouted, cooked, stir-fried, without salt                                                 | 101         | 124           | 8.8 / 21.2 / 0.45 / 0        | `atwater_mismatch:stated=101,atwater=124,err=19%` |
| 168427  | usda   | Lentils, sprouted, raw                                                                              | 106         | 129           | 8.96 / 22.1 / 0.55 / 0       | `atwater_mismatch:stated=106,atwater=129,err=18%` |
| 168156  | usda   | Lime juice, raw                                                                                     | 25          | 36            | 0.42 / 8.42 / 0.07 / 0.4     | `atwater_mismatch:stated=25,atwater=36,err=26%`   |
| 168873  | usda   | Oat bran, cooked                                                                                    | 40          | 66            | 3.21 / 11.4 / 0.86 / 2.6     | `atwater_mismatch:stated=40,atwater=66,err=24%`   |
| 168872  | usda   | Oat bran, raw                                                                                       | 246         | 397           | 17.3 / 66.2 / 7.03 / 15.4    | `atwater_mismatch:stated=246,atwater=397,err=23%` |
| 171426  | usda   | Oil, soybean lecithin                                                                               | 763         | 900           | 0 / 0 / 100 / 0              | `atwater_mismatch:stated=763,atwater=900,err=15%` |
| 170422  | usda   | Peas, mature seeds, sprouted, raw                                                                   | 124         | 150           | 8.8 / 27.1 / 0.68 / 0        | `atwater_mismatch:stated=124,atwater=150,err=17%` |
| 2727576 | usda   | Pork, belly, with skin, raw                                                                         | 380         | 380           | 15.2 / -0.7 / 35.8 / 0       | `non_finite_or_negative_nutrient`                 |
| 2727575 | usda   | Pork, chop, center cut, raw                                                                         | 138         | 138           | 22.8 / -0.56 / 5.48 / 0      | `non_finite_or_negative_nutrient`                 |
| 170095  | usda   | Radish seeds, sprouted, raw                                                                         | 43          | 52            | 3.81 / 3.6 / 2.53 / 0        | `atwater_mismatch:stated=43,atwater=52,err=18%`   |
| 172243  | usda   | Seasoning mix, dry, taco, original                                                                  | 322         | 250           | 4.5 / 58 / 0 / 13.3          | `atwater_mismatch:stated=322,atwater=250,err=22%` |
| 168458  | usda   | Seaweed, laver, raw                                                                                 | 35          | 46            | 5.81 / 5.11 / 0.28 / 0.3     | `atwater_mismatch:stated=35,atwater=46,err=22%`   |
| 170495  | usda   | Seaweed, spirulina, dried                                                                           | 290         | 395           | 57.5 / 23.9 / 7.72 / 3.6     | `atwater_mismatch:stated=290,atwater=395,err=23%` |
| 170091  | usda   | Seaweed, spirulina, raw                                                                             | 26          | 37            | 5.92 / 2.42 / 0.39 / 0.4     | `atwater_mismatch:stated=26,atwater=37,err=25%`   |
| 168460  | usda   | Soybeans, mature seeds, sprouted, cooked, steamed                                                   | 81          | 100           | 8.47 / 6.53 / 4.45 / 0.8     | `atwater_mismatch:stated=81,atwater=100,err=16%`  |
| 169369  | usda   | Soybeans, mature seeds, sprouted, cooked, steamed, with salt                                        | 81          | 100           | 8.47 / 6.53 / 4.45 / 0.8     | `atwater_mismatch:stated=81,atwater=100,err=16%`  |
| 168461  | usda   | Soybeans, mature seeds, sprouted, cooked, stir-fried                                                | 125         | 154           | 13.1 / 9.4 / 7.1 / 0.8       | `atwater_mismatch:stated=125,atwater=154,err=17%` |
| 169370  | usda   | Soybeans, mature seeds, sprouted, cooked, stir-fried, with salt                                     | 125         | 154           | 13.1 / 9.4 / 7.1 / 0.8       | `atwater_mismatch:stated=125,atwater=154,err=17%` |
| 169284  | usda   | Soybeans, mature seeds, sprouted, raw                                                               | 122         | 151           | 13.1 / 9.57 / 6.7 / 1.1      | `atwater_mismatch:stated=122,atwater=151,err=16%` |
| 170679  | usda   | Sweetener, herbal extract powder from Stevia leaf                                                   | 0           | 400           | 0 / 100 / 0 / 0              | `atwater_mismatch:stated=0,atwater=400,err=100%`  |
| 170677  | usda   | Syrups, chocolate, HERSHEY'S Sugar free, Genuine Chocolate Flavored, Lite Syrup                     | 43          | 87            | 2.87 / 14.2 / 2.03 / 2.9     | `atwater_mismatch:stated=43,atwater=87,err=37%`   |
| 173471  | usda   | Vanilla extract                                                                                     | 288         | 51            | 0.06 / 12.6 / 0.06 / 0       | `atwater_mismatch:stated=288,atwater=51,err=82%`  |
| 172235  | usda   | Vanilla extract, imitation, alcohol                                                                 | 237         | 10            | 0.05 / 2.41 / 0 / 0          | `atwater_mismatch:stated=237,atwater=10,err=96%`  |
| 172241  | usda   | Vinegar, balsamic                                                                                   | 88          | 70            | 0.49 / 17 / 0 / 0            | `atwater_mismatch:stated=88,atwater=70,err=21%`   |
| 173469  | usda   | Vinegar, cider                                                                                      | 21          | 4             | 0 / 0.93 / 0 / 0             | `atwater_mismatch:stated=21,atwater=4,err=82%`    |
| 172237  | usda   | Vinegar, distilled                                                                                  | 18          | 0             | 0 / 0.04 / 0 / 0             | `atwater_mismatch:stated=18,atwater=0,err=99%`    |
| 172240  | usda   | Vinegar, red wine                                                                                   | 19          | 1             | 0.04 / 0.27 / 0 / 0          | `atwater_mismatch:stated=19,atwater=1,err=94%`    |
| 170478  | usda   | Winged bean leaves, raw                                                                             | 74          | 90            | 5.85 / 14.1 / 1.1 / 0        | `atwater_mismatch:stated=74,atwater=90,err=18%`   |
