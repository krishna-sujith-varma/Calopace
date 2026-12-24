# Calopace — Launch & Ongoing Maintenance Checklist

A plain-language, step-by-step checklist to launch Calopace **securely** and keep it safe after launch. Check off every item before releasing publicly to Google Play (and later Apple App Store).

---

## Phase 1: Finish Core Development & Verification

- [ ] Merge `fix/coach-status-bar-offline-hint` into `main` once all checks pass.
- [ ] Complete the full combined phone checklist on a real Android phone (all 134 steps in `docs/`).
- [ ] Test **Today**, **Food**, **Train**, **Progress**, **Me**, and **Ask AI Coach** offline (airplane mode) and online.
- [ ] Verify Health Connect steps tracking on:
  - [ ] Android 14+ (built-in Health Connect)
  - [ ] Android 13 (Play Store Health Connect app, installed & not installed paths)
  - [ ] Permission denied, permission revoked later, and `"Why is this 0?"` help
  - [ ] Manual entry overwrite confirmation (`"Replace measured steps?"`)
- [ ] Verify **steps calories** and **active/workout burn** are always shown separately with the walk/run overlap note.
- [ ] Verify **blocked** and **sensitive** accounts never see calorie, macro, or weight numbers anywhere (Today, Progress, Coach, Quick text log).
- [ ] Confirm **no developer-only controls** appear in a release build (`__DEV__` guards on dev gallery & debug Pro toggle).
- [x] Run automated checks on `stitch-ui-exact-parity` (verified 2026-12-24; re-run on `main` after merge):
  - [x] `pnpm format:check` (formatted `docs/PHONE_CHECKLIST_COMBINED.md` — all clean except re-check after edit)
  - [x] `pnpm lint` (exit 0)
  - [x] `pnpm typecheck` (exit 0 — all 4 packages)
  - [x] `pnpm test` (shared 5/5, engine 81/81, worker 25/25 + 1 skipped, mobile 21/21 suites / 91/91 tests, live DB RLS 9/9)
  - [x] `pnpm benchmark:check` (200/200 foods, 100/100 exercises, 154/154 everyday foods — 0 misses)
  - [x] `pnpm contrast:check` (16/16 WCAG checks)
  - [~] In `apps/mobile`: `npx expo-doctor` (19/20 passed — 16 minor/patch SDK 58 updates pending owner approval) and `npx expo export --platform android` (**PASS**, Hermes bundle 13 MB)

---

## Phase 2: Clinical, Legal & Data License Sign-Off (Before Public Launch)

- [ ] **Dietitian review** (`docs/DIETITIAN_REVIEW.md`): approve calorie floors, macro splits, steps-based calorie estimate, and safety rules.
- [ ] **Trainer review** (`docs/TRAINER_REVIEW.md`): approve workout splits, progression rules, Epley 1RM (1–10 reps only), and step goals by activity level.
- [ ] **Lawyer review** of all drafts in `docs/legal/`:
  - [ ] `PRIVACY_POLICY.md` (host publicly at a stable HTTPS URL)
  - [ ] `TERMS_OF_SERVICE.md` (host publicly)
  - [ ] `HEALTH_DISCLAIMER.md`
  - [ ] `DATA_SOURCES_AND_ATTRIBUTIONS.md` (USDA CC0, free-exercise-db, Open Food Facts ODbL, Inter, Plus Jakarta Sans, Lucide)
- [ ] Replace placeholder support email (`support@calopace.app`) with a real monitored inbox.
- [ ] Verify **helpline numbers** in `config/helplines.*.json` for every supported country (never hard-code in app code).
- [ ] Confirm all food data licenses (`docs/DATA_LICENSES.md`):
  - [ ] USDA FoodData Central (CC0) OK
  - [ ] Open Food Facts (ODbL share-alike) kept strictly as a **separate** barcode layer with attribution
  - [ ] Confirm no restricted datasets (INDB / UK CoFID / NCCDB) are bundled without written permission.

---

## Phase 3: Production Backend & Security Setup

### A. Create a CLEAN Production Supabase Project

- [ ] Create a **brand-new** production Supabase project (do **not** reuse DEV).
- [ ] Push all numbered SQL migrations from `supabase/migrations/` / `db/migrations/` to production.
- [ ] Confirm **Row Level Security (RLS)** is enabled on **every** user table (never disabled).
- [ ] Turn **Confirm email = ON** in **Authentication → Providers → Email**.
- [ ] Set **Minimum password length = 10**.
- [ ] Add `calopace://reset-password` to **Authentication → URL Configuration → Redirect URLs**.
- [ ] Confirm the Reset Password email template uses `{{ .ConfirmationURL }}`.
- [ ] Enable **automated daily database backups** in Supabase (verify restore procedure once).
- [ ] Run the live RLS & account deletion test suite against production using disposable test users, then delete the test users.

### B. Deploy Production Cloudflare Worker (`calopace-api`)

- [ ] Switch from the **free development Gemini key** to a **paid / production Gemini API key** with billing alerts set.
- [ ] Verify `workers/api/wrangler.toml` `[env.production.vars]`:
  - [ ] `ENVIRONMENT = "production"`
  - [ ] `AI_PROVIDER = "gemini"`
  - [ ] `AI_MODEL = "gemini-3.5-flash-lite"` (confirm model is active and not deprecated)
  - [ ] Strict `CORS_ALLOWED_ORIGINS` (production domain only — no `localhost`)
  - [ ] Appropriate free/pro quotas and `MIN_APP_VERSION`
- [ ] Set the 4 **production** secrets with `npx wrangler secret put <NAME> --env production` (never paste into chat or git):
  - [ ] `AI_API_KEY`
  - [ ] `SUPABASE_URL`
  - [ ] `SUPABASE_ANON_KEY`
  - [ ] `SUPABASE_SERVICE_ROLE_KEY`
- [ ] Deploy with `npx wrangler deploy --env production` from `workers/api`.
- [ ] Run `scripts/worker-smoke.ts` against the production Worker URL and confirm:
  - [ ] `/health` returns `200`
  - [ ] Unauthenticated & anon-key requests return `401`
  - [ ] Withdrawn `ai_processing` consent returns `403`
  - [ ] Quota enforcement returns `429`
  - [ ] Bad image/body returns `400`
- [ ] Run `scripts/ai-accuracy-eval.ts --file docs/ai-sentences-v1.json` against the production Worker and review latency and misses.
- [ ] Inspect `npx wrangler tail --env production` and confirm **zero request bodies, PII, food names, or health data** appear in logs.

### C. Secrets & Repo Hygiene

- [x] Confirm no `.env`, service-role keys, AI keys, or tokens are committed anywhere in git history. (Checked `git ls-files` on 2026-12-24 — 0 tracked secret/keystore files.)
- [ ] Set `EXPO_PUBLIC_WORKER_URL`, `EXPO_PUBLIC_SUPABASE_URL`, and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in **Expo Dashboard → Project settings → Environment variables** under `production` (these are public by design).
- [ ] Confirm **cleartext HTTP traffic is disabled** in production builds (allowed only in development build profile).

---

## Phase 4: Android Launch (Google Play)

- [ ] Build a signed production Android App Bundle (`.aab`) with EAS (`eas build --platform android --profile production`).
- [ ] Test the **release build** on a physical Android device (confirm no dev tools gear icon, real sign-up/confirm-email, forgot-password deep link, data export, and **real account deletion**).
- [ ] Complete **Google Play Console → App content**:
  - [ ] Privacy Policy URL (live HTTPS link)
  - [ ] **Health apps / Health Connect declaration** (`READ_STEPS` only, following `docs/OWNER_TASKS.md`)
  - [ ] **Data safety** form (fitness info collected for app functionality, encrypted in transit, not sold/used for ads, account deletion supported)
  - [ ] Content rating & **18+ target audience**
  - [ ] Provide a web or in-app account deletion URL (Google Play requirement)
- [ ] Start with **Internal testing** → **Closed testing** (verify with 10–20 testers and watch crash/ANR reports) → **Production staged rollout** (10% → 25% → 50% → 100%).

---

## Phase 5: Future iOS Launch (When Ready)

- [ ] Follow `docs/IOS_STEPS_SETUP.md` (Apple Developer account, HealthKit capability, native module, config plugin, privacy nutrition label).
- [ ] Plan for minimum **2 iOS builds** (1 dev build on physical iPhone + 1 TestFlight/App Store build).
- [ ] Complete App Store Review health & privacy disclosures (plus **Sign in with Apple** if you add Google Sign-In).

---

## Phase 6: Ongoing Security & Maintenance Schedule

### Daily / Weekly

- [ ] Check **Cloudflare Worker analytics & error rates** (spikes in `401`, `429`, `5xx`).
- [ ] Check **Gemini API usage & spend** against billing alerts.
- [ ] Monitor the **support inbox** for user bug reports (`Report a problem`), privacy requests, and safety feedback.

### Monthly

- [ ] Spot-check **Worker logs** (`wrangler tail --env production`) to ensure no PII or request bodies ever leak.
- [ ] Check **Google Play Console** crashes, ANRs, and policy alerts (especially Health Connect / Target SDK updates).
- [ ] Check **Supabase** database health, disk usage, auth activity, and backups.
- [ ] Run `pnpm test` and `pnpm audit` (or review dependency security advisories) and update vulnerable packages safely on a branch.

### Quarterly

- [ ] **Test account deletion & data export** end-to-end on a disposable account.
- [ ] **Review AI model lifecycle** (check Google AI Studio deprecation notices well before a model is retired).
- [ ] **Re-run safety adversarial suite** (English, Hindi, Telugu, Hinglish) and **PII canary tests**.
- [ ] Review **helpline numbers** and legal docs (`docs/legal/`) for accuracy.
- [ ] **Rotate secrets** if any key may have been exposed or per security policy (`npx wrangler secret put <KEY> --env production` → verify → revoke old key).

### Emergency Playbook (If Something Breaks)

1. **Bad Worker deploy:** Run `npx wrangler rollback --env production` from `workers/api`.
2. **Leaked AI or Supabase key:** Rotate the key immediately in Google AI Studio / Supabase → update via `wrangler secret put` → revoke the old key.
3. **Bad mobile release:** Halt staged rollout in Google Play Console; push a hotfix build or bump `MIN_APP_VERSION` on the Worker if needed to block an unsafe client.
4. **Incident record:** Note what happened, impact, fix, and prevention in `docs/DECISIONS.md`.
