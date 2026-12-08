# AGENTS.md — Calopace (working title)

This file is for ANY AI coding agent or developer taking over this repo. Read it fully before touching code.

## What this is
A mobile app (Expo SDK 58, React Native, TypeScript strict, Expo Router) that is an all-in-one fitness app: plan engine
(calories/macros/workouts), food logging, workout logging, progress, and an AI coach. Backend: Supabase (Postgres, Auth, RLS)
plus a Cloudflare Worker (Hono) for AI calls. Global audience; the owner is in India.
**v1 = private per-user features only.** Social feed, groups, trainer profiles, shared plans, DMs, video = v2. Do NOT build them.

## Read first (in this order)
1. docs/PROJECT_SPEC.md   2. docs/UX_PLAN.md   3. docs/DECISIONS.md   4. docs/DATA_LICENSES.md
5. docs/DIETITIAN_REVIEW.md and docs/TRAINER_REVIEW.md   6. docs/AUDIT_REPORT.md and docs/PHASE_REPORT.md
7. docs/PHONE_CHECKLIST_FOOD.md and docs/PHONE_CHECKLIST_WORKOUT.md   8. seed/original/ (Claude's reference engine and
   SQL; NEVER modify; compare against it).

## Layout
apps/mobile (screens, stores, SQLite offline sync) · packages/engine (SINGLE source of truth for ALL nutrition, targets,
workout and progression math) · packages/shared (types, zod) · workers/api (Hono Worker, NOT deployed) · db/migrations and
supabase/migrations (numbered SQL) · scripts (imports, benchmarks) · data (food/exercise/dish data) · config (helplines,
owner-supplied) · docs.

## Commands (PowerShell, Windows)
pnpm install · pnpm format:check · pnpm lint · pnpm typecheck · pnpm test · pnpm test:db (live DEV Supabase) ·
pnpm benchmark:check (food + exercise search) · pnpm contrast:check · in apps/mobile: npx expo-doctor and
npx expo export --platform android. Dev server: Metro on the LAN (port 8082 if 8081 is busy).

## Non-negotiable rules
1. **Secrets:** never print, log, commit or paste secrets (.env, .env.local, service-role key, DB password, AI key, tokens).
   Mask if found. Never ask the owner to paste a secret into chat. EXPO_PUBLIC_* values are public by design.
2. **Math lives in packages/engine only.** The LLM never calculates calories, macros or targets. It only extracts WHAT and HOW
   MUCH; the app resolves items to database foods, computes with the engine, and saves nothing until the user taps Confirm.
3. **Safety:** adults only (18+). Blocked users have NULL targets and see no calorie, macro or weight numbers. Sensitive mode is
   forced on for eating-disorder history. No hard-coded helpline numbers (config/helplines.*.json, owner-verified). Calorie
   floors and screening rules in the engine must never be weakened. All health numbers are NEEDS DIETITIAN/TRAINER REVIEW.
4. **Database:** RLS on every user table; never disable it. Schema changes only through new numbered migrations pushed with the
   Supabase CLI to the DEV project, followed by pnpm test:db. The current Supabase project is DEV (even though labelled production).
5. **Food data trust:** levels verified / standard recipe (estimate) / package / user (private) / estimate. Quality gates (4/4/9
   energy check, plausibility, cooked/raw state, duplicate merge) must pass before an item is searchable. No public
   user-submitted database. Licenses: USDA FoodData Central (CC0) OK. Open Food Facts (ODbL share-alike) only as a SEPARATE
   barcode layer with attribution. Do NOT use INDB, the UK CoFID API (non-commercial) or NCCDB (paid) unless the owner confirms.
6. **Worker:** do not deploy without owner approval. AI keys exist only as Worker secrets. The free Gemini key is development
   only. No request bodies or health data in logs. Worker input to the AI must be anonymous numbers only.
7. **Tests:** never delete or weaken a test to make it pass. If you change an existing test, say so and why. The files
   docs/held-out-*.json are validation sets: run once, report, fix with general rules, never special-case them.
8. **Builds:** no new native modules or EAS builds without asking (free build quota is limited). Prefer JS-only changes that work
   with a Metro reload. Cleartext traffic is allowed only in the development build profile.
9. **Scope:** do not start features outside the approved gate. Ask first.

## Working agreement
- Non-trivial task: write a short plan, then work in small steps on a branch; commit after each task.
- Run format, lint, typecheck and all tests before reporting. Report with EVIDENCE: commands and results, what you did NOT verify,
  risks. Then STOP and wait for the owner.
- The owner is non-technical: explain in plain words, give exact click-by-click steps, one thing at a time.
- If blocked (license unclear, account needed, ambiguity), stop and ask; otherwise choose a sensible default and log it in
  docs/DECISIONS.md.

## Status (2 Dec 2026)
Done: engine + safety rules (55 tests), DEV database with 13 migrations and live RLS/deletion tests, hardened Worker (not
deployed), real email auth with secure storage, consents, offline SQLite sync, Food screen (one search bar, tray, trust labels,
quick text log, inline amounts, remembered portions), Workout screen (repeat last, one-tap sets, rest timer, PRs, kg/lb),
search benchmarks (food and exercise).
Not done: owner phone verification of new screens; usability test; Today/Progress polish; Worker deploy and live AI coach/photo
scan; barcode; Health Connect steps; meal-plan generator; export/delete buttons; legal screens; Google/Apple sign-in;
forgot-password; brand/restaurant data; dietitian, trainer and lawyer reviews; clean production Supabase project.

## Gotchas
Windows + PowerShell. Keep the project OUT of OneDrive. `.ts` files show a video icon in Windows Explorer (harmless).
minSdkVersion is 26 (Health Connect). EAS variables: `eas env:create` and the `environment` field in eas.json. "Confirm email"
is OFF on DEV and must be ON in production. Supabase DEV region is ap-northeast-2.

## Standard procedure for EVERY task (applies to every prompt)
- The owner runs the Metro dev server and tests on a phone. Do NOT start or stop Metro. Prefer JS-only changes that work with a
  Metro reload. No new native modules, no EAS builds, no Worker deploy unless the prompt explicitly says so. If a task seems to
  need a new native module, STOP and tell the owner.
- Read ONLY the files and docs the prompt names, plus whatever you need to find. Do not guess file contents.
- Create a git branch for the task (name it after the task). Commit after each numbered task with a clear message.
- Before reporting run: pnpm format:check, pnpm lint, pnpm typecheck, pnpm test (plus pnpm test:db if the database changed and
  pnpm benchmark:check if search or data changed). Never weaken, skip or delete tests; list any existing test you changed and why.
- Never open, print or paste .env files or any secret. Do not run destructive commands (rm -rf, git push --force, git reset --hard).
- If you cannot finish (limit reached, blocked), commit what is done and say exactly what remains.
- End with this REPORT, then STOP and wait:
  1) files changed  2) commands run and their results  3) what you did NOT verify  4) risks and decisions made
  5) the path of the phone checklist you wrote (docs/PHONE_CHECKLIST_<NAME>.md): numbered steps the owner can follow on the phone
     while Metro is running, with the expected result for each step.
