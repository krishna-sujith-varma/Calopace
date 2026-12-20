# Calopace — Premium UX + Workout v3 Rebuild Plan

Save as docs/PREMIUM_REBUILD_PLAN.md. It adds to docs/LOGGING_REBUILD_PLAN.md (food gates G0-G2 stay; the workout gate G3 there is
REPLACED by W3 below). Every prompt says "follow AGENTS.md" (standard procedure applies).

## 1. What the 8 Dec screenshot shows (Train tab)

| ID  | Observation                                                                                                                                                     | Fix                                                                                               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| T1  | A blue floating gear sits on top of the subtitle ("Adaptive Training & History") AND a second gear is at top right. Two settings buttons, one overlapping text. | One settings entry, in Me. No floating buttons.                                                   |
| T2  | History still contains "Pull Day · 0 working sets": empty sessions were saved.                                                                                  | Block empty sessions (G0) and delete the existing empty ones.                                     |
| T3  | Each history row has two small icons (copy, edit) side by side with almost no gap; their meaning is unclear.                                                    | One "..." menu per row (Repeat, Edit, Delete) or swipe; 48 dp targets, >= 12 dp apart.            |
| T4  | History row shows a raw date "2026-12-02" and only "16 working sets". No duration, volume, PRs or muscles.                                                      | Friendly date ("Tue 2 Dec"), duration, volume, sets, PR badge, muscle chips.                      |
| T5  | Cardio card: two unlabeled boxes "30" and "5"; activity chips are cut off ("Yo"); burn estimate has no explanation.                                             | Labeled fields (Duration min, Distance km), searchable activity picker, "How is this calculated?" |
| T6  | Chip rows are clipped with no scroll hint ("F", "Yo").                                                                                                          | Wrap or add an edge fade; never clip silently.                                                    |
| T7  | Sparkle icon on "Suggested Next" and generic wording ("Next unlogged workout in your PPL rotation").                                                            | Plain, specific copy; no decorative icons.                                                        |
| T8  | Only Push/Pull/Legs/Upper/Lower/Full are offered; no body-part days, no Bro split, no Core/Cardio/HIIT/Mobility/Calisthenics.                                   | Full workout types plus a split chosen by the user (section 3.2).                                 |
| T9  | Owner: after entering reps and weights you must tap the check button for every set.                                                                             | Quick log, auto-complete and "same as last time" (section 3.1).                                   |
| T10 | Owner: calories and Progress are not trustworthy or useful.                                                                                                     | Calorie method hierarchy with sources (3.4) and Progress v2 (3.5).                                |

## 2. Design direction: "premium" means restraint

### 2.1 Rules

1. One primary action per screen (a large filled button). Secondary actions are text buttons. Everything else is quiet.
2. Type hierarchy: at most 4 text sizes per screen; big tabular numbers for stats; consistent weights.
3. Spacing on a 4/8 grid. Margins 16 dp. Tappable icons are at least 48 dp and at least 12 dp apart. No two icon buttons touching.
4. Surfaces: flat graphite background, ONE elevated card level. No glass inside glass, no glowing borders. Blur only on the tab bar and
   sheets. One accent colour; data colours only where they carry meaning.
5. Icons: one line-icon family (Lucide), 24 dp, one stroke weight. Icon-only buttons only for universal actions (search, close, back,
   add, more). Everything else has a text label. No decorative icons.
6. Copy: plain and specific. "Workout saved", not "Great session — saved offline and queued for sync". No exclamation marks, no hype,
   no internal jargon in the UI ("PII stripped", "queued for sync").
7. Dates and numbers: "Today", "Tue 2 Dec", "52 min", "6,420 kg", never raw ISO dates or unlabeled numbers.
8. Motion 150-250 ms, subtle; haptics on set completion, log success and Undo only.
9. Every state designed: loading skeleton, empty (says what to do), error (says how to fix), offline.
10. One component for each job (row, sheet, card, stat tile, header). No one-off layouts.

### 2.2 "AI slop" ban list (reject any of these in review)

Sparkle or magic-wand icons as decoration · floating gear or action buttons · glowing blue borders and nested translucent cards ·
gradient text · redundant subtitles ("Adaptive Training & History") · motivational filler · icon-only pairs side by side · silently
clipped chip rows · raw ISO dates · placeholder numbers · text that explains the technology instead of the task.
Allowed exception: one small, consistent AI marker on the coach entry point only.

### 2.3 Design QA (every screen)

Screenshots at 360, 411 and 840 dp, font 1.0, 1.3 and 2.0, dark and light. Contrast check stays 16/16. A screen fails if it has more than
one competing primary action, any ban-list item, or any tappable element closer than 12 dp to another.

## 3. Specs

### 3.1 Train v3 (replaces G3 in the logging plan)

**Train home**

```
Train
Today
  Push day                                     (from your split)
  Chest · Shoulders · Triceps  ·  about 55 min
  [ Start workout ]                    <- the one primary button
  Log a finished workout                <- text button
Your split  Push / Pull / Legs · 5 days            Change
This week   2 of 5 workouts   ● ● ○ ○ ○
Recent
  Tue 2 Dec · Pull day · 52 min · 6,420 kg · 15 sets · PR     ...
  Mon 1 Dec · Legs · 61 min · 9,800 kg · 18 sets              ...
  See all
Cardio and activities            [ Log activity ]
```

**Workout types:** Push, Pull, Legs, Upper, Lower, Full body, and BODY-PART days (Chest, Back, Shoulders, Arms, Legs, Glutes, Core),
plus Cardio, HIIT, Calisthenics, Mobility and Yoga, Sports, Custom/Empty. The "Today" suggestion follows the split the user chose and the
history (least recently trained), never the weekday.
**Split choice** is asked in onboarding with a recommendation and reason (days per week and session length), and can be changed later:
Full body, Upper/Lower, Push/Pull/Legs, Bro split (body-part days), Custom. If the split engine from the earlier Prompt B is not
implemented, implement it (days per week matters most; user can always override).
**Two ways to log, chosen at Start (remembered):**

- _Live workout:_ timer, per-exercise rest timer, set rows.
- _Log a finished workout:_ no timer; fast entry.
  **Exercise card (both modes):** name, "..." menu (replace, remove, notes, rest timer). A single line "Last time: 3 x 8 @ 60 kg" with a
  button **Same as last time** that fills AND completes all sets in one tap. Below it the sets table: Set | Previous | weight | reps.
- A set completes AUTOMATICALLY when weight and reps are both filled (setting "Auto-complete sets", default ON; a small checkmark shows
  the state and a tap undoes it). Bodyweight needs reps only; timed needs seconds.
- **Quick log:** a button opens a small sheet: Sets [- 3 +], Reps [- 8 +], Weight [- 60 +] kg, an optional "different weight per set"
  toggle, and **Log 3 sets**. For finishing a workout fast.
- Complete-all button for the exercise. Set type (warm-up, drop, failure) by tapping the set number. RPE hidden unless enabled.
  **Add exercise:** the only search bar; muscle chips; Recent; Frequent; "for this workout"; Create exercise (private).
  **Finish:** blocked with no completed sets (Discard or Keep going); summary with duration, volume, sets, PRs; optional Save as routine.
  **History row:** friendly date, name, duration, volume, sets, PR badge; one "..." menu (Repeat, Edit, Delete with Undo).
  **Cardio and activities:** a bottom-sheet picker with search (walking, running, treadmill, cycling, swimming, rowing, elliptical, stair
  climber, jump rope, hiking, HIIT, yoga, pilates, dance, zumba, martial arts, football, cricket, badminton, basketball, tennis, other).
  Fields: Duration (min) and Distance (km) where relevant, labeled.
  **Reliability:** write-ahead to SQLite on every change; stale-session prompt after 6 hours; duration to the last completed set.
  **Targets (measure and report taps AND typed characters):** repeat last workout unchanged, 5 exercises x 3 sets: Start + 5 x "Same as
  last time" + Finish = 7 taps. A new 5-exercise workout via Quick log: 20 taps or fewer.

### 3.2 Weigh-in cadence (asked at sign-up)

In onboarding Stage A after the goal: "How often will you weigh yourself?" Daily / Weekly (choose weekday) / Monthly (choose date) /
I'll log when I remember. Default Weekly, Monday morning. One line of honesty under it: Daily gives the best trend; Weekly works well;
Monthly is too slow for automatic calorie changes, so we only suggest changes.

- Stored on the profile: weigh_in_frequency, weigh_in_day, weigh_in_time, reminder_enabled (new migration; RLS as usual).
- Local reminders (expo-notifications) at the chosen time, permission asked in context, quiet hours, snooze, "skip this time".
- Today shows a quiet "Log weight" card only when due or overdue. One-tap entry sheet: last value prefilled, number pad, +/- 0.1,
  kg/lb. Missed weigh-ins reschedule without any shaming copy.
- Adaptation follows the cadence: Daily and Weekly users: adjust weekly (daily) or every two weeks (weekly, needs at least 3 weigh-ins over
  14 days); Monthly users: a monthly SUGGESTION only (needs 2 weigh-ins 28+ days apart, change capped at 3%). Engine tests for each.
- SAFETY: blocked users and anyone with eating-disorder history are NOT asked for weight and get no weight reminders or weight screens.

### 3.3 Coach v2 (needs the Worker for real AI; the UI can be done now)

- Purpose: ask and log. A header with the title only. Technology notes such as "PII stripped" are removed from the UI.
- Intents: log food or workout, ask about the plan, ask about progress, "what should I eat" (deterministic suggestions from dishes and
  foods within today's remaining macros; AI only phrases them), explain a target change (from the engine's reason), small talk.
- Quick-reply chips that depend on the time and context. After a log: one useful line, for example "32 g of protein left today. Options:
  ..." (hidden for sensitive and blocked users).
- Cards for log proposals (never with placeholder numbers); concise replies; typing indicator; grouped messages; clear error states.
- The numbers always come from the engine and the user's data, never from the model.

### 3.4 Calories burned: method hierarchy and honesty

Perfect is impossible: every app estimates, and errors of 20-40% are normal. The goal is a sourced, consistent, explained estimate.

1. MEASURED: if Health Connect or HealthKit provides active calories for the period, use it and label "from your phone or watch".
2. DISTANCE and SPEED: walking and running with the ACSM equations; cycling by speed band (Compendium MET).
3. ACTIVITY and INTENSITY: Compendium of Physical Activities MET values (cite the code per activity in docs/CALORIE_METHOD.md).
4. STRENGTH: MET by effort, applied to working time (sets and short rests), not the whole wall-clock duration.
   Show **active calories (above resting)**, as a range ("about 300-380 kcal"), with a "How is this calculated?" sheet. They are never added
   to the eating budget (our targets already include activity). Use the user's current weight. Hidden for blocked and sensitive users.
   Sanity vectors (the agent must verify each against the sources and cite them): running 5 km in 30 min is about 5 kcal per kg (60 kg = about
   300, 70 kg = about 350 kcal above resting); walking 5 km/h for 60 min at 70 kg is about 175 kcal above resting; cycling 16-19 km/h for
   30 min at 70 kg is roughly 200 kcal above resting. Unit tests use published reference values; no unverified numbers.

### 3.5 Progress v2 (data-forward, no filler)

Range selector (4 weeks, 12 weeks, 6 months, all). Cards, in this order:

1. Weight: 7-day average line, goal line, change since start, number of weigh-ins (confidence). Hidden for sensitive and blocked users.
2. Training: workouts per week vs your target, weekly volume trend, hard sets per muscle group this week, a consistency calendar.
3. Strength: tap an exercise for estimated 1RM over time, best sets, personal records list.
4. Nutrition: calories and protein vs target over 7 and 30 days, adherence rate (hidden for sensitive and blocked users).
5. Activity: steps trend and estimated active calories (labeled estimate).
6. Body: waist and other measurements, private progress photos.
7. Weekly review: the check-in and any proposed target change with the reason.
   Every number is computed from the user's logs through the engine. Empty states say what to log next. No placeholder data.

## 4. Prompts for AntiGravity (paste one at a time, in this order)

Order: finish whatever is already running (G0/G1) -> DS2 -> W3 -> CAL -> PRG -> WI -> G2 -> CO2.

### DS2 — Design system v2 and slop removal (JS-ONLY)

```
Task DS2 "design-v2". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: design-v2. Read docs/PREMIUM_REBUILD_PLAN.md sections 1, 2
and 3.1 (history and cardio rows), apps/mobile/src/theme/*, components/*, and every screen under apps/mobile/app.
1. AUDIT first: write docs/DESIGN_AUDIT.md listing every violation of the section 2 rules and ban list with file and line (floating gear,
   sparkle icons, nested glass, glow borders, clipped chip rows, raw ISO dates, jargon copy, touching icon buttons, unlabeled fields).
2. TOKENS v2: spacing 4/8 scale, type scale (max 4 sizes per screen), radii, ONE elevation level, flat graphite surfaces, one accent colour,
   data colours only where meaningful; keep contrast 16/16 in dark and light; remove glow and gradient effects; blur only on tab bar and sheets.
3. COMPONENTS: ScreenHeader (title + optional single right action), Button (primary / secondary / text), IconButton (48 dp, 12 dp gap enforced),
   ListRow with an overflow "..." menu, Card (single level), ChipRow (wraps or fades at the edge, never clips silently), Sheet, SectionHeader,
   StatTile, EmptyState (no decorative icons), friendly date and number formatters (Today, Tue 2 Dec, 52 min, 6,420 kg), and one icon module
   wrapping a single icon family with fixed sizes. Delete unused or duplicate components.
4. APPLY to Today, Food, Train, Progress, Me, Coach, onboarding and every modal: remove the floating gear (settings live in Me), remove sparkle
   and other decorative icons (a single small AI marker on the coach entry is allowed), rewrite copy to plain and specific, remove internal
   jargon ("PII stripped", "queued for sync"), use the new components, and fix spacing.
5. LINT and TESTS: lint rules against raw hex colours, hard-coded spacing and icon imports outside the icon module; layout tests at 360, 411 and
   840 dp and font scale 1.3 and 2.0 for each tab; no tappable element within 12 dp of another.
Do not change behaviour or data logic. Phone checklist: docs/PHONE_CHECKLIST_DESIGN_V2.md. Report, with before and after screenshots if you can
take them, otherwise the audit list with fixed items marked.
```

### W3 — Workout v3 (JS-ONLY)

```
Task W3 "workout-v3". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: workout-v3 (start after design-v2 is merged). Read docs/PREMIUM_REBUILD_PLAN.md
sections 1 and 3.1, docs/LOGGING_REBUILD_PLAN.md section 5, apps/mobile/app/(tabs)/train.tsx, its components, stores and sync code,
packages/engine/src/workouts.ts, data/exercises.json.
Rebuild Train to section 3.1: Train home; full workout-type list including body-part days; the split chosen in onboarding with a recommendation
(implement the split engine if missing; days per week matters most; the user can always override); two logging modes (Live and Log a finished
workout); exercise cards with "Same as last time", auto-complete when weight and reps are filled (setting), Quick log sheet, complete-all, set
types, bodyweight/timed/assisted rows; Add exercise as the only search; finish rules; history rows with a "..." menu; cardio and activities
picker with labeled fields; write-ahead saving; stale-session prompt; delete the existing empty (0 completed set) sessions with a migration or
local cleanup; Undo everywhere. Ensure exercise coverage for every workout type (list gaps in docs/EXERCISE_COVERAGE.md and add our own entries
without images, flagged NEEDS TRAINER REVIEW). Use only the design-v2 components.
Tests: a simulated app kill mid-workout; auto-complete on/off; Same as last time; Quick log; stale session; empty finish blocked. Measure and
report taps AND typed characters for: repeat unchanged 5x3 (target 7 taps) and new 5x3 via Quick log (target 20 taps or fewer).
If the spec conflicts with the code, STOP and ask once. Phone checklist: docs/PHONE_CHECKLIST_WORKOUT_V3.md.
```

### CAL — Calories burned (JS-ONLY, engine plus UI)

```
Task CAL "calories-burned". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: calories-burned. Read docs/PREMIUM_REBUILD_PLAN.md section 3.4,
packages/engine (cardio MET code), the Cardio and Train UI.
1. AUDIT the current formulas: show a table of activity, formula, and an example result for 50, 60, 70 and 90 kg. Compare against the sanity vectors
   in section 3.4 and flag differences. Do not trust my numbers: look up each value in a published source (Compendium of Physical Activities,
   ACSM running and walking equations) and write the source and code in docs/CALORIE_METHOD.md.
2. IMPLEMENT the hierarchy: measured active calories from Health Connect if available, else distance/speed equations, else Compendium MET
   by activity and intensity, else strength by MET applied to working time. Show active calories above resting, as a range, with a
   "How is this calculated?" sheet and the source label. Use the user's current weight. Never add burned calories to the eating budget.
   Hide for blocked and sensitive users.
3. Unit tests with the published reference values, property tests (monotonic in weight and duration, never negative, no NaN), and a UI test.
4. Add weekly active calories (estimate) data for the Progress screen. Phone checklist: docs/PHONE_CHECKLIST_CALORIES.md.
```

### PRG — Progress v2 (JS-ONLY)

```
Task PRG "progress-v2". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: progress-v2. Read docs/PREMIUM_REBUILD_PLAN.md sections 2 and 3.5 and apps/mobile/app/(tabs)/progress.tsx
with its stores. Build Progress exactly to 3.5 using design-v2 components: range selector, weight trend with confidence, training cards (weekly
workouts vs target, weekly volume, hard sets per muscle, consistency calendar), strength (estimated 1RM chart per exercise, records), nutrition
adherence (hidden for sensitive or blocked users), activity, body measurements and private photos, weekly review. All numbers computed from logs
through the engine. Empty states say what to log next. No placeholder data. Charts: crisp, labeled axes and units, accessible labels.
Tests with fixtures, empty states, sensitive and blocked users, offline. Phone checklist: docs/PHONE_CHECKLIST_PROGRESS.md.
```

### WI — Weigh-in cadence and reminders (JS-ONLY plus one migration)

```
Task WI "weigh-in". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: weigh-in. Read docs/PREMIUM_REBUILD_PLAN.md section 3.2, onboarding code, packages/engine adaptWeekly,
the reminders code, the profiles migration.
Implement 3.2: the onboarding question (Daily / Weekly with weekday / Monthly with date / When I remember; default Weekly Monday morning) with the
honest one-liner; migration for weigh_in_frequency, weigh_in_day, weigh_in_time, reminder_enabled (RLS as usual; push to DEV; run the live tests);
local reminders with permission asked in context, quiet hours, snooze, skip; a quiet "Log weight" card on Today when due; one-tap weight entry
sheet; engine support for cadence-based adaptation (daily: weekly adjust; weekly: every two weeks with at least 3 weigh-ins over 14 days; monthly:
suggestion only, 2 weigh-ins 28+ days apart, change capped at 3%) without weakening any safety rule; blocked and eating-disorder-history users
are never asked about weight and get no weight reminders. Tests for each cadence and for the safety cases. Phone checklist: docs/PHONE_CHECKLIST_WEIGHIN.md.
```

### CO2 — Coach v2 (after the Worker is deployed; see COPILOT_PROMPTS.md P6)

```
Task CO2 "coach-v2". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: coach-v2. Read docs/PREMIUM_REBUILD_PLAN.md section 3.3 and docs/LOGGING_REBUILD_PLAN.md section 6,
coach.tsx, easyLog.ts, workers/api. Implement Coach v2 to 3.3: title-only header, intent handling, contextual quick replies, deterministic "what should I
eat" suggestions within remaining macros (AI only phrases them), explanations of target changes from the engine reason, log cards with real numbers
or "couldn't find X" options, typing indicator, clean error states. Numbers always come from the engine. Keep consent, quotas, blocked and sensitive
rules. Add 30 more safety tests (include Hindi, Telugu and Hinglish) and report the pass counts. Phone checklist: docs/PHONE_CHECKLIST_COACH_V2.md.
```

## 5. Phone acceptance additions

1. Train home: no floating buttons; history rows show friendly date, duration, volume and one "..." menu.
2. Start a workout, enter reps and weight: the set completes by itself (or Same as last time completes everything in one tap).
3. Log a finished workout with Quick log in under 20 taps. Force-close mid-workout: nothing lost.
4. Choose Bro split in onboarding and see body-part days; change the split later.
5. Sign up with Weekly weigh-ins: get the reminder, log weight in 2 taps; choose Monthly and see the "suggestion only" note.
6. Log 5 km running in 30 min: the burn shows a range, a source and a "How is this calculated?" sheet.
7. Progress: weight trend with confidence, weekly volume, an exercise 1RM chart, and clear empty states.
8. Walk every tab at 360 dp and font Large: nothing overlaps, no icon buttons touching, no raw dates, no sparkle icons.
