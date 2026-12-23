# Dietitian Review Pack — 1-hour sign-off

> **For the reviewer:** Calopace is a calorie/macro tracking + workout app (18+ only). Every
> nutrition number in the app is computed by a small deterministic TypeScript package
> (`packages/engine`) — never by the AI. This pack lists every rule that needs your sign-off before
> public launch. Each table gives the exact implemented value; the code location is cited so you can
> verify. You are asked to mark each section **APPROVED / CHANGE (with value) / REJECT**, and to flag
> anything unsafe.
>
> Everything below currently carries an in-app label `[NEEDS DIETITIAN REVIEW]`.

## 1. Energy intake (packages/engine/src/engine.ts — `calculateTargets`)

| Item                 | Implemented value                                                                 |
| -------------------- | --------------------------------------------------------------------------------- |
| BMR                  | Mifflin-St Jeor; `other` sex uses midpoint offset −78                             |
| Activity multipliers | sedentary 1.20, light 1.375, moderate 1.55, very active 1.725, athlete 1.9        |
| Fat-loss deficit     | 0.5% bodyweight/week (~5.5 kcal/kg/day), capped at 25% of TDEE and 1,000 kcal/day |
| Muscle-gain surplus  | 10% of TDEE, capped at +300 kcal/day                                              |
| **Absolute floors**  | **1,500 male / 1,200 female / 1,350 other** — never crossed by any path           |

**Q1:** Are the floors and deficit/surplus rules safe for a consumer app without clinician oversight?

## 2. Macros (`allocateMacros`)

| Item    | Implemented value                                                                                              |
| ------- | -------------------------------------------------------------------------------------------------------------- |
| Protein | fat loss 2.0 g/kg, gain 1.8, maintenance 1.6 — on **reference** weight (BMI ≥ 30 uses BMI-25 reference weight) |
| Fat     | max(0.6 g/kg ref, 25% of kcal)                                                                                 |
| Carbs   | remainder with a minimum reserve (min(50 g, 15% kcal / 4)) so P·4+C·4+F·9 ≤ target                             |

**Q2:** Approve the protein/fat minimums and the obesity reference-weight rule?

## 3. Weekly adaptation & daily flex (`adaptWeekly`, `evaluateDailyCheckin`)

- Pauses deficit if adherence < 75%; +150 kcal if loss > 1.5%/wk; −100 kcal on plateau (never below floor); ±100 kcal on gain outside 0.1–0.6%/wk; +100 kcal on hunger = 5.
- **Daily hunger flex:** deficit + high hunger → **+5%** kcal that day, hard cap **+10%**, at most **3 flex days in any 7**, never below floors, never modifies the baseline target, one-tap Undo.
- 3 consecutive high-hunger days → suggests a +100–150 kcal lasting change **only via weekly check-in confirmation**.

**Q3:** Is the hunger flex safe (esp. for users with disordered-eating risk who are excluded — see §5)?

## 4. Weigh-in cadence adaptation (`adaptByWeighInCadence`)

- Daily weighers: weekly evaluation on 7-day rolling averages.
- Weekly: every 14 days, needs ≥ 3 weigh-ins in 14 days.
- Monthly: **suggestion only**, needs 2 weigh-ins ≥ 28 days apart, change capped ±3%, floors respected.
- Eating-disorder history / sensitive mode / blocked: **no weight asks, no reminders, no weight-driven changes at all**.

**Q4:** Approve the cadence rules and the cap sizes?

## 5. Safety screening (`screen()`) — the rules that produce NO targets

| Condition                                         | Result                                                                            |
| ------------------------------------------------- | --------------------------------------------------------------------------------- |
| Under 18                                          | blocked, nothing stored                                                           |
| Eating-disorder history                           | blocked; **Sensitive Mode forced on**: zero calorie/macro/weight numbers app-wide |
| Pregnant / nursing                                | blocked for all goals                                                             |
| BMI < 18.5 wanting fat loss, or target BMI < 18.5 | blocked                                                                           |
| Age > 65, BMI > 35, medical conditions, injuries  | caution notices, targets allowed                                                  |

**Q5:** Confirm these blocks are the right list, and that Sensitive Mode (hiding all numbers) is the correct accommodation.

## 6. Hydration, steps, cardio estimates

- Water 35 ml/kg clamped to 2,000–4,500 ml/day. Step goals 6,000/8,000/10,000/12,000 by activity level.
- Cardio burn: 4-tier method (measured → ACSM/speed → Compendium MET − 1.0 → strength working time only), shown as a **±15% range**, labelled **never added to the food budget**, hidden in sensitive mode. Full method: `docs/CALORIE_METHOD.md`.

**Q6:** Approve water/step targets and the informational-only treatment of burn calories?

## 7. Dish nutrition values (~300 standard-recipe dishes)

- `docs/DIETITIAN_PACK.csv` — the original **150-dish set with per-serving values and assumptions** (oil/ghee grams, portions), all USDA-ingredient-derived.
- Newer regional/global dishes: same method, values in `data/dishes.templates.json`; coverage notes in `docs/DISH_COVERAGE.md` and spot checks in `docs/SPOT_CHECK_30_NEW.md` / `SPOT_CHECK_40_NEW_DISHES.md`.
- Shown to users as **"Standard recipe (estimate)"**; users can edit oil grams and ingredient weights live.

**Q7:** Review a sample (≥ 20 dishes you know well): are portions and oil assumptions realistic? Which dishes must change or be removed?

---

## Sign-off

| Section             | Verdict (APPROVED / CHANGE / REJECT) | Notes |
| ------------------- | ------------------------------------ | ----- |
| 1 Floors & deficits |                                      |       |
| 2 Macros            |                                      |       |
| 3 Adaptation & flex |                                      |       |
| 4 Weigh-in cadence  |                                      |       |
| 5 Screening blocks  |                                      |       |
| 6 Water/steps/burn  |                                      |       |
| 7 Dish values       |                                      |       |

Reviewer name & registration: ______________ Date: ____________

> After sign-off, the owner removes the `[NEEDS DIETITIAN REVIEW]` labels for approved items and
> records the outcome in `docs/DECISIONS.md`.
