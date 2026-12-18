# Dietitian & Clinical Review Checklist

> **CRITICAL CLINICAL NOTICE:**  
> All mathematical constants, calorie floors, macronutrient ratios, and screening thresholds implemented in `packages/engine` are based on current evidence-based sports nutrition and dietetic guidelines (ISSN, ACSM, WHO).  
> Prior to public store launch, each item flagged with **`[NEEDS DIETITIAN REVIEW]`** must be audited and signed off by a licensed dietitian or clinical nutritionist.

---

## 1. Energy Expenditure & Calorie Calculations

| Formula / Metric                              | Implemented Value                                                                                                                                                                                 | Clinical Reference                                                                                                            | Review Status              |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| **Basal Metabolic Rate (BMR)**                | Mifflin-St Jeor Equation:<br>`Male: 10*W + 6.25*H - 5*A + 5`<br>`Female: 10*W + 6.25*H - 5*A - 161`<br>`Other (midpoint): 10*W + 6.25*H - 5*A - 78`                                               | Mifflin et al. (1990) Am J Clin Nutr; midpoint offset for non-binary/other                                                    | `[NEEDS DIETITIAN REVIEW]` |
| **Activity Multipliers**                      | Sedentary: `1.20`<br>Light: `1.375`<br>Moderate: `1.550`<br>Very Active: `1.725`<br>Athlete: `1.900`                                                                                              | Standard FAO/WHO/UNU guidelines                                                                                               | `[NEEDS DIETITIAN REVIEW]` |
| **Calorie Deficit (Fat Loss)**                | Bodyweight-scaled `0.5% BW/week` (~`5.5 kcal/kg/day`), capped at `25%` of TDEE and `1,000 kcal/day`                                                                                               | Proportional weight-loss pacing preventing aggressive deficits on lighter frames while accommodating higher-TDEE users safely | `[NEEDS DIETITIAN REVIEW]` |
| **Calorie Surplus (Muscle Gain)**             | `10%` of TDEE, capped at `+300 kcal/day`                                                                                                                                                          | Minimizes unnecessary adipose accumulation                                                                                    | `[NEEDS DIETITIAN REVIEW]` |
| **Absolute Calorie Floors**                   | **Female:** `1,200 kcal/day`<br>**Male:** `1,500 kcal/day`<br>**Other (midpoint):** `1,350 kcal/day`                                                                                              | Clinical minimum safe intake for micronutrient adequacy                                                                       | `[NEEDS DIETITIAN REVIEW]` |
| **Weekly Calorie Adaptation (`adaptWeekly`)** | Pauses cuts if adherence `< 75%`; `+150 kcal` if loss `> 1.5%/wk`; `-100 kcal` on plateau (never below sex floor); `+100 kcal` on hunger=5; `-100/+100 kcal` on muscle gain outside `0.1–0.6%/wk` | Dynamic energy-balance adjustment without triggering aggressive metabolic adaptation                                          | `[NEEDS DIETITIAN REVIEW]` |

---

## 2. Macronutrient Distribution Targets (`allocateMacros`)

| Macro                                   | Target Ratio / Rule                                                                                          | Rationale                                                                                               | Review Status              |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | -------------------------- |
| **Reference Weight Scaling (BMI ≥ 30)** | For `BMI >= 30`, protein and minimum fat scale off BMI 25 reference weight (`min(weightKg, 25 * heightM^2)`) | Avoids excessive protein/fat prescriptions in severe obesity while reserving adequate calories          | `[NEEDS DIETITIAN REVIEW]` |
| **Protein (Fat Loss)**                  | `2.0 g/kg` reference bodyweight (`4 kcal/g`)                                                                 | Satiety and muscle protein synthesis preservation during deficit (Morton et al. 2018)                   | `[NEEDS DIETITIAN REVIEW]` |
| **Protein (Muscle Gain)**               | `1.8 g/kg` reference bodyweight (`4 kcal/g`)                                                                 | Standard hypertrophy optimization                                                                       | `[NEEDS DIETITIAN REVIEW]` |
| **Protein (Maintenance)**               | `1.6 g/kg` reference bodyweight (`4 kcal/g`)                                                                 | Maintenance athletic/active protein intake                                                              | `[NEEDS DIETITIAN REVIEW]` |
| **Dietary Fats**                        | `max(0.6 g/kg ref weight, 25% of calories)` (`9 kcal/g`)                                                     | Essential fatty acids and hormone synthesis; scaled proportionally if P+F exceeds carb-protected budget | `[NEEDS DIETITIAN REVIEW]` |
| **Carbohydrates**                       | Remainder after P & F, with minimum carb reserve (`min(50 g, floor(15% kcal / 4))`)                          | Glycogen replenishment and CNS glucose minimum; guarantees `P*4 + C*4 + F*9 <= dailyCalories`           | `[NEEDS DIETITIAN REVIEW]` |

---

## 3. Hydration & Daily Step Goals

| Parameter               | Implemented Value                                                                             | Rationale                                                   | Review Status              |
| ----------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------- |
| **Daily Water Target**  | `35 ml/kg` bodyweight                                                                         | Baseline adult hydration                                    | `[NEEDS DIETITIAN REVIEW]` |
| **Water Clamp Bounds**  | Floor `2,000 ml/day`, Cap `4,500 ml/day`                                                      | Adequate baseline intake while mitigating hyponatremia risk | `[NEEDS DIETITIAN REVIEW]` |
| **Baseline Steps Goal** | Sedentary: `6,000`<br>Light: `8,000`<br>Moderate: `10,000`<br>Very Active / Athlete: `12,000` | Dose-response cardiovascular and metabolic health targets   | `[NEEDS DIETITIAN REVIEW]` |

---

## 4. Safety Screening & Clinical Guardrails (`engine.screen()`)

| Condition / Flag                                       | Engine Action & Flag                                                                                                              | Clinical Rationale                                                                            | Review Status              |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------- |
| **Under 18 Years Old**                                 | **`blocked`** (`under_18`); no targets, no data stored                                                                            | Pediatric development and store legal compliance (COPPA/GDPR-K)                               | `[NEEDS DIETITIAN REVIEW]` |
| **History of Eating Disorders**                        | **`blocked`** (`eating_disorder_history`); zero calorie/macro/weight targets; forced **Sensitive Mode**; owner-supplied helplines | Prevention of relapse, obsessive tracking, or restrictive eating behavior                     | `[NEEDS DIETITIAN REVIEW]` |
| **Pregnancy / Nursing (ALL Goals)**                    | **`blocked`** (`pregnancy_nursing`) across `fat_loss`, `maintenance`, and `muscle_gain`; advises OB/RD guidance                   | Gestational and lactation metabolic/micronutrient demands prohibit unsupervised plan targets  | `[NEEDS DIETITIAN REVIEW]` |
| **BMI < 18.5 Seeking Fat Loss**                        | **`blocked`** (`underweight_deficit_attempt`); zero calorie/weight targets                                                        | Underweight energy restriction carries severe medical risk                                    | `[NEEDS DIETITIAN REVIEW]` |
| **Target Weight BMI < 18.5**                           | **`blocked`** (`underweight_target`); prompts user for a healthier target weight                                                  | Prevents setting an underweight goal even from a normal/overweight starting BMI               | `[NEEDS DIETITIAN REVIEW]` |
| **Age > 65 Years Old**                                 | **`caution`** (`age_over_65`); targets allowed with `"check with your doctor first"` notice                                       | Geriatric medical clearance before starting calorie changes or structured resistance training | `[NEEDS DIETITIAN REVIEW]` |
| **High BMI (> 35)**                                    | **`caution`** (`high_bmi_caution`); targets allowed with conservative guidance                                                    | Class II/III obesity monitoring and joint-friendly pacing                                     | `[NEEDS DIETITIAN REVIEW]` |
| **Underweight Maintenance / Muscle Gain (BMI < 18.5)** | **`caution`** (`underweight_maintenance`); non-deficit targets allowed                                                            | Flags clinical underweight status while permitting safe maintenance/surplus                   | `[NEEDS DIETITIAN REVIEW]` |
| **Medical Conditions Reported**                        | **`caution`** (`medical_conditions`); targets allowed with doctor notice                                                          | Prompts physician clearance for diabetes, cardiac, renal, or thyroid conditions               | `[NEEDS DIETITIAN REVIEW]` |
| **Injuries (Back / Shoulder / Knee / Wrist / Ankle)**  | **`caution`** (`injuries_present`) + exercise filtering in `buildWorkouts()`                                                      | Biomechanical joint/spine protection                                                          | `[NEEDS DIETITIAN REVIEW]` |

---

## 5. Progressive Overload & Workout Planning (`workouts.ts` / `engine.ts`)

| Rule / Metric                         | Implemented Value                                                                                                                                           | Rationale                                              | Review Status              |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | -------------------------- |
| **Double Progression (`nextTarget`)** | Increase weight by `+2.5 kg` when all sets hit `repHi`; otherwise `+1` rep up to `repHi`                                                                    | Standard conservative hypertrophy/strength progression | `[NEEDS DIETITIAN REVIEW]` |
| **Session Volume & Rep Ranges**       | Beginner `3` sets, Intermediate/Advanced `4` sets compounds (`6–10` gain, `8–12` other, `120 s` rest); `3` sets isolations (`10–15` / `12–15`, `75 s` rest) | Evidence-based strength and hypertrophy prescription   | `[NEEDS DIETITIAN REVIEW]` |

---

## 6. Eating Disorder Helpline Directory (Owner-Supplied Config)

_Policy: No helpline phone numbers are hard-coded in source code (`PROJECT_SPEC.md` §3). All country-specific helpline numbers and URLs must be populated and verified by the project owner inside:_

- `config/helplines.default.json`
- `config/helplines.IN.json`
- `config/helplines.US.json`
- `config/helplines.UK.json`

---

## 7. Home-Style Dish Templates (~150 Dishes) & Cardio MET Estimates

| Feature / Dataset                                                | Implemented Behavior                                                                                                                                                                           | Clinical Rationale                                                                                         | Review Status              |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------- |
| **150 Home-Style Dish Templates (`dishes.templates.json`)**      | Derived strictly from USDA SR Legacy & Foundation ingredients (`needs_dietitian_review: true`); surfaces assumed oil/ghee grams and lets users edit oil/portion live via `@calopace/engine`    | Realistic home-cooked portion & oil transparency while remaining license-clean prior to dietitian sign-off | `[NEEDS DIETITIAN REVIEW]` |
| **Cardio MET Energy Estimates (`estimateCardioCaloriesBurned`)** | Compendium MET formula (`walking: 3.8`, `running: 8.3`, `cycling: 6.8`, `swimming: 7.0`, `yoga: 2.8`, `sports: 6.5`); **never added to food calorie budget**; hidden in blocked/sensitive mode | Prevents double-counting or unsafe eat-back-calories behavior during fat loss or disordered-eating care    | `[NEEDS DIETITIAN REVIEW]` |

---

---

---

---

---

---

---

---

---

---

---

---

---

---

---

---

---

---

---

---

## 8. Global & Regional Standard Recipes (609 Total — `NEEDS DIETITIAN REVIEW`)

All **609** standard recipes (`trust_level = 'recipe'`, labeled **"Standard recipe (estimate)"** in UI) are composed exclusively from verified USDA FoodData Central SR Legacy & Foundation Foods. **459** new global & regional dishes span **14+ cuisines**, with South Asian comprising **29 / 459 (6.3% <= 40%)** of the expansion.

### 8.1 Cuisine Tag Counts Across All 609 Standard Recipes

- `north_indian`: **172** dishes
- `south_asian`: **118** dishes
- `south_indian`: **94** dishes
- `american`: **87** dishes
- `andhra`: **80** dishes
- `western`: **78** dishes
- `tamil`: **70** dishes
- `karnataka`: **66** dishes
- `punjabi`: **61** dishes
- `indian_street_food`: **52** dishes
- `maharashtrian`: **37** dishes
- `gujarati`: **33** dishes
- `kerala`: **30** dishes
- `bengali`: **28** dishes
- `mediterranean`: **26** dishes
- `hyderabadi`: **17** dishes
- `rajasthani`: **15** dishes
- `middle_eastern`: **14** dishes
- `Indian (general)`: **14** dishes
- `mexican`: **13** dishes
- `italian`: **13** dishes
- `chinese`: **12** dishes
- `japanese`: **11** dishes
- `thai`: **11** dishes
- `british`: **10** dishes
- `korean`: **10** dishes
- `global`: **10** dishes
- `african`: **9** dishes
- `brazilian`: **9** dishes
- `french`: **8** dishes
- `telangana`: **6** dishes
- `pan_asian`: **2** dishes

### 8.2 Verified USDA FDC Reference Spot-Check (Per 100g, >10% Flagged)

| Recipe (`NEEDS DIETITIAN REVIEW`)                 | Cuisine                 | Our USDA Engine (per 100g)      | USDA Reference (per 100g)       | Sourced FDC ID / URL                                                                                                                                                                                       | % Difference     | Status                                 | Notes / Justification                                                                                        |
| ------------------------------------------------- | ----------------------- | ------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 2-Egg Omelette (Home-Style)                       | Western                 | 145 kcal (P 9.6 C 2.0 F 10.8)   | 154 kcal (P 10.6 C 0.6 F 11.7)  | [USDA FDC 172185](https://fdc.nal.usda.gov/fdc-app.html#/food-details/172185/nutrients) — Egg, whole, cooked, omelet                                                                                       | -9 kcal (-5.8%)  | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Scrambled Eggs (2 Eggs With Butter)               | Western                 | 157 kcal (P 10.9 C 1.2 F 11.7)  | 149 kcal (P 10.0 C 1.6 F 11.0)  | [USDA FDC 172187](https://fdc.nal.usda.gov/fdc-app.html#/food-details/172187/nutrients) — Egg, whole, cooked, scrambled                                                                                    | +8 kcal (+5.1%)  | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Steamed White Rice (Home-Cooked Annam / Chawal)   | Pan-Asian / South Asian | 130 kcal (P 2.7 C 28.2 F 0.3)   | 130 kcal (P 2.7 C 28.2 F 0.3)   | [USDA FDC 169753](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169753/nutrients) — Rice, white, long-grain, regular, cooked, enriched, with salt                                                    | +0 kcal (+0%)    | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Plain Home Curd / Dahi (Perugu)                   | South Asian             | 78 kcal (P 3.8 C 5.6 F 4.5)     | 78 kcal (P 3.8 C 5.6 F 4.5)     | [USDA FDC 2259793](https://fdc.nal.usda.gov/fdc-app.html#/food-details/2259793/nutrients) — Yogurt, plain, whole milk                                                                                      | +0 kcal (+0%)    | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Roti / Whole Wheat Phulka (No Ghee)               | South Asian             | 266 kcal (P 10.3 C 56.3 F 1.9)  | 262 kcal (P 9.8 C 55.9 F 1.7)   | [USDA FDC 174916](https://fdc.nal.usda.gov/fdc-app.html#/food-details/174916/nutrients) — Bread, pita, whole-wheat                                                                                         | +4 kcal (+1.4%)  | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Whole Wheat Plain Paratha                         | South Asian             | 300 kcal (P 8.6 C 47.0 F 10.3)  | 286 kcal (P 10.2 C 46.2 F 6.7)  | [USDA FDC 174077](https://fdc.nal.usda.gov/fdc-app.html#/food-details/174077/nutrients) — Bread, naan, whole wheat, commercially prepared, refrigerated                                                    | +14 kcal (+4.9%) | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Dal Tadka (Toor Dal With Ghee Tempering)          | South Asian             | 128 kcal (P 5.4 C 19.2 F 3.5)   | 121 kcal (P 6.8 C 23.2 F 0.4)   | [USDA FDC 172437](https://fdc.nal.usda.gov/fdc-app.html#/food-details/172437/nutrients) — Pigeon peas (red gram), mature seeds, cooked, boiled, without salt                                               | +7 kcal (+6%)    | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Masoor Dal (Red Lentil Home Curry)                | South Asian             | 119 kcal (P 7.3 C 17.1 F 2.8)   | 114 kcal (P 9.0 C 19.5 F 0.4)   | [USDA FDC 175254](https://fdc.nal.usda.gov/fdc-app.html#/food-details/175254/nutrients) — Lentils, mature seeds, cooked, boiled, with salt                                                                 | +5 kcal (+4.3%)  | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Rajma Masala (Home-Style Kidney Bean Curry)       | South Asian             | 123 kcal (P 6.3 C 17.6 F 3.4)   | 127 kcal (P 8.7 C 22.8 F 0.5)   | [USDA FDC 173792](https://fdc.nal.usda.gov/fdc-app.html#/food-details/173792/nutrients) — Beans, kidney, all types, mature seeds, cooked, boiled, with salt                                                | -4 kcal (-3.2%)  | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Chana Masala (Chole Chickpea Curry)               | South Asian             | 153 kcal (P 6.4 C 20.7 F 5.5)   | 164 kcal (P 8.9 C 27.4 F 2.6)   | [USDA FDC 173799](https://fdc.nal.usda.gov/fdc-app.html#/food-details/173799/nutrients) — Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, with salt                                 | -11 kcal (-6.6%) | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Masala Oats (Vegetable Savory Oats)               | South Asian             | 80 kcal (P 2.6 C 12.8 F 2.1)    | 71 kcal (P 2.5 C 12.0 F 1.5)    | [USDA FDC 173905](https://fdc.nal.usda.gov/fdc-app.html#/food-details/173905/nutrients) — Cereals, oats, regular and quick, unenriched, cooked with water (includes boiling and microwaving), without salt | +9 kcal (+12.1%) | `FLAG (>10%) • NEEDS DIETITIAN REVIEW` | Includes 4g saute oil & vegetables vs plain water-boiled oats FDC 173905.                                    |
| Home Chicken Vegetable Soup                       | Western                 | 59 kcal (P 8.4 C 1.8 F 1.9)     | 61 kcal (P 2.9 C 7.0 F 2.3)     | [USDA FDC 171149](https://fdc.nal.usda.gov/fdc-app.html#/food-details/171149/nutrients) — Soup, chicken vegetable, canned, condensed                                                                       | -2 kcal (-3%)    | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Classic Beef Cheeseburger                         | American                | 265 kcal (P 16.5 C 12.5 F 16.2) | 268 kcal (P 13.7 C 17.7 F 15.8) | [USDA FDC 172081](https://fdc.nal.usda.gov/fdc-app.html#/food-details/172081/nutrients) — Fast foods, cheeseburger; single, large patty; with condiments, vegetables and mayonnaise                        | -3 kcal (-1%)    | `NEEDS DIETITIAN REVIEW`               | Matched to cheeseburger w/ veggies & mayonnaise (bun + butter + mayo included).                              |
| Beef & Kidney Bean Chili (Chili Con Carne)        | American                | 112 kcal (P 8.9 C 8.4 F 4.8)    | 107 kcal (P 5.8 C 13.1 F 3.5)   | [USDA FDC 172097](https://fdc.nal.usda.gov/fdc-app.html#/food-details/172097/nutrients) — Chili con carne with beans, canned entree                                                                        | +5 kcal (+5.1%)  | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Oat, Egg & Whey Protein Pancakes With Honey       | American                | 200 kcal (P 12.7 C 26.4 F 5.2)  | 194 kcal (P 5.2 C 36.7 F 2.5)   | [USDA FDC 175006](https://fdc.nal.usda.gov/fdc-app.html#/food-details/175006/nutrients) — Pancakes, plain, dry mix, complete, prepared                                                                     | +6 kcal (+2.9%)  | `NEEDS DIETITIAN REVIEW`               | Oat-banana-whey batter matches prepared pancake density with ~2x protein vs dry mix.                         |
| Grilled Chicken Whole Wheat Sandwich              | American                | 199 kcal (P 21.4 C 16.2 F 4.9)  | 182 kcal (P 17.3 C 16.8 F 4.6)  | [USDA FDC 170368](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170368/nutrients) — Fast Foods, grilled chicken filet sandwich, with lettuce, tomato and spread                                      | +17 kcal (+9.2%) | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Home-Style Chicken Wheat Wrap                     | American                | 231 kcal (P 19.1 C 17.5 F 9.7)  | 222 kcal (P 13.8 C 18.4 F 10.3) | [USDA FDC 170786](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170786/nutrients) — Fast foods, grilled chicken in tortilla, with lettuce, cheese, and ranch sauce                                   | +9 kcal (+4.2%)  | `NEEDS DIETITIAN REVIEW`               | Whole-wheat wrap includes light cheddar & mayo spread matching FDC 170786.                                   |
| Cheddar & Mozzarella Quesadilla                   | Mexican                 | 335 kcal (P 15.7 C 25.9 F 18.7) | 368 kcal (P 15.9 C 24.1 F 23.1) | [USDA FDC 169035](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169035/nutrients) — Restaurant, Mexican, cheese quesadilla                                                                           | -33 kcal (-9%)   | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Chicken & Cheese Quesadilla                       | Mexican                 | 295 kcal (P 21.2 C 15.9 F 16.1) | 294 kcal (P 15.0 C 24.0 F 15.2) | [USDA FDC 170765](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170765/nutrients) — Fast foods, quesadilla, with chicken                                                                             | +1 kcal (+0.5%)  | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Tomato Basil Spaghetti Marinara                   | Italian                 | 132 kcal (P 4.8 C 19.3 F 3.9)   | 122 kcal (P 5.9 C 15.7 F 3.9)   | [USDA FDC 168086](https://fdc.nal.usda.gov/fdc-app.html#/food-details/168086/nutrients) — CARRABBA'S ITALIAN GRILL, spaghetti with meat sauce                                                              | +10 kcal (+8.3%) | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Chicken & Egg Fried Rice (Chinese-Style)          | Chinese                 | 161 kcal (P 10.3 C 16.2 F 5.7)  | 174 kcal (P 3.8 C 32.5 F 3.2)   | [USDA FDC 334536](https://fdc.nal.usda.gov/fdc-app.html#/food-details/334536/nutrients) — Restaurant, Chinese, fried rice, without meat                                                                    | -13 kcal (-7.6%) | `NEEDS DIETITIAN REVIEW`               | Includes 14g wok oil + lean chicken breast & egg vs meatless restaurant fried rice.                          |
| Chicken Chow Mein Stir-Fry Noodles                | Chinese                 | 130 kcal (P 10.3 C 13.2 F 3.8)  | 121 kcal (P 4.8 C 20.2 F 2.4)   | [USDA FDC 167677](https://fdc.nal.usda.gov/fdc-app.html#/food-details/167677/nutrients) — Restaurant, Chinese, vegetable lo mein, without meat                                                             | +9 kcal (+7.7%)  | `NEEDS DIETITIAN REVIEW`               | Matched vs soft stir-fry noodle lo-mein FDC 167677 (USDA 168083 is noodle-free celery chop suey at 85 kcal). |
| Grilled Chicken & Cooked Rice Meal Bowl           | Pan-Asian               | 134 kcal (P 11.8 C 15.8 F 2.3)  | 126 kcal (P 5.7 C 22.5 F 1.6)   | [USDA FDC 173339](https://fdc.nal.usda.gov/fdc-app.html#/food-details/173339/nutrients) — Rice bowl with chicken, frozen entree, prepared (includes fried, teriyaki, and sweet and sour varieties)         | +8 kcal (+6.6%)  | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Classic Chickpea & Tahini Hummus Bowl             | Middle Eastern          | 229 kcal (P 8.0 C 20.5 F 13.8)  | 229 kcal (P 7.3 C 14.9 F 17.1)  | [USDA FDC 321358](https://fdc.nal.usda.gov/fdc-app.html#/food-details/321358/nutrients) — Hummus, commercial                                                                                               | +0 kcal (+0.1%)  | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Pan-Grilled Chicken Breast (Olive Oil)            | Western                 | 180 kcal (P 31.5 C 0.0 F 5.1)   | 165 kcal (P 31.0 C 0.0 F 3.6)   | [USDA FDC 171477](https://fdc.nal.usda.gov/fdc-app.html#/food-details/171477/nutrients) — Chicken, broilers or fryers, breast, meat only, cooked, roasted                                                  | +15 kcal (+9.1%) | `NEEDS DIETITIAN REVIEW`               | Includes 3g pan-searing olive oil vs dry-roasted breast meat FDC 171477.                                     |
| Pan-Seared Salmon Fillet (Olive Oil)              | Mediterranean           | 223 kcal (P 21.5 C 0.0 F 14.6)  | 206 kcal (P 22.1 C 0.0 F 12.4)  | [USDA FDC 175168](https://fdc.nal.usda.gov/fdc-app.html#/food-details/175168/nutrients) — Fish, salmon, Atlantic, farmed, cooked, dry heat                                                                 | +17 kcal (+8.3%) | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Braised Beef & Carrot Stew With Boiled Potatoes   | French                  | 99 kcal (P 9.0 C 7.1 F 3.8)     | 99 kcal (P 4.4 C 7.8 F 5.5)     | [USDA FDC 173330](https://fdc.nal.usda.gov/fdc-app.html#/food-details/173330/nutrients) — Beef stew, canned entree                                                                                         | +0 kcal (-0.5%)  | `NEEDS DIETITIAN REVIEW`               | Includes simmering broth liquid matching prepared beef stew hydration.                                       |
| West African Jollof Rice & Roast Chicken          | African                 | 129 kcal (P 7.8 C 13.9 F 4.4)   | 126 kcal (P 5.7 C 22.5 F 1.6)   | [USDA FDC 173339](https://fdc.nal.usda.gov/fdc-app.html#/food-details/173339/nutrients) — Rice bowl with chicken, frozen entree, prepared (includes fried, teriyaki, and sweet and sour varieties)         | +3 kcal (+2.6%)  | `NEEDS DIETITIAN REVIEW`               | Balanced tomato simmer & 10g oil with roasted thigh meat.                                                    |
| Brazilian Black Bean Stew & Rice (Feijoada Style) | Brazilian               | 152 kcal (P 10.4 C 19.1 F 3.6)  | 151 kcal (P 4.6 C 24.4 F 3.9)   | [USDA FDC 168064](https://fdc.nal.usda.gov/fdc-app.html#/food-details/168064/nutrients) — Restaurant, Latino, Arroz con frijoles negros (rice and black beans)                                             | +1 kcal (+0.6%)  | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |
| Grilled Chicken, Rice & Black Beans (PF)          | Brazilian               | 150 kcal (P 14.3 C 17.1 F 2.4)  | 151 kcal (P 4.6 C 24.4 F 3.9)   | [USDA FDC 168064](https://fdc.nal.usda.gov/fdc-app.html#/food-details/168064/nutrients) — Restaurant, Latino, Arroz con frijoles negros (rice and black beans)                                             | -1 kcal (-0.5%)  | `NEEDS DIETITIAN REVIEW`               | Home-style USDA ingredient benchmark                                                                         |

---

## 9. Daily Check-in & Flexible Deficit Rules (`packages/engine/src/engine.ts` — `NEEDS DIETITIAN REVIEW`)

- **Daily Check-in (`evaluateDailyCheckin`) — `NEEDS DIETITIAN REVIEW`:**
  - **Training adjustment (immediate, also `NEEDS TRAINER REVIEW`):** High soreness suggests a lighter day or training different muscles with a **25–30%** working volume reduction (`30%` if paired with low energy or poor sleep); low energy or poor sleep reduces volume by **~20%** or suggests shortening the session. Volume is never forced upward on high-energy/good-sleep days.
  - **Calorie flex for high hunger in deficit:** When calorie targets are allowed and the user has no eating-disorder history (`sensitiveMode = false`, `eatingDisorderHistory = false`, `allowsCalorieTargets = true`), high hunger during `fat_loss` grants a **+5%** daily flex (hard-capped at **+10%** of baseline), with a plain explanation and one-tap **Undo**.
  - **Floors & weekly cap:** Adjusted daily calories never fall below clinical sex floors (`CALORIE_FLOORS`: `1500` male / `1200` female / `1350` other). At most **3 flex days in any 7-day window** are permitted, and daily flex never modifies the baseline plan target.
  - **Sustained hunger escalation:** Three consecutive high-hunger check-in days suggest a **+100 to +150 kcal** lasting adjustment routed through weekly check-in confirmation (requires explicit user acceptance).
  - **Blocked & sensitive-mode safeguard:** Blocked users, eating-disorder-history users, sensitive-mode users, and users without active calorie targets receive zero hunger-based calorie changes and zero calorie wording.

- **Weigh-in Cadence Adaptation (`adaptByWeighInCadence`) — `NEEDS DIETITIAN REVIEW`:**
  - **Daily weighers:** Evaluate weekly (`>= 7` days) using 7-day rolling averages (`adaptWeekly`), respecting `CALORIE_FLOORS`.
  - **Weekly weighers:** Evaluate every 14 days once at least **3 weigh-ins over 14 days** are recorded; wait quietly until sufficient data exists.
  - **Monthly weighers:** **Suggestion only** (`isSuggestionOnly: true`, never auto-applied); requires at least **2 weigh-ins spaced 28+ days apart**, with any suggested change capped at **±3%** of current calories and bounded by `CALORIE_FLOORS`.
  - **Blocked & eating-disorder safeguard:** Blocked users, sensitive-mode users, and anyone reporting eating-disorder history are never asked for weight, receive zero weight reminders, and receive no weight-driven calorie adaptations.
