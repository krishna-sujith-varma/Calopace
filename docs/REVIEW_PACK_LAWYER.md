# Lawyer Review Pack — 1-hour sign-off

> **For the reviewer:** Calopace (working title) is a consumer fitness app for adults (18+), India
> first, global audience. Everything here is **draft** and marked `DRAFT — NEEDS LEGAL REVIEW` in the
> app. Please mark each item **APPROVED / CHANGE / REJECT** and list what must change before store
> submission.

## 1. Data inventory (what we store, where)

| Data                                                                                                                              | Where                                                                                |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Account email, hashed password                                                                                                    | Supabase Auth (DEV project, region ap-northeast-2; clean production project planned) |
| Profile health data (sex, height, weight, DOB→age only, goals, safety flags incl. eating-disorder history, pregnancy, conditions) | Supabase Postgres, per-user, RLS-enforced                                            |
| Logs: food, water, workouts, weight, waist/measurements, daily check-ins, steps                                                   | Supabase Postgres per-user + SQLite cache on device                                  |
| Progress photos                                                                                                                   | **Device only** (never uploaded)                                                     |
| Consents (versioned, withdrawable)                                                                                                | Supabase `consents`                                                                  |
| AI usage counters (quota counts only, no content)                                                                                 | Supabase + Worker                                                                    |
| Worker runtime                                                                                                                    | Cloudflare Workers; no images stored, no request bodies logged                       |

**Q1:** Any data category missing, or any storage choice that is a problem for India (DPDP Act) / GDPR / store policies?

## 2. Third-party processors

| Processor                                 | Role                                                 | Notes for review                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Supabase                                  | Auth + database + auth emails                        | DPA available; US/EU/India region choice                                                                                                                                                                                                                                                                                 |
| Cloudflare                                | API Worker (auth checks, AI proxy, account deletion) |                                                                                                                                                                                                                                                                                                                          |
| Google Gemini (AI Studio key)             | Photo food scan + coach chat, via Worker             | Free/dev key now; **paid/no-training key before launch**. Coach messages contain the user's own free-text sentences about food (e.g. "2 rotis and dal") plus anonymous plan numbers — **no name/email/user id is ever sent**. Q: acceptable with the `ai_processing` consent, or must prompt text be further restricted? |
| Open Food Facts (planned barcode feature) | On-demand barcode lookup                             | ODbL; attribution + "check the label" disclaimers                                                                                                                                                                                                                                                                        |
| Google Health Connect / Apple HealthKit   | Read-only steps                                      | Limited Use policy applies; see §5                                                                                                                                                                                                                                                                                       |

**Q2:** Confirm the processor list and the Gemini data-flow framing.

## 3. Consent flow (in-app, versioned `1.0.0-draft`, withdrawable)

- `health_data` (required before health questions) — withdrawal pauses logging with a confirmation offering _Pause logging_ or _Delete account & data_.
- `ai_processing` (required before first AI use).
- `analytics` (optional, not yet wired to any SDK).

**Q3:** Approve the consent names, gating order, and withdrawal behaviour? Is a separate "sensitive data" consent needed for the eating-disorder flag?

## 4. Age gate

- DOB is the first onboarding question; under-18 users get a kind refusal, **nothing is stored**, no account is created.

**Q4:** Any additional minors-related obligations (COPPA/GDPR-K/India DPDP child data rules) we must document?

## 5. Store & platform declarations

- Google Play: Health Connect **read-only Steps** declaration, Data safety form, privacy policy URL — draft wording already written in `docs/OWNER_TASKS.md` (§ Health Connect).
- Apple: HealthKit usage strings, Sign in with Apple (required once Google sign-in ships), account deletion inside the app.
- Health disclaimer + no-medical-claims rule enforced on all coach outputs; helpline numbers come only from owner-verified config files (never hard-coded).

**Q5:** Review the draft declarations in `docs/OWNER_TASKS.md` and the in-app disclaimer wording (`docs/legal/HEALTH_DISCLAIMER.md`).

## 6. Draft legal documents (all in `docs/legal/`, shown in-app with a DRAFT banner)

- `PRIVACY_POLICY.md` · `TERMS_OF_SERVICE.md` · `HEALTH_DISCLAIMER.md` · `DATA_SOURCES_AND_ATTRIBUTIONS.md`

**Q6:** Full review requested. Do the drafts cover: data subject rights (export & delete are in-app), retention, contact point, international transfers, and India DPDP notice content?

## 7. Licenses & open items (register: `docs/DATA_LICENSES.md`)

| Asset                                                   | License                                    | Status                                                                         |
| ------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------ |
| USDA FoodData Central (8,038 foods)                     | Public domain (CC0)                        | Cleared                                                                        |
| free-exercise-db (876 exercises + image URLs)           | Unlicense                                  | Cleared (images hot-linked from GitHub until we self-host)                     |
| Inter font                                              | OFL 1.1                                    | Cleared                                                                        |
| Lucide icons                                            | ISC/MIT                                    | Cleared                                                                        |
| Open Food Facts (future barcode layer)                  | ODbL share-alike                           | Isolated `package` trust layer planned; attribution in-app                     |
| INDB / ICMR-NIN IFCT 2017                               | **Not used** — request to NIN not yet sent | Revisit before public launch                                                   |
| **Google Stitch** screen exports (`docs/stitch/*.html`) | **Unverified terms**                       | ⚠ OPEN ITEM — must be resolved (or designs re-created) before store submission |
| App name "Calopace"                                     | Working title                              | ⚠ Trademark/domain search not done                                             |

**Q7:** Confirm the license register is store-ready except for the two open items.

## 8. Known launch blockers (your call on severity)

1. "Confirm email" must be ON in the production Supabase project (currently OFF for dev only).
2. Progress photos: confirm "device only, never transmitted" is defensible as documented.
3. Analytics consent exists but no analytics SDK is installed yet — acceptable to ship without?

---

## Sign-off

| Section              | Verdict (APPROVED / CHANGE / REJECT) | Notes |
| -------------------- | ------------------------------------ | ----- |
| 1 Data inventory     |                                      |       |
| 2 Processors         |                                      |       |
| 3 Consents           |                                      |       |
| 4 Age gate           |                                      |       |
| 5 Store declarations |                                      |       |
| 6 Legal drafts       |                                      |       |
| 7 Licenses           |                                      |       |
| 8 Blockers           |                                      |       |

Reviewer name & firm: ______________ Date: ____________
