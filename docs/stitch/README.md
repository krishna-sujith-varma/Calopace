# Calopace — Stitch UI Design Specs & Screen Blueprints

This directory contains the complete UI/UX designs and frontend specifications imported directly from **Google Stitch** (`projects/6579326575588049384`: _Cross-Platform Adaptive Interface_).

---

## 📱 Imported Screen Catalog

| #      | Screen File                                                            | Stitch Title                     | Focus & Key Components                                                                                                                                                                                                                                                                                  |
| ------ | ---------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **01** | [`01_today_ios.html`](./01_today_ios.html)                             | **Today — iOS (Adaptive)**       | iOS dynamic island, status bar, large-title header, streak badge, week check-in strip, Nutrition hero glass card (calories + protein/carbs/fat bars), HealthKit steps, water +250ml quick action, AI coach chip, workout start card, floating blur tab bar with center "+" Quick Log glass sheet modal. |
| **02** | [`02_today_android.html`](./02_today_android.html)                     | **Today — Android (Adaptive)**   | Edge-to-edge Android layout, material symbols, translucent tier surfaces, Health Connect steps card, nutrition targets, water tracker, Android bottom navigation bar with elevation.                                                                                                                    |
| **03** | [`03_onboarding_auth_plan.html`](./03_onboarding_auth_plan.html)       | **Onboarding, Auth & Plan**      | 18+ age gate DOB picker, consent screens (health data, AI, analytics), Stage A physical metrics, clinical safety screening (`engine.screen`), instant deterministic plan reveal card.                                                                                                                   |
| **04** | [`04_food_photo_mealplan.html`](./04_food_photo_mealplan.html)         | **Food, Photo Scan & Meal Plan** | Fuzzy food search, barcode scanning, Indian household units (`katori`, `roti`, `idli`), AI photo scan result card with confidence range and "hidden oil/ghee?" prompt, 7-day meal plan view with 1-tap swap.                                                                                            |
| **05** | [`05_train_active_workout.html`](./05_train_active_workout.html)       | **Train & Active Workout**       | Exercise library with muscle filters, generated weekly plan, active session screen with sets/reps/weight logging, rest timer countdown, previous session values, and progressive overload indicator.                                                                                                    |
| **06** | [`06_progress_weekly_checkin.html`](./06_progress_weekly_checkin.html) | **Progress & Weekly Check-in**   | Weight and waist trend charts with 7-day moving averages, on-device progress photo carousel, streak shield (kind tone), and weekly check-in adaptation questionnaire (energy, hunger, soreness, adherence).                                                                                             |
| **07** | [`07_ai_coach.html`](./07_ai_coach.html)                               | **AI Coach**                     | Conversational chat interface, anonymous biometrics context builder, clinical guardrails banner, meal swap suggestions, and quota tracker.                                                                                                                                                              |
| **08** | [`08_me_settings_paywall.html`](./08_me_settings_paywall.html)         | **Me, Settings & Paywall**       | Account management, Sensitive Mode toggle (hiding calories/weights), metric/imperial unit switcher, data export (JSON), account deletion flow, and Pro entitlement paywall sheet.                                                                                                                       |

---

## 🎨 Unified Design System & Tokens (from Stitch)

### Color Tokens

- **Backgrounds:**
  - Dark: `#070B14` $\to$ `#0E1629` gradient; Surface: `#0F131D`
  - Light: `#FAF8FF` $\to$ `#F1F3FF`; Surface: `#FFFFFF`
- **Hero Accents:**
  - `accent-steps`: `#2563EB` (or Neon `#D4FB44` for dark high-contrast mode)
  - `accent-calories`: `#FF6B35` (Flame Orange)
  - `accent-water`: `#00C2FF` (Cyan Hydro)
  - `accent-progress`: `#00E676` (Emerald Green)
- **Macronutrients:**
  - `macro-protein`: `#8B7CFF` (Purple)
  - `macro-carbs`: `#FFB800` (Gold)
  - `macro-fat`: `#FF5C8A` (Rose)

### Typography

- **Headlines & Display:** _Plus Jakarta Sans_ (`display-lg`, `headline-lg`, `title-lg`)
- **Body & Labels:** _Inter_ (`body-lg`, `body-md`, `label-md`, `label-sm`) with tabular numerals enabled (`tabular-nums`)
- **Metrics / Numbers:** _Spline Sans Mono_ or tabular Inter

### Glassmorphic Surfaces

1. **Tier 1 (Blur):** `backdrop-filter: blur(20px) saturate(160%)`, `rgba(255, 255, 255, 0.08)`, 1px border `rgba(255, 255, 255, 0.14)`. Used on the floating tab bar, bottom sheets, and the top nutrition hero card.
2. **Tier 2 (Translucent):** `rgba(255, 255, 255, 0.05)`, border `rgba(255, 255, 255, 0.10)`. Default for 2x2 grid cards and list rows.
3. **Tier 3 (Solid):** Opaque surfaces for low-end Android or accessibility mode.
