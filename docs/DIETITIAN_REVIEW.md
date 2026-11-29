# Dietitian & Clinical Review Checklist

> **CRITICAL CLINICAL NOTICE:**  
> All mathematical constants, calorie floors, macronutrient ratios, and screening thresholds implemented in `packages/engine` are based on current evidence-based sports nutrition and dietetic guidelines (ISSN, ACSM, WHO).  
> Prior to public store launch, each item flagged with **`[NEEDS DIETITIAN REVIEW]`** must be audited and signed off by a licensed dietitian or clinical nutritionist.

---

## 1. Energy Expenditure & Calorie Calculations

| Formula / Metric                  | Implemented Value                                                                                 | Clinical Reference                                      | Review Status              |
| --------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | -------------------------- |
| **Basal Metabolic Rate (BMR)**    | Mifflin-St Jeor Equation:<br>`Men: 10*W + 6.25*H - 5*A + 5`<br>`Women: 10*W + 6.25*H - 5*A - 161` | Mifflin et al. (1990) Am J Clin Nutr                    | `[NEEDS DIETITIAN REVIEW]` |
| **Activity Multipliers**          | Sedentary: 1.20<br>Light: 1.375<br>Moderate: 1.550<br>Very Active: 1.725<br>Athlete: 1.900        | Standard FAO/WHO/UNU guidelines                         | `[NEEDS DIETITIAN REVIEW]` |
| **Calorie Deficit (Fat Loss)**    | Default: 20% deficit, capped at 500 kcal/day                                                      | Prevents metabolic slowdown & lean mass loss            | `[NEEDS DIETITIAN REVIEW]` |
| **Calorie Surplus (Muscle Gain)** | Default: 10% surplus, capped at 300 kcal/day                                                      | Minimizes unnecessary adipose accumulation              | `[NEEDS DIETITIAN REVIEW]` |
| **Absolute Calorie Floor**        | **Female: 1,200 kcal/day**<br>**Male: 1,500 kcal/day**                                            | Clinical minimum safe intake for micronutrient adequacy | `[NEEDS DIETITIAN REVIEW]` |

---

## 2. Macronutrient Distribution Targets

| Macro                            | Target Ratio                      | Rationale                                                                             | Review Status              |
| -------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------- | -------------------------- |
| **Protein (Fat Loss / Deficit)** | 1.8 – 2.2 g/kg bodyweight         | Satiety and muscle protein synthesis preservation during deficit (Morton et al. 2018) | `[NEEDS DIETITIAN REVIEW]` |
| **Protein (Maintenance / Bulk)** | 1.6 – 2.0 g/kg bodyweight         | Standard hypertrophy optimization                                                     | `[NEEDS DIETITIAN REVIEW]` |
| **Dietary Fats**                 | 20% – 30% of total daily energy   | Minimum 0.6–0.8 g/kg for steroid hormone synthesis and fat-soluble vitamin absorption | `[NEEDS DIETITIAN REVIEW]` |
| **Carbohydrates**                | Remainder of total calorie target | High-intensity glycogen replenishment and athletic performance                        | `[NEEDS DIETITIAN REVIEW]` |

---

## 3. Hydration & Daily Step Goals

| Parameter               | Implemented Value                                                      | Rationale                                                                              | Review Status              |
| ----------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------- |
| **Daily Water Target**  | ~35 ml / kg bodyweight                                                 | Standard baseline hydration for temperate conditions; increases with training sessions | `[NEEDS DIETITIAN REVIEW]` |
| **Minimum Water Floor** | 2,000 ml / day                                                         | Minimum healthy adult intake                                                           | `[NEEDS DIETITIAN REVIEW]` |
| **Maximum Water Cap**   | 4,500 ml / day                                                         | Safety cap to mitigate hyponatremia risk                                               | `[NEEDS DIETITIAN REVIEW]` |
| **Baseline Steps Goal** | Sedentary: 6,000<br>Light: 8,000<br>Moderate: 10,000<br>Active: 12,000 | Dose-response cardiovascular and metabolic health curves                               | `[NEEDS DIETITIAN REVIEW]` |

---

## 4. Safety Screening & Clinical Guardrails (`engine.screen()`)

| Condition / Flag                      | Engine Action                                                                                                                                       | Clinical Rationale                                                        | Review Status              |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------- |
| **Under 18 Years Old**                | Hard block at age gate; zero data stored                                                                                                            | Pediatric development and store legal compliance (COPPA/GDPR-K)           | `[NEEDS DIETITIAN REVIEW]` |
| **History of Eating Disorders**       | **Blocked from calorie/macro tracking**; forced **Sensitive Mode** (all weights and calorie figures hidden); supportive helpline resources provided | Prevention of relapse, obsessive tracking, or restrictive eating behavior | `[NEEDS DIETITIAN REVIEW]` |
| **BMI < 18.5 Seeking Fat Loss**       | **Blocked from weight loss plan**; targets withheld; supportive referral to medical professional                                                    | Underweight individuals attempting deficit carry severe health risks      | `[NEEDS DIETITIAN REVIEW]` |
| **Pregnancy / Nursing**               | **Blocked from calorie deficit plans**; advised to consult OB/GYN                                                                                   | Gestational and lactation metabolic demands prohibit caloric restriction  | `[NEEDS DIETITIAN REVIEW]` |
| **Injuries (Back / Shoulder / Knee)** | Exercise filtering excludes compromised mechanics; flags alert in workout planner                                                                   | Biomechanical protection                                                  | `[NEEDS DIETITIAN REVIEW]` |

---

## 5. Eating Disorder Helpline Directory

_Note: Helpline telephone numbers must be validated and owner-provided per operational jurisdiction before deployment._

- **India:** Tele-MANAS (Govt of India National Mental Health Programme): 14416 / 1800-891-4416
- **USA:** National Alliance for Eating Disorders: 1-866-662-1235
- **UK:** Beat Eating Disorders: 0808 801 0677
- **International:** Befrienders Worldwide (befrienders.org)
