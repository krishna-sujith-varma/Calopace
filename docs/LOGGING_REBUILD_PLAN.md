# Calopace — Logging Rebuild Plan (Food + Workout + Coach)

Save as docs/LOGGING_REBUILD_PLAN.md. Every prompt below says "follow AGENTS.md" (standard procedure applies).

## 0. Why this rebuild

Earlier rounds passed their tests (tap counts, search speed, benchmarks) but the real experience on a real phone is poor:
too many controls, missing everyday foods, made-up numbers, and a workout screen that can be left running for days.
Tests measured what we chose to measure. From now on **no gate is "done" until the owner signs the phone acceptance script
(section 8) and the everyday-foods coverage set passes.**

## 1. Defects seen in the owner's screenshots (evidence)

| ID  | What the screenshot shows                                                                                                                                                                                                                        | Severity                                              | Gate  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- | ----- |
| S1  | Coach: typing "Hello" creates a log proposal "Hello (Estimate) 150 kcal, P6 C18 F5". "Bread Omlette (Estimate)" gets the SAME 150 kcal. The numbers are a fixed placeholder, not data.                                                           | CRITICAL (fabricated numbers, breaks our trust rules) | G0    |
| S2  | Train: "Pull Day Complete / Great session / Duration 3944 min / 0 working sets / 0 kg" while the screen says "No exercises added yet" and the timer reads 65:44:47. An empty workout can be finished and celebrated; a session ran for 65 hours. | HIGH                                                  | G0    |
| S3  | Train header: gear button overlaps the KG/LB toggles and the Synced pill.                                                                                                                                                                        | MEDIUM                                                | G0    |
| S4  | Food: "Bread Omlette" finds only "1 match" in "the full database" and nothing in Common. A very common dish is missing.                                                                                                                          | HIGH (coverage)                                       | G1    |
| S5  | Food: "Include all foods" and "All States" chips look selected by default; four filter controls compete with the search.                                                                                                                         | MEDIUM                                                | G0/G2 |
| S6  | Food: search field is a tall oval with the clear (X) icon under the text.                                                                                                                                                                        | MEDIUM                                                | G0    |
| S7  | Food: "Save My Meal / Recipe" sheet says "Add items to your Tray first" yet asks for a name and servings; "Save My Meal" looks disabled.                                                                                                         | MEDIUM                                                | G2    |
| S8  | Owner report: the first-run "tailor your foods" card has no Indian cuisines; simple foods missing; searches fail.                                                                                                                                | HIGH                                                  | G0/G1 |
| S9  | Coach: the user's bubble uses a sparkle icon; a floating gear overlaps the chat.                                                                                                                                                                 | LOW                                                   | G0    |

## 2. What the best apps do (reference research, 5 Dec 2026)

**Workout apps**

- Hevy: build routines; add exercises, add sets and mark them by type; tapping the set number switches normal / warm-up /
  drop / failure; marking a set complete starts an automatic rest timer that is configurable per exercise; a PREVIOUS column
  shows what you did last time; optional RPE column; keep-screen-awake setting; plate calculator; supersets scroll to the
  partner exercise automatically; custom exercises.
- Fitbod: the plan and the log are the SAME screen: check off each set, edit weight or reps if you did something else; optional
  Reps in Reserve after an exercise; replace or swap exercises; add or remove sets; an "Added weight" field for bodyweight
  moves; guidance for one-sided (unilateral) exercises, "Bar + plates" and machine stacks. Users complain when logged sets
  disappear mid-workout, so reliability is a core feature.
- Other lifter apps: a numeric keyboard that can copy the previous set's value, apply a value to all sets, and increment or
  decrement; a "workout finish reminder" so you never forget to save; fully offline use.
  **Food apps**
- MyFitnessPal: one search bar; recent and frequent foods under it; per-meal Log button; Quick Add beside the search; saved meals;
  copy and swipe actions; a Verified marker. Its weakness is a crowd-sourced database full of unchecked duplicates.
- Indian apps set the baseline for our main market: HealthifyMe (20,000+ Indian dishes, katori and chapati servings, photo "Snap"
  with a claimed 60-70% recognition accuracy), Thali (Indian dishes with katori and piece portions, says so when unsure of a
  dish), LeanPlate (17,000+ Indian foods searchable in English or Hindi, barcode, one-tap re-log), DietMantra (dish-to-ingredient
  mapping, e.g. rajma chawal = rajma + rice + onion + tomato + masala), Smart Cal (Hinglish text and voice).
- An Indian food database needs four layers: the food and its numbers; portion units with gram weights (katori, roti, idli,
  glass, piece); names and aliases (Hindi, Roman spelling, regional names, misspellings); provenance (where each number came from).
  **Lessons**

1. Coverage of everyday foods comes before UI polish. A user who cannot find "bread omelette" leaves.
2. Portions in the units people really use, with grams behind them.
3. Aliases and spelling tolerance in the user's own words.
4. Never invent numbers. If unsure, say so and offer a way forward.
5. For an unknown dish, break it into ingredients and let the engine add them up, instead of guessing a total.
6. Workouts: one screen where plan = log, previous values, one-tap set completion, per-exercise rest timer, set types,
   crash-safe saving, no way to finish an empty session.

## 3. Decisions (principles)

- One job per screen; show only what the next action needs. Filters and advanced controls live behind one icon.
- No dead ends: every search and every parse ends with a way to log.
- No fabricated numbers, anywhere, ever. Every number has a source label.
- The plan is a suggestion; the log is the truth.
- Offline-first and crash-safe: a set or meal, once confirmed, is never lost.
- Real-device acceptance by the owner is part of "done".

## 4. FOOD logging spec (v3)

**Layout, top to bottom**

1. Header: "Food", date (today, swipe to change), small sync dot. Day summary line (hidden for sensitive or blocked users).
2. Meal tabs: Breakfast | Lunch | Dinner | Snacks (auto-picked by time). The diary of the selected meal is shown below so the user
   sees what is already logged.
3. ONE search bar: "Search food or type a meal". Icons inside it: barcode and camera and voice ONLY when each is enabled.
4. When the bar is empty: chips Recent | Frequent | My meals | Popular for you (these are shelves, not filters).
5. While typing: result rows with name, descriptor ("1 cup, cooked"), kcal (hidden if sensitive), a small source icon, and a round "+".
   Tap "+" = add default portion to the Tray. Tap the row = detail sheet.
6. Last row of every result list, always: "Can't find it? Create food · Build from ingredients · Ask AI to estimate (online)".
7. Tray (bottom bar, appears with the first item): count, total, one "Log to Lunch" button; expands to edit amounts.
8. Filters: ONE "Filter" icon -> sheet (diet, allergens, cooked/raw, source). Defaults come from the profile. Nothing looks
   selected by default. An active diet filter shows as a small pill "Vegetarian x".
   **Detail sheet:** variants (cooked/raw, brand) as a picker, unit chips with gram equivalents (g, oz, ml, cup, tbsp, tsp, piece, slice,
   serving, plus katori/roti/glass/plate where relevant), direct number entry, nutrition summary, ingredient list for dishes
   (editable: change amount or replace an ingredient), source label.
   **Diary row actions:** tap to edit amount; swipe to delete with Undo; long-press to copy to another meal or day; "Copy yesterday".
   **Create flows:** "Create food": name, serving size and unit, calories, protein, carbs, fat (per serving), private to the user.
   "Build from ingredients": search ingredients, set amounts and number of servings, save as My meal. "Save as My meal" is in the
   Tray menu (not a front-page control).
   **Rules**

- R1 A number appears only if it came from the engine on real data (verified, standard recipe, package, your food) or from an
  ingredient-based estimate that is labelled as such. R2 Unknown text never becomes a logged item; it offers Create / Build / Ask AI.
- R3 Default unit: natural unit for countable foods (egg, slice, roti, cup of curd), otherwise grams; remembered median wins.
- R4 A search never ends empty. R5 Cooked/raw is a variant picker, not two rows. R6 Diet is a preference, one tap to turn off;
  allergen warnings always show. R7 Region and cuisines re-rank, they never hide global foods. R8 Everything works offline except
  AI and barcode lookup.
  **First-run "Tailor your foods" card:** eating style (Vegetarian, Eggetarian, Non-vegetarian, Vegan, Jain, Pescatarian, Halal,
  Kosher, No preference) and cuisines as multi-select with a country-based default and a Skip button. India group: North Indian,
  South Indian, Andhra and Telangana, Tamil, Kerala, Karnataka, Gujarati, Maharashtrian, Bengali, Punjabi, Rajasthani, Hyderabadi,
  Indian street food. Plus global cuisines.

## 5. WORKOUT logging spec (v3)

**Train home:** primary "Start empty workout"; "Today's suggestion" card; My routines; Recent workouts (3) with "Repeat"; History.
**Active workout = a full-screen mode:** top bar with workout name (tap to rename), running timer and Finish. No unit toggles or gear
here; the "..." menu holds Discard workout, Notes, Rest timer, Units.
**Exercise card:** name (tap for history and instructions), "..." menu (replace, remove, reorder, notes, rest timer). Sets table:
Set (tap to change type W / D / F) | Previous | weight | reps | check. RPE column only if enabled in settings. Row types: weighted,
bodyweight, bodyweight + added weight, assisted, timed, distance. Tapping a field opens a number pad with +/- and "same as previous".
Completing a set starts that exercise's rest timer (haptic and sound). Bottom of the screen: "+ Add exercise" (the only search bar on
the screen, with muscle chips, Recent, Frequent, "for this workout") and Finish.
**Session lifecycle (state machine):** Idle -> Active -> Finished or Discarded.

- Every change is written to the local database immediately (write-ahead) so a crash or a killed app never loses sets.
- Finish is blocked with no completed working set: show "Nothing logged yet" with Discard or Keep going. No celebration with 0 sets.
- Stale sessions: on app open, if the active session has had no activity for more than 6 hours, ask Resume / Finish at the last
  completed set's time / Discard. Duration is measured to the last completed set, never to "now" after a long gap.
- Keep the screen awake during an active workout if that needs no new native module; otherwise report it.
  **Previous values:** last time this exercise was done (any workout); setting to use "same routine only".
  **History:** sessions with date, name, duration, volume; open to view or edit; delete with Undo. PRs exclude warm-ups.
  **Later (not now):** supersets, plate and warm-up calculators, watch apps.

## 6. COACH and Easy Log rules

- Separate chat from logging. A greeting or question gets a normal reply. A log proposal appears only when the text contains foods
  or exercises.
- Parse with the local deterministic parser and the alias list first. Unresolved item -> "I couldn't find X" with Search, Create food
  and Build from ingredients. Never a placeholder number.
- Online "Ask AI to estimate": the model returns INGREDIENTS and AMOUNTS only; the engine looks each ingredient up in verified data and
  adds them up; the card says "Estimated from ingredients" and is editable; saving as a private recipe is offered. The AI never
  returns calories or macros. Blocked and sensitive users see no calories.

## 7. MASTER CHECKLIST (tick only after phone acceptance)

**Data and search (D)**

- [ ] D1 Everyday foods set (docs/everyday-foods-queries.json, 154 queries): >= 95% overall and >= 95% Indian, first-run reported
- [ ] D2 docs/EVERYDAY_300.md: the 300 most common foods and dishes (India and global), 100% covered
- [ ] D3 Every dish decomposes into ingredients (visible and editable) with a yield factor and cooking oil
- [ ] D4 Portion units with gram weights on every dish and food (katori, roti, piece, plate, glass, cup, tbsp, tsp, slice)
- [ ] D5 Alias list: Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Gujarati, Marathi in Roman letters; common misspellings
- [ ] D6 Exact dish match outranks ingredient matches; a plain food outranks a dish that merely contains the word
- [ ] D7 400+ new Indian standard recipes and 150 global simple dishes, spot-checked with sourced references (>15% flagged)
- [ ] D8 INDB / IFCT not used until written permission exists (owner task)
- [ ] D9 Search timing P95 under 100 ms on the phone; D10 benchmark:check includes everyday set
      **Food UI (F)**
- [ ] F1 One search bar, nothing else competes with it; F2 empty-bar shelves (Recent, Frequent, My meals, Popular)
- [ ] F3 Diary of the selected meal visible; F4 Tray with one Log button; F5 "Can't find it?" row on every result list
- [ ] F6 Filters behind one icon, nothing selected by default; F7 diet pill with one-tap off; F8 allergen warnings
- [ ] F9 Detail sheet with variants, units, numeric entry, ingredients; F10 Create food (short form) and Build from ingredients
- [ ] F11 Swipe delete with Undo; copy yesterday; long-press copy; F12 first-run card with Indian cuisines and Skip
- [ ] F13 No dead ends; F14 no fabricated numbers; F15 sensitive and blocked users log without seeing numbers
- [ ] F16 Search bar layout correct at 360 dp and font scale 1.3; F17 breakfast logged by a new user in under 30 s
      **Workout UI (W)**
- [ ] W1 Train home (Start empty, suggestion, routines, recent, history); W2 full-screen active workout with minimal header
- [ ] W3 Set rows with set types, Previous, one-tap check and per-exercise rest timer; W4 number pad with same-as-previous and +/-
- [ ] W5 Bodyweight, added weight, assisted, timed and distance rows; W6 replace and remove exercise, add sets
- [ ] W7 Finish blocked when empty, Discard available; W8 stale-session prompt after 6 hours; W9 duration capped to last set
- [ ] W10 Write-ahead saving: kill the app mid-workout, reopen, no sets lost; W11 history view and edit with Undo
- [ ] W12 PRs exclude warm-ups; W13 previous values; W14 no overlapping header at 360 dp; W15 5x3 Pull day in 25 taps or fewer
      **Coach (C)**
- [ ] C1 "Hello" gets a greeting, not a log card; C2 unresolved items offer Search / Create / Build; C3 no placeholder numbers anywhere
- [ ] C4 Ask AI to estimate returns ingredients only; engine computes; labelled; C5 blocked users see no calories
- [ ] C6 sparkle icon fixed on user bubble, no overlapping gear; C7 60+ safety prompts pass; C8 canary PII tests pass

## 8. Real-device acceptance script (owner, Metro running)

1. Search "bread omelette": it is in the top 3. Add it, log to Breakfast. The diary shows it with a number and a source label.
2. Log lunch: chicken curry 120 g, cooked rice 250 g, curd 1 cup. Rice shows about 325 kcal.
3. Search "zzqxv": you get Create / Build / Ask AI options, never a blank screen.
4. Search 10 everyday foods your family eats. Note any miss: send them to Claude.
5. Coach: send "Hello". You get a greeting, no log card. Send "Bread Omlette": you get the dish with real numbers or a clear "couldn't find".
6. Open Train, start empty, tap Finish: it is blocked with Discard. Start Pull day, add 5 exercises, complete sets, force-close the app, reopen: nothing lost.
7. Leave a workout idle overnight: you get the stale-session prompt in the morning.
8. Rotate through 360 dp (small phone) or font size Large: nothing overlaps.
9. Give the phone to 2 people who have never seen the app: they log a breakfast without help in under 30 s; note where they hesitate.

## 9. GATES and PROMPTS (paste one at a time, in order)

### G0 — Stop the bleeding (JS-ONLY, small)

```
Task G0 "hotfix-logging". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: hotfix-logging. Read docs/LOGGING_REBUILD_PLAN.md
sections 1, 4, 5 and 6, apps/mobile/src/lib/easyLog.ts, coach.tsx, food.tsx, FoodPreferencesCard.tsx, train.tsx, workouts store/sync code.
1. FABRICATED NUMBERS: find and remove every placeholder estimate (a fixed 150 kcal P6 C18 F5 item). An unresolved item must never
   carry numbers. Greetings and questions ("Hello", "thanks", "what should I eat") must get a normal chat reply, not a log card.
   An unresolved food shows "I couldn't find X" with buttons Search, Create food, Build from ingredients (opening Food prefilled).
   Add tests for "Hello", "Bread Omlette", "asdf", and blocked and sensitive users (no calories mentioned).
2. WORKOUT LIFECYCLE: Finish is blocked when there is no completed working set (show Nothing logged yet with Discard or Keep going);
   no celebration copy at 0 sets; add Discard workout in the menu; on app open, if the active session had no activity for > 6 hours
   ask Resume / Finish at last completed set / Discard; duration is measured to the last completed set; every set change is written
   to SQLite immediately. Tests including a simulated app kill and a stale session.
3. TRAIN HEADER: move the gear and KG/LB toggles into a settings sheet so nothing overlaps at 360 dp and font scale 1.3.
4. FOOD SEARCH BAR: fix the tall oval layout (clear icon beside the text); no filter chip looks selected by default; collapse the
   filters behind one Filter icon; fix the "(1 matches)" wording.
5. FIRST-RUN FOODS CARD: eating style (Vegetarian, Eggetarian, Non-vegetarian, Vegan, Jain, Pescatarian, Halal, Kosher, No preference)
   and multi-select cuisines including Indian groups (North Indian, South Indian, Andhra and Telangana, Tamil, Kerala, Karnataka,
   Gujarati, Maharashtrian, Bengali, Punjabi, Rajasthani, Hyderabadi, Indian street food) plus global cuisines; default from country;
   Skip allowed; saved to the profile.
6. COACH UI: remove the sparkle icon from the user's bubble and the overlapping floating gear.
Phone checklist: docs/PHONE_CHECKLIST_HOTFIX.md.
```

### G1 — Data coverage (JS-ONLY data work; heavy)

```
Task G1 "data-coverage". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: data-coverage. Read docs/LOGGING_REBUILD_PLAN.md
sections 2, 4 and 7 (D items), scripts/import/*, data/*.json, packages/engine/src/nutrition.ts, docs/DATA_LICENSES.md.
1. Run docs/everyday-foods-queries.json ONCE (do not tune to it first). Report first-run pass rates by category with every miss and its
   top 5 results; write the misses to docs/COVERAGE_GAPS.md.
2. DISH FORMAT: every standard recipe is a list of ingredients (USDA FDC ids) with amounts, cooking oil, and a yield factor (raw to
   cooked weight). The app can show and edit the ingredients. Keep trust level 'recipe' (Standard recipe (estimate)).
3. ALIASES: data/aliases.json mapping spellings, misspellings and regional names (Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali,
   Gujarati, Marathi, in Roman letters) to canonical foods; tests.
4. FILL every miss with real USDA data or standard recipes made from USDA ingredients. Add at least 400 Indian standard recipes across
   the regions in section 4 and 150 simple global dishes. Every dish and food gets portion units with gram weights (katori, roti, piece,
   plate, glass, cup, tbsp, tsp, slice) with regional defaults. Mark NEEDS DIETITIAN REVIEW. Spot-check 40 new dishes against USDA
   references (FDC id or URL) in a table; flag over 15%.
5. docs/EVERYDAY_300.md: the 300 most common foods and dishes eaten in India and worldwide, each marked covered; cover 100%.
6. RANKING: an exact dish match outranks ingredient matches; a plain food outranks a dish that merely contains the word. Re-run the
   benchmarks; report everyday-set results first-run and after-fix SEPARATELY. Add the everyday set to benchmark:check.
7. Do NOT import INDB, IFCT, the UK CoFID API or NCCDB. Do not invent numbers.
Phone checklist: docs/PHONE_CHECKLIST_COVERAGE.md.
```

### G2 — Food screen v3 (JS-ONLY)

```
Task G2 "food-v3". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: food-v3. Read docs/LOGGING_REBUILD_PLAN.md sections 4 and 7
(F items). Rebuild apps/mobile/app/(tabs)/food.tsx exactly to the spec in section 4: one search bar, shelves, diary of the selected meal,
result rows with round "+", detail sheet with variants, units and ingredients, the always-present "Can't find it?" row, Tray with one Log
button, filters behind one icon, Create food (short form) and Build from ingredients, swipe delete with Undo, copy yesterday and
long-press copy. Keep every existing safety rule. Remove controls that are no longer needed. If anything in the spec is unclear or
conflicts with the code, STOP and ask once. Update tests. Report taps AND typed characters for: bread omelette; two-meal lunch.
Phone checklist: docs/PHONE_CHECKLIST_FOOD_V3.md.
```

### G3 — Workout v3 (JS-ONLY)

```
Task G3 "workout-v3". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: workout-v3. Read docs/LOGGING_REBUILD_PLAN.md sections 5 and 7
(W items) and apps/mobile/app/(tabs)/train.tsx and its components and stores. Rebuild Train exactly to section 5: Train home, full-screen
active workout with a minimal header, exercise cards with set rows (set types, Previous, one-tap check, per-exercise rest timer,
number pad with same-as-previous and +/-), all row types, replace/remove exercise, Add exercise sheet as the only search, finish rules,
stale-session prompt, write-ahead saving, history with edit and Undo, previous values. Keep screen awake only if no new native module is
needed. Tests include a simulated app kill mid-workout and a 5x3 Pull day (report taps). Phone checklist: docs/PHONE_CHECKLIST_WORKOUT_V3.md.
```

### G4 — Smart estimate from ingredients (needs the Worker live; P6 first)

```
Task G4 "smart-estimate". Follow AGENTS.md ("Standard procedure for EVERY task"). Branch: smart-estimate. Read docs/LOGGING_REBUILD_PLAN.md section 6, workers/api,
easyLog.ts. Add "Ask AI to estimate": the Worker prompts the model to return ONLY a JSON list of ingredients with amounts and a
cooking-oil guess for a named dish (validated with zod; any calories or macros in the response are rejected). The app resolves each
ingredient to verified foods, computes with the engine, and shows a card labelled "Estimated from ingredients" that is editable and can
be saved as a private recipe. Quota, consent, offline fallback (Build from ingredients) and blocked-user rules apply. Tests: 40 dishes,
report ingredient plausibility and totals versus references where they exist. Phone checklist: docs/PHONE_CHECKLIST_SMART_ESTIMATE.md.
```

### G5 — Real-device acceptance (owner)

Run section 8 with two other people. Send Claude the results. Only then tick the master checklist.

## 10. Owner tasks

- INDB / IFCT: ask the authors and ICMR-NIN for WRITTEN permission to use the data commercially (Claude can draft the email). Until then, coverage comes from standard recipes built on USDA ingredients.
- Deploy the dev Worker (prompt P6 in COPILOT_PROMPTS.md) before G4.
- Sanity-check the Indian dish lists for authenticity and missing everyday dishes; send misses to Claude.
- Keep sending screenshots: they found more than the tests did.
