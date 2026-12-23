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
