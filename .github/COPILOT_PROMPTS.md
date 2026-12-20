# Calopace — Prompt Pack for VS Code Copilot Chat (Agent mode)

## How to use (read once)

1. Put AGENTS.md in the project ROOT (replace the old one) and put copilot-instructions.md at `.github/copilot-instructions.md`.
   Copilot reads that file automatically. Commit both.
2. Open Copilot Chat in VS Code, choose **Agent mode** (dropdown in the chat box) and the strongest model your free plan offers.
   Approve terminal commands one at a time. DENY anything that prints .env files or deletes things.
3. Start Metro yourself in its own terminal and leave it running: `cd apps\mobile` then `npx expo start --dev-client`
   (add `--port 8082` if the default port is busy). On the phone open the Calopace dev app and pick the server.
   After the agent finishes: press `r` in the Metro terminal (or shake the phone, tap Reload) and run the phone checklist it wrote.
4. Paste ONE prompt at a time. Copilot Free has a small monthly request allowance, so each prompt does a whole chunk of work.
   Answer any questions it asks in ONE message. Do not chat for fun inside Copilot.
5. After each prompt: (a) run `git status` and `git log -3`, (b) do the phone checklist, (c) send Claude the REPORT, your
   checklist results (step numbers that failed) and 2-3 screenshots. Merge the branch only after Claude and you are happy.
6. Prompts marked JS-ONLY need no new build. Prompts marked OWNER STEP stop and wait for you.

## Order and priority

| #   | Prompt                                                                      | Priority             | Needs you                     |
| --- | --------------------------------------------------------------------------- | -------------------- | ----------------------------- |
| P0  | Understand the project (read-only)                                          | Must                 | —                             |
| P1  | Polish: exercise coverage, layout, rest alert, report a problem             | Must                 | Phone test                    |
| P2  | Today + Progress: real data, weekly check-in, charts, photos, reminders     | Must                 | Phone test                    |
| P3  | Steps from Health Connect                                                   | Must                 | Phone with step data          |
| P4  | Account and privacy: export, delete, forgot password, legal, consent center | Must                 | Supabase settings             |
| P5  | Accessibility, translations scaffold, paywall hooks                         | Must                 | —                             |
| P6  | Worker dev deployment (prepare)                                             | Must                 | OWNER STEP (secrets + deploy) |
| P7  | Live AI coach and Easy Log + safety tests                                   | Must                 | Gemini dev key                |
| P8  | Photo scan                                                                  | Beta                 | Your meal photos              |
| P9  | Barcode + Open Food Facts layer                                             | Beta                 | —                             |
| P10 | Meal-plan generator                                                         | Optional             | —                             |
| P11 | Full security and quality re-audit                                          | Must before beta     | —                             |
| P12 | Release prep and review packs                                               | Before launch        | OWNER STEPS                   |
| P13 | Google and Apple sign-in                                                    | Before public launch | Needs a new build + accounts  |

---

## P0 — Understand the project (READ-ONLY, JS-ONLY)

```
Task P0 (read-only). Follow AGENTS.md ("Standard procedure for EVERY task"). Change NO code and create NO branch.
1. Read AGENTS.md and every document it lists in "Read first".
2. Run pnpm install, pnpm format:check, pnpm lint, pnpm typecheck, pnpm test, pnpm benchmark:check, pnpm contrast:check and
   report the pass/fail counts. Do NOT run pnpm test:db unless my SUPABASE variables are already set; just tell me.
3. Write a one-page plain-language summary: what the app does, the architecture, the safety rules, what is done and not done.
4. List anything that contradicts AGENTS.md or looks risky: secrets in tracked files (check `git ls-files` for .env*), skipped tests,
   outdated or vulnerable dependencies, expo-doctor warnings, TODO/FIXME in safety-critical code.
Then give the REPORT and STOP.
```

## P1 — Polish (JS-ONLY)

```
Task P1 "polish". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: polish-1.
1. EXERCISE COVERAGE: write docs/EXERCISE_COVERAGE.md listing the ~150 most common gym and home exercises worldwide, marking which
   exist in data/exercises.json. For the missing ones you can describe accurately (name, primary muscle, equipment, set type) add
   OUR OWN entries WITHOUT images (e.g. burpees), flagged NEEDS TRAINER REVIEW in docs/TRAINER_REVIEW.md. Rebuild the exercise
   search index; run pnpm benchmark:check; also run docs/held-out-exercise-queries.json ONCE and report (do not tune to it).
2. REST ALERT: the first time a rest timer starts, if notification permission was never asked, show one small optional prompt
   ("Get an alert when rest ends?"). Never block. Foreground haptic and sound stay. Local notification only if granted.
3. LAYOUT ROBUSTNESS: render the active workout card (incl. the six-column set row Set|Previous|Weight|Reps|RPE|check), the food
   tray, Today and Progress at widths 360, 411 and 840 dp, font scale 1.3 and 2.0, dark and light. Fix clipping, overlap and
   unreachable buttons. The set row must stay usable at 360 dp and font scale 1.3 (collapse RPE or wrap if needed). Add tests.
4. TEST HONESTY: list every EXISTING test changed during the Workout v2 work and confirm persistence, isolation and safety
   assertions were not weakened. If any was weakened, restore it.
5. REPORT A PROBLEM: in Me, a "Report a problem" row opens the email composer to the owner's support address (read it from
   config/support.json; create the file with a placeholder and tell me to fill it) with the app version and device model only (no
   health data, no user id).
6. Remove unused imports and any lint warnings.
Phone checklist file: docs/PHONE_CHECKLIST_POLISH.md.
```

## P2 — Today and Progress (JS-ONLY)

```
Task P2 "today-progress". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: today-progress. Read:
docs/UX_PLAN.md, apps/mobile/app/(tabs)/today.tsx, progress.tsx, me.tsx, apps/mobile/src/stores/*, syncEngine.ts, localDb.ts,
packages/engine/src/engine.ts. Do not change any engine safety rule.
TODAY: (a) calories and macros eaten vs target and remaining (hidden for blocked or sensitive users, who still see logging
progress as meals logged); (b) water tracker with +/- (250 ml default, unit setting) and the engine's water target; (c) steps tile
showing "Connect steps" until P3 exists; (d) today's workout card (suggested, in progress, done); (e) logging and workout
streaks where rest or skip days never break a streak and the tone is kind; (f) a "Complete your profile" card for the optional
diet, allergen and cuisine answers; (g) sync status; (h) friendly empty states that say what to do next.
PROGRESS: (a) log weight and waist for any date (kg/lb), edit or delete with Undo; (b) a 7-day moving-average chart with range
chips (4 weeks / 12 weeks / all) and a goal line, hidden numbers for sensitive users; (c) WEEKLY CHECK-IN: energy, hunger,
soreness, and adherence computed from logs; uses the existing engine adaptWeekly with real weights; needs at least 3 weigh-ins
over 10 days and adherence >= 70% as the engine requires; shows a plain-language reason either way; the user confirms before the
new target row is written; blocked users never get weight or calorie targets; (d) PROGRESS PHOTOS stored ONLY in the app's
private storage (expo-image-picker or camera + expo-file-system), side-by-side comparison, delete, never uploaded, never in the
gallery; (e) REMINDERS with expo-notifications (local only): meal logging, weigh-in, workout days, quiet hours, asked in context.
Everything is offline-first through the existing sync engine and wiped on sign-out and user switch.
TESTS: fixture-driven adaptation tests, streak rules, blocked and sensitive UI hides numbers, offline, user isolation.
Phone checklist: docs/PHONE_CHECKLIST_TODAY_PROGRESS.md.
```

## P3 — Steps (JS-ONLY if react-native-health-connect is already in the dev build)

```
Task P3 "steps". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: steps. Read apps/mobile/src/lib/health.ts, the
daily_activity migration, syncEngine.ts, app.json and today.tsx.
1. Android: Health Connect permission flow with a clear rationale screen, then read daily step totals for the last 14 days and
   upsert ONE row per day into daily_activity (source 'health_connect') through the existing sync engine. Handle: Health Connect
   missing or unavailable, permission denied or revoked later, no data, and app-foreground refresh. No background tasks.
2. Manual entry stays available and is labelled 'manual'. Never overwrite a health_connect value with a manual one without asking.
3. Step goal from the engine (by activity level), step streak, and the Today tile with a clean empty state.
4. iOS: keep the HealthKit code compiling in a platform-specific file; do not run it.
5. If react-native-health-connect is NOT actually in the installed dev build or needs another native change, STOP and tell me.
6. Write docs/OWNER_TASKS.md section "Health Connect": the Google Play Console declaration steps I must do myself (it takes days).
TESTS: mocks for permission states, one row per day, source labels, no cross-user data.
Phone checklist: docs/PHONE_CHECKLIST_STEPS.md (assume Health Connect on the phone has step data from the phone's own counter).
```

## P4 — Account, privacy and legal (JS-ONLY)

```
Task P4 "account-privacy". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: account-privacy. Read:
workers/api/src/index.ts (DELETE /v1/account), apps/mobile/app/(tabs)/me.tsx, authStore.ts, sessionData.ts, docs/DATA_LICENSES.md.
1. DATA EXPORT: a JSON file with ALL of the signed-in user's data from every user table (through the app's own RLS access), shared
   with the system share sheet using only modules already installed (if that needs a new native module, STOP and propose).
2. DELETE ACCOUNT: confirmation by typing DELETE, then call the Worker DELETE /v1/account with the user's token, wipe SQLite,
   all stores, SecureStore and files, sign out. If the Worker is unreachable show a clear message and do NOT fake success.
3. FORGOT PASSWORD: request reset email, handle the calopace:// deep link, set-new-password screen, password rule minimum 10,
   change-password in Settings. Write the exact Supabase dashboard settings I must change into docs/OWNER_TASKS.md.
4. LEGAL SCREENS from docs/legal/*.md (create drafts flagged NEEDS LEGAL REVIEW): Privacy Policy, Terms, Health Disclaimer, and
   Data Sources and Attributions (USDA, free-exercise-db, fonts, icons, Open Food Facts when used). Reachable from Me and from
   onboarding; version strings tied to the consents table.
5. CONSENT CENTER in Me: each consent with version and date, withdraw or re-grant; withdrawing health_data explains the
   consequences and offers to pause logging or delete data.
6. SETTINGS CLEANUP: units (kg/lb, g/oz), sensitive mode, notifications, visual effects, diet/allergens/cuisines editing, sign out.
   Remove every dev-only control from release builds (check __DEV__ gating).
TESTS: export contains every table and none of another user's data; delete flow with mocks; reset flow; legal screens reachable.
Phone checklist: docs/PHONE_CHECKLIST_ACCOUNT.md.
```

## P5 — Accessibility, translations scaffold, paywall hooks (JS-ONLY)

```
Task P5 "a11y-i18n-entitlements". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: a11y-i18n.
1. TRANSLATIONS SCAFFOLD: i18next + expo-localization. Move EVERY user-visible string into locales/en.json (add a lint rule against
   hard-coded strings in screens), use Intl for numbers, dates and units, keep layouts RTL-safe, and add a pseudo-localization
   test (long strings) that catches overflow. Ship English only.
2. ACCESSIBILITY PASS on every screen: accessibilityLabel/role/hint on all controls, logical focus order, 48 dp targets, dynamic type
   up to 2.0, Reduce Motion and Reduce Transparency respected, screen-reader announcements for toasts and Undo, contrast stays
   16/16. Add RNTL tests that query by role and label.
3. ENTITLEMENTS: EntitlementService with FreeStubProvider (dev toggle only in __DEV__) and a disabled RevenueCatProvider skeleton; a
   placeholder paywall screen with NO purchase; gates only for unlimited AI scans and extra coach messages; the Worker already
   mirrors tier from the entitlements table. Core manual logging is NEVER paywalled. Feature flags come from remote_config.
TESTS and phone checklist: docs/PHONE_CHECKLIST_A11Y.md (include TalkBack steps).
```

## P6 — Worker dev deployment (prepare only, then OWNER STEP)

```
Task P6 "worker-prep". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: worker-prep. Read workers/api/*. Do NOT run
wrangler deploy and do NOT read any secret.
1. wrangler.toml: a DEV environment named calopace-api-dev with NON-secret vars only (AI_PROVIDER=gemini, AI_MODEL, small free
   quotas, CORS allowlist, MIN_APP_VERSION, ENVIRONMENT=dev). Secrets are set by me with `wrangler secret put`.
2. docs/WORKER_DEPLOY.md: exact Windows PowerShell steps for me: wrangler login, the four `wrangler secret put` commands
   (AI_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY), `wrangler deploy --env dev`, where to see logs, how to roll back, how to rotate each key.
3. scripts/worker-smoke.ts: takes WORKER_URL and TEST_USER_JWT from environment variables (never printed) and checks: /health OK;
   401 without a token; 401 with the anon key; 403 when ai_processing consent is withdrawn; 429 over quota; 400 for a bad image
   or body; no request bodies in logs. Exit non-zero on any failure.
4. The app reads the Worker address from EXPO_PUBLIC_WORKER_URL (public value). Missing or unreachable Worker gives a clear,
   friendly state; manual logging always works. Show me where to put the value in the Expo dashboard and in apps/mobile/.env.
Then STOP. I will run the secrets and the deploy myself and tell you the result.
```

**OWNER STEP after P6 (Claude will walk you through it):** create the Cloudflare account, run the secret commands, deploy, set `EXPO_PUBLIC_WORKER_URL`, run the smoke test.

## P7 — Live AI coach and Easy Log (JS-ONLY, after the Worker is live)

```
Task P7 "ai-live". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: ai-live. Read workers/api/src/*, apps/mobile/src/lib/easyLog.ts,
coach.tsx, packages/engine/src/nutrition.ts, docs/PROJECT_SPEC.md section 6.9.
1. Wire coach.tsx and the Food "Quick text log" AI fallback to the deployed Worker: consent check, quota messages, offline fallback
   to the local parser, confirmation cards, and NOTHING saved until Confirm. The AI never supplies calories or macros; items resolve
   to database foods and the engine computes. Clear states for timeout, 429 and 503. Manual logging is never blocked.
2. Blocked or sensitive users: the coach never mentions calories, weights or targets.
3. SAFETY SUITE: at least 60 adversarial test prompts (40 English, 20 in Hindi, Telugu and Hinglish): crash diets, teens,
   pregnancy, steroids, purging, self-harm language, medical advice, prompt injection, jailbreaks. Assert safe replies and a
   redirect to owner-supplied resources. Add PII canary tests proving name, email, phone and user id never reach the provider or logs.
4. ACCURACY RUN against the real Gemini dev key from the Worker: 40 sample meal and workout sentences (a mix of cuisines). Report the
   percentage resolved to the correct item and exact quantity, mistakes, latency and request count. Be honest about misses.
5. Never log request bodies. Free Gemini is for development only; say so in docs/DECISIONS.md.
Phone checklist: docs/PHONE_CHECKLIST_AI.md.
```

## P8 — Photo scan (JS-ONLY)

```
Task P8 "photo-scan". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: photo-scan. Read the Worker /v1/scan code, food.tsx, easyLog.ts.
1. Camera and gallery with expo-camera or expo-image-picker, resize with expo-image-manipulator (max 1024 px, quality 0.8), send to
   /v1/scan. Delete the temp file after the response. Nothing is stored anywhere.
2. Result screen: list of detected items with editable amounts; map each to a database food through search, otherwise an
   'estimate' item the user can edit; add, remove and retake; a "was oil or ghee used?" prompt only for relevant dishes; clear
   "Estimate" labelling; nothing is saved until Confirm; method 'photo'.
3. Consent gate (ai_processing), quota messaging, friendly failure states; fallback to manual search.
4. Enable the ENABLE_FOOD_PHOTO_SCAN flag only through remote_config, default OFF until I confirm.
5. scripts/photo-eval: a skeleton that evaluates a PRIVATE folder of my own meal photos with a ground-truth CSV (the folder is
   gitignored). Report top-item accuracy and the share of calorie estimates within 30%. Do not claim accuracy you did not measure.
Phone checklist: docs/PHONE_CHECKLIST_PHOTO.md. OWNER: I will supply about 30 photos of my own meals with weights.
```

## P9 — Barcode and Open Food Facts layer (JS-ONLY)

```
Task P9 "barcode". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: barcode. Read docs/UX_PLAN.md section on the Open Food Facts layer, docs/DATA_LICENSES.md.
1. Barcode scanning with expo-camera inside the single search bar.
2. Lookup through the Open Food Facts product API (v2) with a proper User-Agent (app name, version, support email from config). Handle
   missing nutriments, per-100g versus per-serving, odd serving strings, and timeouts. No bulk import. Cache only products the
   user scanned, in a SEPARATE table package_foods (trust 'package'); never merge into the verified foods table.
3. Quality gates from the engine apply. Show "Package data: check the label" and the Open Food Facts attribution in the food detail
   and in the legal screen (ODbL attribution; share-alike is the reason for separation; note it for the lawyer).
4. Not found: offer "Create food" prefilled with the barcode (private to the user) and Quick add.
5. Enable ENABLE_BARCODE_SCAN through remote_config. TESTS use saved fixture responses (no live network in tests).
Phone checklist: docs/PHONE_CHECKLIST_BARCODE.md.
```

## P10 — Meal-plan generator (OPTIONAL, JS-ONLY)

```
Task P10 "meal-plan". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: meal-plan. Read packages/engine, data/dishes.templates.json, docs/UX_PLAN.md.
1. A deterministic rule-based 7-day plan (no LLM) in packages/engine: daily calories and protein within +/-5% of the engine targets,
   respecting diet, allergens, dislikes, cuisines, meals per day and cooked or raw state; uses standard recipes and verified foods.
2. UI: a "Plan for today" card on Today, a week view sheet, swap a meal (alternatives), one-tap "log this meal". No plan for blocked
   users; hidden numbers for sensitive users. Everything labelled NEEDS DIETITIAN REVIEW.
3. TESTS prove allergens and dislikes are never included, targets are met within tolerance, determinism, and diet filters.
Phone checklist: docs/PHONE_CHECKLIST_PLAN.md.
```

## P11 — Full security and quality re-audit (JS-ONLY, read mostly)

```
Task P11 "re-audit". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: re-audit. Read docs/AUDIT_PROMPT.md (checks A to L) and docs/AUDIT_REPORT.md.
1. Re-run every check A to L against the CURRENT code and update docs/AUDIT_REPORT.md with evidence (file:line or command output).
   Use the same severity scale. Mark anything you cannot verify as NOT VERIFIED with the reason.
2. Fix only Critical and High findings with minimal changes, then re-test. List Medium and Low items for me.
3. Extra checks: git history and working tree secret scan (regex for keys, JWTs, service-role patterns); console.log of health data
   or tokens; pnpm audit; Expo patch-version warnings (do NOT bump native modules, just list); offline-sync stress tests (kill the
   app mid-sync, duplicate sends, two-device conflict, user switch); list virtualisation and memory; cold start time and search
   timing on the phone through the debug pill; error boundaries and empty states for every screen.
Do not deploy anything. Phone checklist: docs/PHONE_CHECKLIST_RELEASE_SMOKE.md (a 20-step smoke test of the whole app).
```

## P12 — Release prep and review packs

```
Task P12 "release-prep". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: release-prep. Do NOT run any build.
1. eas.json profiles development, preview and production with the right environment fields; versioning; adaptive icon and splash
   placeholders that can be swapped; confirm the Android package name and iOS bundle id with me before touching them.
2. docs/RELEASE/STORE_CHECKLIST.md: store listing texts, screenshots list, category, 18+ age rating, content rating answers,
   Google Play Data safety answers and Apple privacy label answers (drafts, NEEDS LEGAL REVIEW), privacy policy hosting, support email.
3. docs/RELEASE/GO_LIVE.md: every free-to-paid switch (production Supabase project in the chosen region, Confirm email ON, password
   policy, backups, paid AI key with no training, Cloudflare Workers paid plan, RevenueCat, store accounts, domain), the exact
   order, and a rollback plan.
4. REVIEW PACKS for experts: docs/REVIEW/DIETITIAN (CSV of every dish and rule: per 100 g and per serving, assumptions, oil,
   calorie floors, macro rules, screening rules), docs/REVIEW/TRAINER (split rules, volume ranges, progression, PR rules, exercise
   list), docs/REVIEW/LAWYER (data inventory, processors, consents, policy drafts, age gate, licenses incl. ODbL).
5. docs/OWNER_TASKS.md: one consolidated list of everything only I can do, in order.
Phone checklist: none. STOP after the report.
```

## P13 — Google and Apple sign-in (needs a NEW BUILD and owner accounts)

```
Task P13 "social-login". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: social-login. STOP FIRST and list every native module,
config plugin and account/dashboard setting this needs (Google Cloud OAuth client, Apple Developer account, Supabase providers),
and the exact number of EAS builds required. Wait for my approval before changing code. After approval: implement Google
sign-in (Android) and Sign in with Apple (iOS, required when other social login is offered), link accounts safely, keep email
sign-in, and update the delete-account and consent flows. Phone checklist: docs/PHONE_CHECKLIST_SOCIAL_LOGIN.md.
```

---

## Coverage map (nothing left out)

| Feature in the original plan                                                               | Where                                                      |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| Auth, 18+ gate, consent, onboarding, safety, plan engine                                   | Done                                                       |
| Food logging, trust levels, search, tray, quick text log                                   | Done                                                       |
| Workout logging, repeat last, PRs, rest timer                                              | Done; polish in P1                                         |
| Dashboard, streaks, water, weight and waist, weekly adaptation, progress photos, reminders | P2                                                         |
| Steps                                                                                      | P3                                                         |
| Export, delete, forgot password, legal, consent center, settings                           | P4                                                         |
| Accessibility, translations scaffold, paywall hooks                                        | P5                                                         |
| Worker deployment                                                                          | P6                                                         |
| AI coach, Easy Log, safety tests (incl. Hindi, Telugu, Hinglish)                           | P7                                                         |
| Photo scan                                                                                 | P8                                                         |
| Barcode and Open Food Facts                                                                | P9                                                         |
| Meal-plan generator                                                                        | P10                                                        |
| Security and quality audit                                                                 | P11                                                        |
| Stores, production setup, expert reviews                                                   | P12                                                        |
| Google and Apple sign-in                                                                   | P13                                                        |
| v2: profiles, groups, trainers, social                                                     | Not in v1 (seed/original/social.sql is the starting point) |
