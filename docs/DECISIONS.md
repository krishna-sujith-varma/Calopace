# Calopace Architecture Decision Records (ADR)

## ADR-001: Monorepo Architecture with pnpm Workspaces

- **Status:** Accepted
- **Context:** We need a unified repository for `apps/mobile` (Expo React Native), `packages/engine` (deterministic calculation brain), `packages/shared` (types, schemas, brand), `workers/api` (Cloudflare Worker Hono API gateway), and `db` (Supabase migrations).
- **Decision:** Use `pnpm` workspaces. It provides strict symlink isolation, prevents phantom dependencies, saves disk space, and integrates cleanly with Turborepo or GitHub Actions.
- **Consequences:** All shared code must be structured as internal workspace packages (`@calopace/engine`, `@calopace/shared`) with clean build and type definitions.

---

## ADR-002: Working Title & Brand Token Architecture (`brand.ts`)

- **Status:** Accepted
- **Context:** The app name "Calopace" is a working title. Branding, store listing strings, URLs, and support addresses must be easy to re-brand without sweeping code modifications.
- **Decision:** Centralize all branding identity strings in `packages/shared/src/brand.ts` (re-exported to `apps/mobile/src/brand.ts`).
- **Consequences:** All UI titles, disclaimers, store prompts, and notifications must reference `BRAND.name`, `BRAND.tagline`, etc., instead of hard-coded strings.

---

## ADR-003: Deterministic Plan Engine vs. LLM Separation

- **Status:** Accepted
- **Context:** Nutrition and fitness calculations must be accurate, medically defensible, reproducible, and safe. LLMs hallucinate numbers and cannot be trusted with calorie floors or medical screening.
- **Decision:** `packages/engine` is 100% deterministic TypeScript (Mifflin-St Jeor, TDEE multipliers, macro splits, clinical screening rules). The LLM is restricted to: (1) photo food recognition, (2) plain-language plan explanations, and (3) conversational coach Q&A inside guardrails.
- **Consequences:** Unit tests can prove exact numerical compliance, safety thresholds, and edge-case handling independently of any AI service.

---

## ADR-004: HealthKit and Health Connect Integration

- **Status:** Accepted
- **Context:** Mobile apps need daily step counts from Apple HealthKit (iOS) and Google Health Connect (Android).
- **Decision:**
  - **Android:** Use `react-native-health-connect` with native permissions and granular rationale.
  - **iOS:** Use `@kingstinct/react-native-healthkit` as it provides active Expo config plugin support, TypeScript bindings, and compatibility with the Expo New Architecture and Custom Dev Clients.
- **Consequences:** Cannot use standard Expo Go; requires Expo Prebuild and Custom Dev Client (`npx expo run:android` / `npx expo run:ios`).

---

## ADR-005: 3-Tier Glassmorphic Rendering Engine (`GlassSurface`)

- **Status:** Accepted
- **Context:** Full backdrop blur (`BlurView`) on Android is computationally expensive and lags on devices below Android 12 (API 31). Android mid-range devices must maintain 60 FPS scrolling.
- **Decision:** Implement `GlassSurface` with 3 dynamic tiers:
  1. **Tier 1 (Blur):** Native blur for iOS and Android API 31+. Restricted to floating tab bar, bottom sheets, and max 1 hero card per screen. Max 2 simultaneous blur layers.
  2. **Tier 2 (Translucent):** Semi-transparent gradient fill (`rgba(255,255,255,0.06)`), 1px border (`rgba(255,255,255,0.10)`), and subtle drop shadow. Default for all cards.
  3. **Tier 3 (Solid):** Opaque surfaces for devices with Reduce Transparency enabled, low battery mode, or Android < API 31.
- **Consequences:** Delivers a consistent aesthetic while strictly adhering to the 60 FPS performance budget.

---

## ADR-006: Offline-First SQLite Sync Engine

- **Status:** Accepted
- **Context:** Users log food, water, and workouts in gym basements or low-connectivity environments. Logging must never fail or block the UI.
- **Decision:**
  - Client generates random UUIDv4 for every entity.
  - Local database (`expo-sqlite`) acts as the single source of truth for immediate reads and writes.
  - Background sync pushes changes using idempotent upserts (`updated_at`, `deleted_at` soft deletes).
  - Conflict resolution: Last-write-wins by timestamp.
- **Consequences:** Complete offline resilience; zero data loss during network dropouts.

---

## ADR-007: Exercise Library Media Caching

- **Status:** Accepted
- **Context:** The public domain `free-exercise-db` contains exercise descriptions and demonstration GIF/images.
- **Decision:**
  - In Phase 0-5, reference demonstration media via remote GitHub raw URLs, cached aggressively via `expo-image` disk and memory cache.
  - Prior to public production launch, migrate all media assets to our own Cloudflare R2 / Supabase Storage bucket with custom CDN to eliminate third-party availability risks.
- **Consequences:** Eliminates external CDN bandwidth costs during development while providing offline caching for users.

---

## ADR-008: Expo SDK 58 Upgrade, Android Target SDK 36, and `BlurTargetView`

- **Status:** Accepted
- **Context:** Google Play requires new apps and updates to target Android 16 (`targetSdkVersion` 36+) as of August 31, 2026. Additionally, `expo-blur` on modern Expo SDKs replaced `experimentalBlurMethod` on Android with explicit `blurTarget` (`BlurTargetView`) + `blurMethod="dimezisBlurViewSdk31Plus"` to prevent frame drops and coordinate desynchronization.
- **Decision:**
  - Upgrade `@calopace/mobile` to latest stable **Expo SDK 58** (`expo ~58.1.0`, React Native `0.88.1`, React `19.3.0`) with `expo-build-properties` enforcing `compileSdkVersion: 37` (required by Expo SDK 58 Android AAR metadata) and `targetSdkVersion: 36` in `apps/mobile/app.json`.
  - Remove legacy `newArchEnabled` from `app.json` (New Architecture is default in SDK 58).
  - Wrap sibling backdrop layers (`SapphireBackdrop`) inside `BlurTargetView` in `Screen.tsx` and provide its ref through `BlurTargetContext` to `GlassSurface` / `GlassBar`, using `blurMethod="dimezisBlurViewSdk31Plus"` on Android 12+ (`API 31+`) while keeping the 3-tier fallback (`solid` on Reduce Transparency or Android `< API 31`).
- **Consequences:** Full Google Play API 36 compliance, zero deprecated blur warnings, and clean `expo-doctor` health across Android and iOS builds.

---

## ADR-009: Email/Password Authentication & Pending Social OAuth Providers

- **Status:** Accepted
- **Context:** Batch 3A-1 replaces the local `demo-user-1` stub with real Supabase authentication backed by `expo-secure-store` (chunked for tokens exceeding ~2 KB). Social sign-in flows require external Apple Developer / Google OAuth client setup not yet provisioned for dev/release builds.
- **Decision:**
  - Use Supabase **Email + Password** sign-up and sign-in stored via a chunked `expo-secure-store` adapter (`apps/mobile/src/lib/secureStorage.ts`), and remove the `'demo'` / `'demo-user-1'` auth path.
  - **Pending:** Google Sign-In and Apple Sign-In are skipped for now and deferred until OAuth client IDs and Apple Developer credentials are configured.
- **Consequences:** Real multi-user isolation, persistent encrypted session tokens, and live Supabase RLS enforcement work immediately without OAuth blockers.

---

## ADR-010: Migrate Gemini AI Model from `gemini-1.5-flash` to `gemini-2.5-flash`

- **Status:** Accepted
- **Context:** `gemini-1.5-flash` is retired/superseded. `AI_API_KEY` is stored strictly as a Cloudflare Worker secret (not present in the local shell environment), so the live `/v1beta/models` listing could not be queried from the agent terminal without exposing the key.
- **Decision:** Set `AI_MODEL = "gemini-2.5-flash"` in `workers/api/wrangler.toml` (development, `dev`, and `production`). `gemini-2.5-flash` is Google's current low-cost, stable Flash-class successor supporting structured JSON output and multimodal food scanning. (For ultra-low-cost text-only workloads, `gemini-2.5-flash-lite` can be substituted later.)
- **Owner Verification:** From your own PowerShell terminal, you can list the exact models enabled for your key with:
  `(Invoke-RestMethod "https://generativelanguage.googleapis.com/v1beta/models?key=$env:AI_API_KEY").models | Select-Object name, displayName`
- **Consequences:** The Worker uses a supported Flash-class model once redeployed with `npx wrangler deploy --env dev`. The free Gemini key remains strictly development-only.

---

## ADR-011: Upgrade `AI_MODEL` to `gemini-3.5-flash-lite` & Align Gemini 3.x Request Format

- **Status:** Accepted
- **Context:** `gemini-2.5-flash` is being deprecated and replaced by Google's `gemini-3.5-flash-lite` for low-latency, high-throughput structured JSON extraction.
- **Gemini 3.x / Flash-Lite Request Format Changes:**
  - Use `thinkingConfig: { thinkingLevel: 'MINIMAL' }` instead of legacy integer `thinkingBudget` (sending both triggers HTTP 400).
  - Omit custom `temperature`, `topP`, and `topK` (ignored by `gemini-3.5-flash-lite`) and omit `frequencyPenalty`/`presencePenalty` (rejected with an error).
  - Keep `systemInstruction`, `responseMimeType: 'application/json'`, and ensure `contents` always ends with `role: 'user'`.
  - Skip any response parts marked `thought: true` when extracting JSON text.
- **Decision:** Set `AI_MODEL = "gemini-3.5-flash-lite"` in `workers/api/wrangler.toml` and update `GeminiAiProvider` in `workers/api/src/providers/ai.ts` with matching mocked unit tests in `workers/api/src/__tests__/gemini-provider.test.ts`.
- **Consequences:** Lower cost and latency, full compatibility with Gemini 3.x API rules, and strict Zod rejection of any calorie/macro fields inside proposals. Redeploy with `npx wrangler deploy --env dev`.

---

## ADR-012: Frozen Eval Sets Registry & Tuned-vs-Unseen Policy

- **Status:** Accepted (owner decision, 2026-12-23)
- **Context:** `docs/ai-sentences-v1.json` was written as an unseen accuracy test, but parser fixes were iterated against it (first run 44%, final 100%), so it is now a tuned set and must never again be reported as a blind-test result. The same lifecycle applies to every `docs/*queries*.json` eval file.
- **Decision:** All five eval JSON files (`ai-sentences-v1`, `held-out-queries`, `held-out-exercise-queries`, `everyday-foods-queries`, `everyday-foods-queries-v2`) are frozen byte-identical, listed in `.prettierignore`, and registered with their tuned status in `docs/EVAL_SETS.md`. A fresh unseen set is written before each release, run once, then retired into the registry.
- **Consequences:** Eval files never drift through reformatting; accuracy claims come only from fresh unseen sets.

---

## ADR-013: Stacked-Branch Chain Merged into `main` (tag `backup-before-main-merge`)

- **Status:** Accepted (owner-approved merge, 2026-12-23)
- **Context:** All work since 2026-12-08 lived on a chain of 12 stacked task branches fully contained in `gemini-35-flash-lite-and-eval` (79 commits ahead of `main`); `main` was stale.
- **Decision:** Tagged the pre-merge head as `backup-before-main-merge`, then merged the chain into `main` with a regular `--no-ff` merge (history preserved, no force push, no rewriting). Old task branches are kept until the combined phone test passes. Nothing is pushed or deployed without an explicit owner step.
- **Consequences:** `main` is the working base again; new tasks branch from `main` one at a time; rollback point exists at the tag.

---

## ADR-014: Dev Coach Quota Raised to 200/day for Live Testing

- **Status:** Accepted (owner decision, 2026-12-23)
- **Context:** Live AI testing on the dev Worker needs far more than 5 coach messages per day.
- **Decision:** `FREE_DAILY_COACH_MESSAGE_QUOTA = 200` in `wrangler.toml` `[vars]` and `[env.dev.vars]`. `[env.production.vars]` stays at 5.
- **Consequences:** Dev/live-AI phone testing is not quota-blocked; production free-tier cost stays protected.

---

## ADR-015: Enforce LF Line Endings via `.gitattributes`

- **Status:** Accepted (2026-12-23)
- **Context:** The repo content is stored 100% LF and Prettier (`endOfLine: lf`) checks it. This Windows PC has `core.autocrlf=true`, so the `git checkout main` for the 2026-12-23 merge rewrote 207 working-tree files to CRLF and broke `pnpm format:check` on 174 files with zero content changes.
- **Decision:** Add `.gitattributes` with `* text=auto eol=lf` so every checkout writes LF on all platforms; re-normalize the worktree after the fix.
- **Consequences:** `pnpm format:check` is stable across fresh checkouts on Windows/macOS/Linux; no more silent CRLF churn.

---

## ADR-016: Placeholder App Logo Requires Originality & Trademark Check

- **Status:** Accepted (placeholder only, 2026-12-24)
- **Context:** The generated Calopace logo assets (`apps/mobile/assets/icon.png`, `adaptive-icon.png`, `splash-icon.png`) were added so the dev build shows a branded icon instead of the default Expo/Android icon.
- **Decision:** Keep the generated logo strictly as a **placeholder** during development and internal testing.
- **Consequences:** Before any public App Store or Google Play submission, complete an originality review and trademark clearance check (or replace it with a professionally commissioned final mark) and update `docs/DATA_LICENSES.md` with its final license/ownership status.
