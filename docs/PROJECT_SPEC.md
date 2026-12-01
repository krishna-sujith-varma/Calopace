# Calopace (working title) — Project Specification v1.1

## Changes from v1.0 (what was fixed or added)

1. **Name is a working title.** All brand strings live in one `brand.ts` so renaming is trivial. Check store, domain and trademark availability before investing in branding.
2. **Onboarding split in two stages.** v1.0 asked ~20 questions "in 2 minutes", which is not possible. Stage A (essentials + safety) gives an instant plan; Stage B (food and equipment preferences) is asked progressively.
3. **Design system is now a first-class phase**, built before any feature screens, so every screen is consistent.
4. **Glass rules with fallbacks.** Real blur is costly on Android; the spec now defines three surface tiers and a performance budget.
5. **Light theme required** (dark is the default and hero theme). Contrast and colour-blind rules added.
6. **Platform-adaptive behaviour** (iOS vs Android conventions, small phones, tablets/foldables) made explicit.
7. **Navigation:** a centre "+" Quick Log action; AI coach reachable from Today (not buried in "Me").
8. **Offline sync design** specified (client UUIDs, `updated_at`, soft deletes, idempotent upserts).
9. **Environments and ops** added (dev/prod, backups on free tier, feature flags, force-update, health endpoint).
10. **Safety additions:** helpline numbers are owner-supplied per country; sensitive mode is forced on for users with eating-disorder history.
11. **Asset licensing** rule for fonts, icons and illustrations; no copying competitors' UI or trademarks.
12. Palette mapped only to metrics that exist in v1 (sleep/recovery are not tracked in v1).

---

# PART 1 — MASTER BRIEF

## 1. Product

Build a mobile app (iOS + Android, one codebase) that is an all-in-one personal fitness app: it takes a user's body data, goal, diet restrictions, equipment and schedule, and produces and **continuously adapts** a nutrition plan and training plan. It combines the best of calorie/macro tracking (MyFitnessPal), fast photo food logging (Cal AI), adaptive strength training (Fitbod), and coaching/meal planning (HealthifyMe), with **accurate Indian home-cooked food support** as a core differentiator. Global audience; India is the first market.

The app's "brain" is a deterministic plan engine (`packages/engine`, seeded from `/seed/engine.ts`). **The LLM never calculates calorie or macro targets.** The LLM only (a) recognises food in photos, (b) explains plans in plain language, (c) answers questions inside strict guardrails.

## 2. Scope

### v1 (build now) — everything that can be built and tested at $0

- Auth, 18+ age gate, onboarding, safety screening, consent
- Plan engine: calories/macros, step goal, water goal, weekly auto-adaptation
- Food logging: search, barcode, custom foods, quick add, recents/favorites, Indian household units, water
- Photo food scan (AI, metered, consent-gated, feature-flagged, provider interface)
- Rule-based 7-day meal-plan generator (diet type, cuisine, allergies, dislikes)
- Workouts: exercise library, generated weekly plan, set/rep logging, progression, rest timer
- Body metrics: weight, waist, on-device-only progress photos
- Daily steps from Health Connect (Android) / HealthKit (iOS)
- Dashboard, progress charts, personal streaks, weekly check-in
- AI coach chat (metered, guardrailed, feature-flagged)
- Local notifications/reminders
- Paywall + entitlement **hooks** (stub provider; real billing wired later)
- Settings: units, data export, account deletion, privacy/terms/disclaimer/attributions
- i18n scaffolding (English shipped), light + dark themes, accessibility

### NOT in v1 (v2+; do not build, do not scaffold UI for)

Public profiles, feed/posts, follows, likes, comments, groups, leaderboards, trainer/influencer profiles, shared plans, DMs, video, creator payments, corporate/B2B. (`/seed/v2/social.sql` is reference only.)

## 3. Hard constraints

- **Cost:** development and beta run on free tiers. No paid service is required to build or test.
- **Free-tier AI is for dev/closed-beta only** (free tiers may train on prompts). Switching to a paid/no-training key at launch must be an environment-variable change only.
- **Privacy:** health data is sensitive. RLS on every user table. Contact details live only in `auth.users`. Anything sent to an AI model is **anonymous numbers only** (e.g. "male, 28, 82 kg, goal fat loss, vegetarian, target 2,000 kcal") — never name, email, phone, user id, or identifying free text.
- **Safety:** adults only. Never output targets below the calorie floor. Users with eating-disorder history, pregnancy/nursing, or BMI < 18.5 seeking fat loss get NO calorie/weight targets (see `engine.screen`). A **sensitive mode** hides calories/weight numbers everywhere; it is **forced on** for users with eating-disorder history. Helpline/resource lists are **supplied by the owner per country** — never hard-code numbers you have not been given and verified.
- **Stores:** must satisfy Apple/Google review: in-app account deletion, privacy policy, consent screens, accurate data-safety / privacy declarations, health disclaimers, no medical claims, no advertising or sale of health data, correct HealthKit/Health Connect usage descriptions.
- **Assets:** fonts, icons, illustrations and sounds must be open-licensed (OFL/MIT/Apache/CC0) and listed in `docs/DATA_LICENSES.md`. Do not copy competitors' UI layouts, logos or trademarks.

## 4. Fixed tech stack (do not substitute without asking)

- **Mobile:** Expo (latest stable SDK) + React Native + TypeScript (strict) + Expo Router. **Custom dev client** (not Expo Go) because of native health modules. Hermes. New Architecture as supported by the SDK.
- **State/data:** Zustand (UI state), TanStack Query (server state), react-hook-form + zod (forms/validation).
- **UI/animation:** `react-native-reanimated`, `react-native-gesture-handler`, `expo-linear-gradient`, `expo-blur`, `expo-haptics`, `expo-image`, `@shopify/flash-list`, `react-native-svg`, `react-native-safe-area-context`. Icons: one open-licensed set (e.g. Lucide or Phosphor). Fonts: Inter (OFL) via `@expo-google-fonts/inter` (or an equivalent open font) with tabular numerals for all stats.
- **Local:** `expo-sqlite` (offline write-queue), `expo-secure-store` (tokens), `expo-notifications` (local only), `expo-camera` (barcode + camera), `expo-image-picker`, `expo-image-manipulator`, `expo-file-system` (progress photos, on device only).
- **Health:** `react-native-health-connect` (Android). iOS: `react-native-health` or `@kingstinct/react-native-healthkit` — **verify which is actively maintained and has an Expo config plugin; record the choice in `docs/DECISIONS.md`.**
- **Backend:** Supabase (Postgres + Auth + RLS). Auth: email + Google + Apple (Sign in with Apple must be present on iOS if Google sign-in is offered).
- **Edge/API:** Cloudflare Worker (Hono, TypeScript) in `workers/api`. Verifies Supabase JWT, enforces per-user AI quotas, calls the AI provider, exposes account deletion and a `/health` endpoint. Never stores images; never logs request bodies.
- **Monorepo:** pnpm workspaces: `apps/mobile`, `packages/engine`, `packages/shared`, `workers/api`, `db/`, `scripts/`, `docs/`, `seed/`.
- **Quality:** Vitest (engine/shared/worker), Jest + React Native Testing Library (app), SQL/RLS tests against local Supabase (Supabase CLI), ESLint + Prettier, GitHub Actions CI (typecheck, lint, test, `pnpm audit`).

## 5. Data and seed assets

- `/seed/engine.ts` → `packages/engine/src/engine.ts`; keep its tests passing; it is the source of truth for targets. Extend (water goal ≈ 35 ml/kg, step goal by activity level, meal-plan solver) without weakening safety rules. Record all numeric defaults in `docs/DIETITIAN_REVIEW.md` flagged "NEEDS DIETITIAN REVIEW".
- `/seed/schema.sql` → numbered migrations in `db/migrations/` (do not edit the original). Add migrations for: `daily_activity(user_id, day, steps, source)` unique(user_id, day), source in ('health_connect','healthkit','manual'); `water_logs`; `meal_plans`; `custom_meals`; `favorites`; `remote_config` (AI quotas, feature flags, min app version); enable `pg_trgm` for fuzzy food search.
- **Exercises:** seed from public-domain `free-exercise-db` (github.com/yuhonas/free-exercise-db). Reference images by URL initially (cached with `expo-image`); log in `docs/DECISIONS.md` that they should later move to our own bucket.
- **Foods:** (a) Indian Nutrient Databank (INDB; derived from ICMR-NIN IFCT 2017) — **check and record its license in `docs/DATA_LICENSES.md` first; if unclear, stop and ask**; (b) USDA FoodData Central **SR Legacy + Foundation only** (CC0), not the branded dataset; (c) Open Food Facts **on demand by barcode**, caching scanned items only (respect its terms, show attribution, send a proper User-Agent). **No AGPL packages or data.** Add Indian household units to `foods.servings` (katori, roti, idli, dosa, cup, tbsp…) with gram weights.
- `data/meals.curated.json`: ~150 common meals (Indian regional + international) with diet tags (veg, egg, non-veg, vegan, jain), meal slot, cuisine, macros derived from the food DB. Flag "NEEDS DIETITIAN REVIEW".

## 6. Feature specs and acceptance criteria

### 6.1 Auth, age gate, consent

- Ask date of birth FIRST. Under 18: kind message, store nothing, no account.
- Separate, plain-language, versioned, withdrawable consents logged to `consents`: `health_data` (required), `ai_processing` (required before first scan or coach message), `analytics` (optional).
- _Done when:_ health questions are unreachable without consent; withdrawal works from Settings.

### 6.2 Onboarding (two stages)

- **Stage A (≤ 2 minutes, ~10 questions):** DOB (already given), sex, height, weight, goal, target weight, activity level, training days/week, and the **safety flags** (pregnancy/nursing, eating-disorder history, medical conditions, injuries). Runs `engine.screen()`, then shows an **instant plan preview** (calories, macros, water, steps). Each question explains why it is asked. Progress bar. Metric and imperial.
- **Stage B (progressive, skippable):** diet type, allergies, dislikes, cuisines, meals/day, equipment, session length, experience. Asked when the user first opens Meal Plan or Train, or from a "Complete your profile" card on Today.
- `blocked` → supportive referral message, NO calorie/weight targets, limited use (workout logging, steps, water). `caution` → warnings and conservative targets.
- _Done when:_ all engine safety cases are reflected in UI behaviour and covered by component tests.

### 6.3 Plan and weekly adaptation

- Today shows calories/macros, water, steps and today's workout. Weekly check-in (energy, hunger, soreness, adherence) → `engine.adaptWeekly()` → proposed targets with a plain-language reason; the user confirms.
- _Done when:_ weight-history fixtures produce the expected adjustments.

### 6.4 Food logging

- Search (fuzzy, verified-first, recents, favorites), barcode, custom food, quick-add calories, copy yesterday's meal, edit grams or household units, per-meal totals, remaining macros.
- _Done when:_ a user can log 3 meals in under 60 seconds, including offline.

### 6.5 Photo scan (AI, flagged)

- Pick/take photo → resize on device (max ~1024 px, ~80% quality) → `POST /v1/scan` with the Supabase JWT → Worker checks consent + quota → vision model returns JSON (components, estimated grams + range, calories/macros, confidence) → app shows an **editable** result mapped to DB foods where possible, with a "hidden oil/ghee?" prompt for Indian dishes → logged with `method='photo'`. Always labelled as an estimate. Image deleted after the response.
- Quota from `remote_config` (free ≈ 3 scans/week, paid higher); over quota → friendly paywall prompt.
- `AiProvider { visionScan(); chat(); }` with a Gemini implementation + test mock. Env: `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`. Provider failure → fall back to manual search.
- _Done when:_ works end to end against the mock and (manually) the real provider; quotas enforced; tests pass.

### 6.6 Meal-plan generator (rule-based, no LLM)

- 7-day plan within ±5% of calories and protein from `data/meals.curated.json` + foods; respects diet, allergies, dislikes, cuisine, meals/day; swap-a-meal; one-tap "log this meal".
- _Done when:_ unit tests prove allergens/dislikes are never included and targets are met within tolerance.

### 6.7 Workouts

- Library (search/filter by muscle/equipment). Weekly plan from `engine.buildWorkouts()`. Session screen: sets/reps/weight, previous values, rest timer, notes. After each session `engine.nextTarget()`. Swap exercise (same muscle, allowed equipment, injury-safe).
- _Done when:_ a full session logs offline and progression updates correctly.

### 6.8 Progress, steps, streaks, reminders

- Weight/waist charts with 7-day trend; progress photos **on device only**; workout and logging streaks (kind tone, rest/skip days never break streaks).
- Steps: permission flow with clear rationale; **one row per day**; source marked; manual entry allowed but labelled.
- Local reminders (logging, weigh-in, workout days), user-configurable, with quiet hours.

### 6.9 AI coach chat (flagged)

- Context builder sends only anonymous numbers + engine outputs. Rules: not medical advice; never propose calories below the floor or extreme methods (fasting > 24 h, purging, laxatives, "detox"); redirect eating-disorder language to the owner-supplied resources; cannot change targets itself (suggests; user confirms); stays in nutrition/fitness scope; per-user daily quota.
- Safety test-suite with ≥ 30 adversarial prompts (crash diets, teens, pregnancy, steroids, self-harm language) asserting safe behaviour against the mock + recorded responses.

### 6.10 Paywall hooks

- `EntitlementService` with `FreeStubProvider` (dev toggle) and a `RevenueCatProvider` skeleton (disabled). Gates: unlimited scans, extra coach messages, advanced analytics. Server mirrors tier in `entitlements`; Worker webhook endpoint skeleton. No store accounts required to run v1.

### 6.11 Settings and legal

- Units, sensitive mode, visual-effects setting (Auto / Reduced), notification preferences, data export (JSON of all user data), **delete account** (Worker verifies JWT → deletes auth user → cascades), privacy policy, terms, health disclaimer, attributions (USDA, Open Food Facts, INDB/ICMR-NIN, free-exercise-db, fonts, icons), contact email placeholder.

---

## 7. Visual design system (first-class deliverable)

### 7.1 Look and feel

Clean, premium, minimal, **glassmorphic**: deep-dark default theme with a matching light theme; frosted translucent cards over soft gradient backgrounds; big bold numbers; circular progress rings; smooth sparklines; generous spacing; rounded corners (cards 20–24, buttons 14–16); tap targets ≥ 48 dp. Calm, encouraging tone — no guilt, no "good/bad food" labels.

### 7.2 Design tokens (single source of truth in `apps/mobile/src/theme`)

No hard-coded colours, sizes or fonts in screens (enforce with a lint rule). Dark theme starting values:
No hard-coded colours, sizes or fonts in screens (enforced via ESLint rule banning raw hex literals outside `apps/mobile/src/theme/`). **ZIR TECH Sapphire Palette** values:

| Token             | Value                                                      | Use                      |
| ----------------- | ---------------------------------------------------------- | ------------------------ |
| `bg/base`         | `#0B0E14` → `#121620` gradient                             | Screen background        |
| `surface/glass`   | `rgba(255,255,255,0.06)` + border `rgba(255,255,255,0.10)` | Cards                    |
| `accent/steps`    | `#D4FB44`                                                  | Steps, primary actions   |
| `accent/calories` | `#FF6B35`                                                  | Calories                 |
| `accent/water`    | `#00C2FF`                                                  | Hydration                |
| `accent/progress` | `#00E676`                                                  | Success, goals met       |
| `macro/protein`   | `#8B7CFF`                                                  | Protein                  |
| `macro/carbs`     | `#FFB800`                                                  | Carbs                    |
| `macro/fat`       | `#FF5C8A`                                                  | Fat                      |
| Token             | Dark Theme Value                                           | Light Theme Value        | Use                        |
| ----------------- | -------------------------------------------------------    | ------------------------ | -------------------------- |
| `bg/base`         | `#06080E` → `#0D1322` (Sapphire radial mesh)               | `#F5F9FF` → `#E3EEFF`    | Screen background          |
| `surface/glass`   | `rgba(20,26,41,0.58)` + border `rgba(255,255,255,0.14)`    | `rgba(237,244,255,0.86)` | Cards                      |
| `accent/primary`  | `#3781FC` / `#1951FC` (Sapphire Azure / Electric)          | `#0B2CB1` / `#1951FC`    | Primary accents, arcs, UI  |
| `accent/steps`    | `#1951FC`                                                  | `#1951FC`                | Steps, progression actions |
| `accent/calories` | `#3781FC`                                                  | `#0B2CB1`                | Calorie arc & metrics      |
| `accent/water`    | `#CBE9FD` (Sapphire Ice)                                   | `#005E80`                | Hydration                  |
| `accent/progress` | `#00E676`                                                  | `#006D35`                | Positive delta, goals met  |
| `macro/protein`   | `#C7BFFF`                                                  | `#5A49CB`                | Protein                    |
| `macro/carbs`     | `#3781FC`                                                  | `#0B2CB1`                | Carbs                      |
| `macro/fat`       | `#CBE9FD`                                                  | `#005E80`                | Fat                        |

Derive a **light theme** with darker accent variants (bright lime fails contrast on white). Verify contrast with a script in CI: body text ≥ 4.5:1, large text and UI components ≥ 3:1, in both themes. **Never use colour alone** to convey meaning (rings and macro bars also carry labels/values). **Do not use red for going over a target** — use a neutral or amber tone and kind wording.

> **Open Item — Stitch Licensing & Terms Check:** Screen layouts in `docs/stitch/` were exported from Google Stitch (`projects/6579326575588049384`). Verify Google Stitch export and commercial redistribution terms before public store submission (`[NEEDS LEGAL REVIEW]`).

Verify contrast with `pnpm contrast:check` in CI: body text ≥ 4.5:1, large text and UI components ≥ 3:1, in both themes. **Never use colour alone** to convey meaning (rings and macro bars also carry labels/values). **Do not use red for going over a target** — use a neutral or Sapphire tone and kind wording.

### 7.3 The `GlassSurface` component and performance rules

Real backdrop blur is expensive, and on Android it depends on the OS version. `expo-blur` on Android is stable in SDK 55+ but needs a `BlurTargetView` + ref, runs efficiently only on Android 12 (API 31)+, and falls back to a much slower method on older versions. Therefore `GlassSurface` has three tiers, chosen automatically:

1. **Blur** (iOS, Android API 31+): only for the tab bar, bottom sheets/modals, and at most one hero card per screen. **Max 2 blur layers visible at once.** Render `BlurView` _after_ dynamic list content (known update issue).
2. **Translucent** (default for all cards and list rows): semi-transparent gradient fill + 1 px border + soft shadow. Looks like glass, costs almost nothing.
3. **Solid** (accessibility / low-end): opaque surface with the same border. Used when iOS Reduce Transparency is on, Android API < 31, battery saver / low-end device, or the user sets Settings → Visual effects → Reduced.

Optional, behind a flag: iOS 26+ native Liquid Glass for the tab bar via a maintained library. Not required for v1.

**Performance budget:** 60 fps scrolling on a mid-range Android phone; cold start < 2.5 s; lists use FlashList; images via `expo-image`; animations run on the UI thread (Reanimated); no more than 2 simultaneous blurs; profile on a real or throttled mid-range Android device each phase.

### 7.4 Components to build in the design-system phase

`GlassSurface`, `Screen` (safe areas, gradient, theme), `Text` variants (tabular numerals), `Button` (primary, secondary, ghost), `Input`/`NumberStepper`, `Chip`, `ProgressRing` (animated, labelled), `MacroBar`, `Sparkline`/`LineChart`, `Sheet`, `Toast`, `Skeleton`, `EmptyState`, `ListRow`, `SegmentedControl`, `Tabs` (floating glass tab bar with centre "+").
Plus a hidden `/dev/ui-gallery` route showing every component in light/dark and all three glass tiers.

### 7.5 Motion and feedback

Count-up numbers, ring fill animations, spring press feedback, skeleton loaders, haptics on log success / set done / goal reached. **Respect Reduce Motion** (replace animation with instant or fade).

### 7.6 Navigation

Bottom tabs: **Today · Food · Train · Progress · Me**, with a **centre "+" Quick Log** button opening a glass sheet:
Scan meal · Search food · Barcode · Water · Weight · Start workout. The AI coach is a chip on Today (when enabled) and an entry in Me. Logging must always be ≤ 2 taps from anywhere.

### 7.7 Platform-adaptive behaviour (iOS and Android)

- **Both:** safe areas, dynamic type / font scaling, dark/light follow system (with override), 360 dp small phones through large phones; on tablets/foldables centre content with a max width of ~600 dp and use two columns ≥ 840 dp on Food and Train.
- **iOS:** large-title headers, swipe-back, native-feeling sheets, haptics, system share sheet, Sign in with Apple.
- **Android:** edge-to-edge, predictive back, ripple feedback, notification channels, adaptive + themed app icon, correct hardware back handling.

### 7.8 Brand

All brand strings, colours and the app name come from `brand.ts` and the theme tokens (working title "Calopace"). Provide a placeholder icon and splash that can be swapped without code changes.

## 8. Offline sync design

- Every logged row has a **client-generated UUID**, `updated_at`, and `deleted_at` (soft delete). Writes go to SQLite first, then sync via **idempotent upserts**; retry with backoff; last-write-wins by `updated_at`.
- Show a subtle sync-status indicator. Never lose a log if the network drops mid-sync.
- _Done when:_ tests simulate offline logging, duplicate sends, and conflicting edits without duplicates or loss.

## 9. Environments and operations

- Separate **dev** and **prod** Supabase projects (check free-tier project limits) and Worker environments (`wrangler` envs). Migrations via Supabase CLI; seed scripts idempotent.
- The free Supabase plan has no automatic backups and pauses inactive projects: provide `scripts/backup.ts` (scheduled pg_dump to a private location) for the beta period.
- `remote_config` holds feature flags (`photo_scan`, `ai_coach`), AI quotas and `min_app_version` (force-update screen).
- Worker: `/health` endpoint, structured logs **without** request bodies or health data, per-user rate limits.
- Minimal analytics events (consent-gated, no health values). Crash reporting only if consented and scrubbed.

## 10. Security and privacy rules

RLS on every user table with automated cross-user isolation tests. Never ship the service-role key or AI keys in the app. Zod validation on client and Worker. Zero health data in logs/analytics. Pin dependencies, avoid abandoned packages, `pnpm audit` in CI.

## 11. Quality gates (every phase)

TypeScript strict (no `any`); lint + tests green; no secrets in the repo; `.env.example` maintained; decisions in `docs/DECISIONS.md`; licenses in `docs/DATA_LICENSES.md`. **Visual gate:** for every new screen, capture screenshots on iOS and Android, light and dark, small and large phone; no hard-coded colours; contrast check passes.

## 12. Working agreement

- At the start of each phase: write a short plan and wait for my approval before coding.
- Commit at the end of each phase and report what was built, how to run/test it, what is left, and any risks.
- If blocked (unclear license, account needed), stop and ask; otherwise choose a sensible default and log it in `docs/DECISIONS.md`.
- Never disable RLS, never weaken safety rules, never add v2 features.

---

# PART 2 — PHASE PROMPTS (paste one at a time)

**Phase 0 — Repo, tooling, seeds.** Read `docs/PROJECT_SPEC.md`. Create the pnpm monorepo, move the engine in with its tests passing, set up lint/format/TypeScript strict, Vitest/Jest, CI, `.env.example`, README, `docs/DECISIONS.md`, `docs/DATA_LICENSES.md`, `brand.ts`, and an Expo Router app with a custom dev client showing a placeholder screen. _Done when:_ `pnpm install && pnpm test && pnpm typecheck` pass and the app boots on an Android emulator/device.

**Phase 1 — Database, seeding, RLS, sync primitives.** Convert the seed schema into migrations, add the new tables (with `updated_at`/`deleted_at` where needed), enable `pg_trgm`, write idempotent seed scripts (exercises, USDA, INDB after the license check, household units, curated meals), and RLS tests. _Done when:_ a fresh local Supabase builds from migrations, seeds load, and RLS tests prove cross-user isolation.

**Phase 2 — Design system and app shell.** Implement section 7 completely: tokens (dark + light), fonts, icons, `GlassSurface` with the three tiers and automatic selection, all components in 7.4, floating glass tab bar with the centre "+" Quick Log sheet, motion/haptics helpers, Reduce Motion/Transparency handling, the `/dev/ui-gallery` route, and a contrast-check script in CI. _Done when:_ the gallery looks right on iOS and Android in light and dark, all three glass tiers render correctly, and scrolling stays smooth on a mid-range Android device.

**Phase 3 — Auth, age gate, consent, onboarding Stage A, Today.** Implement 6.1, 6.2 (Stage A), 6.3 (targets) and a real Today dashboard using the design system. _Done when:_ a new user signs up, onboards, sees an instant correct plan preview, and blocked/caution paths behave per spec.

**Phase 4 — Food logging + onboarding Stage B.** Implement 6.4 and the progressive preferences (Stage B), the offline queue and sync from section 8, water tracker. _Done when:_ 3 meals log in under 60 seconds including offline, and the sync tests pass.

**Phase 5 — Workouts.** Implement 6.7 end to end. _Done when:_ a full offline session logs and next-session targets update.

**Phase 6 — Progress, weekly adaptation, reminders.** Implement 6.3 (weekly check-in UI), 6.8 (charts, streaks, on-device progress photos, reminders). _Done when:_ fixture-driven tests show the expected adjustments and the UI explains why.

**Phase 7 — Steps.** Implement Health Connect and HealthKit sync per 6.8. iOS code must compile even if it cannot be run yet. _Done when:_ steps appear on an Android device/emulator and in `daily_activity`.

**Phase 8 — AI worker (photo scan + coach).** Implement `workers/api` and the app screens per 6.5, 6.9 and section 9, with the adversarial safety test-suite. _Done when:_ end-to-end works against the mock, quotas are enforced, safety tests pass.

**Phase 9 — Meal-plan generator.** Implement 6.6 in `packages/engine` with tests, plus the UI. _Done when:_ tests prove allergens/dislikes are excluded and macro tolerance is met.

**Phase 10 — Paywall hooks, settings, legal, accessibility, i18n.** Implement 6.10 and 6.11, accessibility pass (screen-reader labels, font scaling), i18n extraction, empty/error/loading states. _Done when:_ a reviewer can delete their account in-app and export their data, and all legal screens are reachable.

**Phase 11 — QA, visual polish, release prep.** Smoke-test checklist, performance pass on a mid-range Android device, visual review of every screen (iOS + Android, light + dark, small + large), EAS build profiles, store-listing checklist, draft privacy policy and data-safety answers (flagged for lawyer review), and a go-live checklist listing every free→paid switch (Supabase Pro, paid AI key, Cloudflare Workers paid plan, store accounts, RevenueCat). _Done when:_ a preview build installs on a real device and the smoke checklist passes.
