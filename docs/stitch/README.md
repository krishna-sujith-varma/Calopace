# Calopace — Stitch UI Design Specs & Screen Blueprints

This directory contains the complete UI/UX designs and frontend specifications imported directly from **Google Stitch** (`projects/6579326575588049384`: _Cross-Platform Adaptive Interface_, featuring the **ZIR TECH Sapphire Palette & Frosted Glass System**).

---

## 📱 Imported Screen Catalog

| #      | Screen File                                                            | Stitch Title                   | Focus & Key Components                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------ | ---------------------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **01** | [`01_today_ios.html`](./01_today_ios.html)                             | **Today — iOS (Adaptive)**     | iOS dynamic island, sapphire radial mesh glow, greeting header (`14d` streak pill), 7-day strip with frosted vertical capsule on active day, centered **270° Calorie Arc Gauge** (`Planned` / `Kcal eaten` / `Left`), 3-column macro glass tiles (`Carbs`, `Fat`, `Protein`), AI Coach capsule CTA, Coming Up meal card, Steps & Water (`+250ml`) glass tiles, Upper Body workout card, floating sapphire blur tab bar. |
| **02** | [`02_today_android.html`](./02_today_android.html)                     | **Today — Android (Adaptive)** | Edge-to-edge Android layout, Material adaptive surfaces, centered 270° Calorie Arc Gauge, macro glass tiles, Coming Up meal card, Health Connect steps & water tracker, Android frosted navigation bar.                                                                                                                                                                                                                 |
| **03** | [`03_onboarding_auth_plan.html`](./03_onboarding_auth_plan.html)       | **Welcome & Sign In**          | Athletic hero banner + frosted glass bottom sheet, Sign In / Goal Setup switcher, glass pill inputs, 18+ age gate, Apple/Google sign-in, luminous white pill CTA (`SIGN IN` / `START MY PLAN`), and primary goal & diet preference pills.                                                                                                                                                                               |
| **04** | [`04_food_photo_mealplan.html`](./04_food_photo_mealplan.html)         | **Food & Nutritional Info**    | Segmented glass pill tabs (`Log`, `Photo Scan`, `7-Day Plan`), 4-column macro & kcal glass tiles, unified Daily Breakdown bars (including `Fiber & Hidden Oil`), Indian household measure chips (`1 Katori (150g)`, `1 Phulka`, `1 Tbsp Ghee`), AI Thali Recognition card (`94% match`), and High-Protein Veg Thali plan card.                                                                                          |
| **05** | [`05_train_active_workout.html`](./05_train_active_workout.html)       | **Strength Training**          | Athletic hero header + frosted workout sheet, 4 stat pills (`45m`, `6 Moves`, `18 Sets`, `340 Kcal`), **radial tick-mark progress gauge** (`75%`), duration/burn summary, Smart Tracking switch, active Dumbbell Bench Press set row, `Log Set & Start 90s Rest` CTA.                                                                                                                                                   |
| **06** | [`06_progress_weekly_checkin.html`](./06_progress_weekly_checkin.html) | **Progress & Check-In**        | 2-column metric glass cards (`Weight 74.2 kg`, `Adherence 88%`), **Sapphire Sparkline Trend Card** (`74.8 → 74.2 kg`), Weekly Check-In Adaptation banner (`Accept +50 kcal Adjustment`), and encrypted on-device Progress Photos card.                                                                                                                                                                                  |
| **07** | [`07_ai_coach.html`](./07_ai_coach.html)                               | **AI Coach**                   | Contextual back header (`Anonymous Context Active`), privacy shield banner, sapphire-gradient user bubble, glass coach bubble with 1-tap `Grilled Paneer & Moong Dal` add card, quick prompt chips, and frosted chat input bar.                                                                                                                                                                                         |
| **08** | [`08_me_settings_paywall.html`](./08_me_settings_paywall.html)         | **Profile & Settings**         | Profile header (`Arjun Mehta`), sapphire-gradient `Calopace Pro Active` banner, preferences (`Units`, `Indian Household Measures`, `Hide Calorie Numbers`), Apple Health / Health Connect & JSON export, and isolated Sign Out button.                                                                                                                                                                                  |

---

## 🎨 ZIR TECH Sapphire Design System & Tokens (from Stitch)

### Color Tokens

- **Sapphire Core Scale:**
  - `sapphire-deep`: `#03195b`
  - `sapphire-cobalt`: `#0b2cb1`
  - `sapphire-electric`: `#1951fc`
  - `sapphire-azure`: `#3781fc`
  - `sapphire-ice`: `#cbe9fd`
- **Backgrounds:**
  - Dark: `#06080E` $\to$ `#0D1322` gradient with sapphire radial mesh glow; Surface: `#0A0D16`, Container: `#141A29`
  - Light: `#F5F9FF`; Surface Low: `#EDF4FF`, Container: `#E3EEFF`, High: `#D8E7FE`
- **Functional & Macronutrient Accents:**
  - `accent-steps`: `#1951fc` | `accent-calories`: `#3781fc` | `accent-water`: `#cbe9fd` | `accent-progress`: `#00E676`
  - `macro-protein`: `#8B7CFF` (`#C7BFFF` dark) | `macro-carbs`: `#3781fc` | `macro-fat`: `#cbe9fd`

### Typography

- **Headlines & Display:** _Plus Jakarta Sans_ (`display-lg`, `headline-lg`, `title-lg`)
- **Body & Labels:** _Inter_ (`body-lg`, `body-md`, `label-md`, `label-sm`) with `tabular-nums`
- **Metrics / Numbers:** _Spline Sans Mono_ or tabular Inter

### Glassmorphic Surfaces

1. **Glass Card:** `backdrop-filter: blur(22px) saturate(165%)`, sapphire ice top highlight `inset 0 1px 0 0 rgba(203, 233, 253, 0.22)`.
2. **Glass Capsule:** `backdrop-filter: blur(18px) saturate(180%)`, electric sapphire glow shadow `0 8px 24px -4px rgba(25, 81, 252, 0.35)`.
3. **Glass Bar & Sheet:** `backdrop-filter: blur(26px–28px) saturate(175–180%)` for bottom navigation bars and modal sheets.
