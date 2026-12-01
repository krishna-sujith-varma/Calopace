# Calopace — Phase Report & Resume Checkpoint

> **Policy:** Every cell in the Status column must be backed by a command output or file reference.
> "Looks like it works" is not evidence. If a check has not been run, the status is **NOT VERIFIED**.

**Last updated:** 2026-12-01 (Paused after Batch 3A-1)  
**Reference spec:** `docs/PROJECT_SPEC.md` v1.1

---

## Verified Baseline (2026-12-01)

| Package / suite       | Runner            | Result                   | Evidence                                                                                                    |
| :-------------------- | :---------------- | :----------------------- | :---------------------------------------------------------------------------------------------------------- |
| `packages/engine`     | Vitest 5.1.2      | **41 passed**            | `engine.test.ts` (33) + `workouts.test.ts` (8)                                                              |
| `packages/shared`     | Vitest 5.1.2      | **5 passed**             | `utils.test.ts` (5)                                                                                         |
| `workers/api`         | Vitest 5.1.2      | **16 passed, 1 skipped** | `health.test.ts` (16 unit/security/35 adversarial/PII tests pass; skipped = opt-in `runLiveAuth` at L993)   |
| `db/tests`            | Vitest 5.1.2      | **8 passed**             | Live DEV Supabase `amfgusrbqoxfgnzngpxv`: 15 user tables + 3 catalogs + 15-table delete cascade             |
| `apps/mobile`         | Jest + RNTL       | **12 passed**            | `safety-and-ui.test.tsx` (7) + `auth-and-isolation.test.tsx` (5)                                            |
| Root Workspace Checks | pnpm / Expo / tsx | **PASS (exit 0)**        | `format:check`, `lint`, `typecheck`, `contrast:check` (16/16), `expo-doctor` (20/20), `expo export android` |

---

## Completed Through 2026-12-01

### Engine & Clinical Logic (Batch 1 Part A)

- Ported `splitFor`, `buildWorkouts`, `buildPlan`, and `weeklySlope` into `packages/engine/src/workouts.ts`.
- Merged clinical rules in `packages/engine/src/engine.ts` (`sex='other'`, `pregnancy_nursing` blocked across all goals, `age > 65` caution, `underweight_target` BMI `< 18.5` block, bodyweight `0.5%/wk` deficit capped at `25%` TDEE and `1,000` kcal/day >= floor).
- 500-profile differential report saved in `scripts/diff_engines.ts` and `scripts/differential_report.md` (`0/325` calorie diffs `>5%`; remaining `164` status diffs are intended extra cautions).
- All rules recorded as `[NEEDS DIETITIAN REVIEW]` in `docs/DIETITIAN_REVIEW.md`.

### DEV Database & RLS (Batch 1 Part B)

- Created `db/migrations/007_rls_and_security_hardening.sql` (and synced `supabase/migrations/001`–`007`).
- Pushed `001`–`007` to DEV Supabase (`amfgusrbqoxfgnzngpxv`, region `ap-northeast-2`), seeded catalog data, ran `supabase db lint`, and passed 8/8 live two-user/anon RLS & account-deletion tests.

### Cloudflare Worker Hardening (Batch 2 Part A — NOT deployed)

- Hardened `workers/api/src/` (`index.ts`, `imageValidation.ts`, `safety.ts`, `providers/ai.ts`) for `AUD-005, 010, 011, 012, 013`: CORS allowlist, per-IP/user rate limits, security headers, sanitized 500 handler, `/v1/scan` binary magic-byte/size/dimension validation, `GeminiAiProvider` `x-goog-api-key` + `15s` timeout + `systemInstruction` + Zod validation, 35 adversarial prompt blocks, and Canary PII tests.

### Mobile App, Dev Build & Batch 3A-1 (`apps/mobile`)

- Built & installed first Android dev client APK (`com.calopace.app`, build `f447269f-6ec0-4e59-af09-5b2d29f7e821`) and fixed Android Fabric `BlurView` clipping (`GlassSurface.tsx`, `GlassCard.tsx`, `Screen.tsx`) and Auto Glass translucent elevation bars (`GlassSurface.tsx`, `WeekAdherenceStrip.tsx`).
- Installed native modules for the upcoming single rebuild: `expo-sqlite`, `expo-secure-store`, `expo-camera`, `expo-image-picker`, `expo-image-manipulator`, `expo-notifications`, `expo-file-system`, `react-native-health-connect` (plus `app.json` plugins and `src/lib/health.ts` keeping iOS HealthKit compilation intact).
- Implemented chunked `expo-secure-store` token storage (`src/lib/secureStorage.ts`, `src/lib/supabase.ts`), real email+password auth (`app/onboarding.tsx`, `app/_layout.tsx`, `app/index.tsx`), Supabase persistence for `profiles`, `consents`, and `user_targets` (`src/lib/sessionData.ts`), Settings consent withdrawal (`app/(tabs)/me.tsx`), and full removal of hard-coded demo data with cross-user store isolation (`src/stores/`).
- Recorded Google & Apple Sign-In as pending in `docs/DECISIONS.md` (ADR-009).

---

## Where We Paused & Exact Next Steps (Tomorrow)

1. **Before testing Batch 3A-1 on phone (DEV Supabase Dashboard):**
   - In Supabase Dashboard (`amfgusrbqoxfgnzngpxv`) → **Authentication → Providers → Email**, toggle **OFF "Confirm email"** for DEV so new test sign-ups get an immediate session.
2. **Batch 3A-2 (Offline SQLite + Sync — Phases 4–6):**
   - Build `expo-sqlite` local persistence + idempotent Supabase sync for food logs, water logs, workout sessions/sets, weight logs, and check-ins.
3. **Batch 3B (Health Connect Live Steps — Phase 7):**
   - Wire `react-native-health-connect` daily step reading + `daily_activity` sync in `src/lib/health.ts` and `Today`.
   - Run **one new Android EAS `development` APK build** (`npx eas-cli build --profile development --platform android` from `apps/mobile`) so all 8 newly added native modules compile into the phone APK, then test live auth, onboarding, consent withdrawal, SQLite sync, and Health Connect steps on device.
4. **Batch 3C (AI Worker Deploy & Wiring — Phase 8):**
   - Set Cloudflare Worker secrets, deploy `workers/api`, and wire `coach.tsx` and Food Photo Scan (`expo-camera` + `expo-image-manipulator`) to `/v1/coach` and `/v1/scan`.
5. **Batch 4 (Meal-Plan Solver, Compliance & Release — Phases 9–11):**
   - Expand `data/meals.curated.json` + deterministic meal-plan solver, wire in-app `DELETE /v1/account`, JSON data export, legal screens, RevenueCat hooks, i18n, verify `EXPO_PUBLIC_*` vars in Expo Dashboard for `development`/`preview`/`production`, and obtain clinical sign-off on `docs/DIETITIAN_REVIEW.md` before `preview`/`production` builds.
