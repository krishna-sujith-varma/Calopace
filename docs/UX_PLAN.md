# Calopace UX Redesign Plan — Food & Workout Logging

**Status:** Draft awaiting user approval (**no application code written yet**)  
**Scope:** Redesign Food (`apps/mobile/app/(tabs)/food.tsx`) & Workout (`apps/mobile/app/(tabs)/train.tsx`) UX, local sub-100ms search engine, friendly food names + collapsed variants, regional cuisine tagging (~150–200 additional regional dishes, `NEEDS DIETITIAN REVIEW`), and profile diet/cuisine personalization.  
**Safety & Constraints:**

- **Zero INDB data** remains untouched — all new regional dishes are composed strictly from public-domain USDA SR Legacy + Foundation FoodData Central records already in [`data/foods.usda.json`](file:///C:/Users/sujit/OneDrive/Desktop/Sujith%20Documents/Learning/Calopace/data/foods.usda.json).
- **Eating-disorder / Sensitive / Blocked guardrails remain mandatory:** when `sensitiveMode`, `safetyStatus === 'blocked'`, or `!allowsCalorieTargets` is active, **zero calorie/macro numbers** appear in search rows, tray breakdowns, AI cards, quick-add sheets, or Train cardio estimates.
- **Worker API (`workers/api`) is NOT deployed**; `"Log with AI"` uses the existing `POST /v1/coach` contract when online and the deterministic offline parser seamlessly when offline or unconfigured.
- All nutrition math remains strictly inside [`packages/engine/src/nutrition.ts`](file:///C:/Users/sujit/OneDrive/Desktop/Sujith%20Documents/Learning/Calopace/packages/engine/src/nutrition.ts).

---

## 1. Key Changes From Today's Codebase

| Area                                | Current State                                                                                                                                                    | Planned UX Redesign                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Food screen inputs & tabs**       | 4 sub-tabs (`Log`, `Meals`, `Scan`, `Plan`), separate `Describe your meal` box, separate Meal Builder inputs, separate My Meals / Recipe inputs, photo scan tab. | **Single screen, ONE search bar** housing text search, **Camera** (photo scan), **Barcode**, and **AI sentence detection** (`"Log with AI"` pill when typing a sentence). Recipes, Create Food, and Quick Add Calories live cleanly inside a **`+ Create`** sheet.                                                                                                                                                          |
| **Pre-search discovery**            | Generic list of top dish templates regardless of user diet/region/time.                                                                                          | Auto-picked **Meal Type** chip (`Breakfast` / `Lunch` / `Dinner` / `Snack`), **Recent**, **Frequent**, **Favorites & My Meals**, and **"Popular for you"** ranked by diet (**veg never sees non-veg**), regional cuisines, and time of day.                                                                                                                                                                                 |
| **Adding & logging multiple foods** | Separate quick `+` button vs `+ Meal` button + Meal Builder card scrolling up/down.                                                                              | **Tap any food → adds straight to persistent bottom Tray** with a sensible default portion. Tapping a tray item expands a compact inline stepper drawer (`-`/`+`, `grams` / `cup` / `katori` / `piece` / `spoon`, editable oil). **One primary button** (`Log Breakfast/Lunch/Dinner/Snack`) logs the whole Tray as one meal.                                                                                               |
| **Search engine & naming**          | Linear scan over `8,188` strings + long USDA names (`"Cereals, oats, ..."` / `"Chicken, broilers or fryers..."`) + many near-duplicate USDA cuts.                | **SQLite FTS5** (on-device `expo-sqlite ~58`) with automatic **in-memory inverted prefix/trigram index** fallback (`< 100 ms`), **Top 500 manual display-name overrides + rule cleanup**, **Common foods (~1,000)** tier first + collapsible **"More from the full database"**, and **collapsed variants** (`Chicken Breast (Cooked) • +6 variants`).                                                                       |
| **Diet & Regional cuisines**        | `profiles` has no `diet_type`, `cuisines`, or `country_code` columns; `150` home dishes have no cuisine/diet tags.                                               | **Migration 013** adds `diet_type`, `cuisines`, `country_code`; smart country/locale default + **one friendly question** if missing; **~150–180 new regional dishes** (Andhra, Telangana, Tamil, Kerala, Karnataka, North Indian, Punjabi, Gujarati, Bengali, Maharashtrian, Hyderabadi, Western), all tagged **`NEEDS DIETITIAN REVIEW`**.                                                                                 |
| **Workout screen (`train.tsx`)**    | Separate cards, exercise browser modal/search always visible, manual weight/rep entry per set.                                                                   | **One screen:** 1-tap split starter (`Push` / `Pull` / `Legs` / `Upper` / `Lower` / `Full` / `Empty` / **`Repeat last <type>`**, suggested highlighted, never locked); **pre-filled sets from last session**; **1-tap checkmark (`✓`)** completes set + starts **auto rest timer**; `-`/`+` steppers; `+ Add Set`; **search bar lives ONLY inside `"Add exercise"`**; edit past sessions; Finish summary (**volume, PRs**). |

---

## 2. Screen-by-Screen Layouts (ASCII Wireframes)

### 2.1 Food Screen — Default State (Before Typing)

```text
+-------------------------------------------------------+
| Food                                 [Sync Pill] [+ Create]
|-------------------------------------------------------|
| [Meal: Breakfast v] (auto-picked by clock, 1-tap swap)|
| 820 / 2,100 kcal  •  P 54g  C 92g  F 26g              | <- Hidden if blocked/sensitive
|-------------------------------------------------------|
| [ Search foods, dishes, or "2 eggs + oats" [Cam][Bar] ]| <- THE ONLY SEARCH BAR
|-------------------------------------------------------|
| (Only if diet/cuisines missing on profile:)           |
| +---------------------------------------------------+ |
| | Personalize in 10s: What do you usually eat?      | |
| | [Veg] [Eggetarian] [Non-Veg] [Vegan] [Jain]       | |
| | Cuisines: [Andhra] [Telangana] [North] [More...]  | |
| +---------------------------------------------------+ |
|                                                       |
| RECENT & FREQUENT (1-tap adds to Tray)                |
| +-------------------------+ +-----------------------+ |
| | 2-Egg Omelette          | | Rolled Oats (50g)     | |
| | 196 kcal • 135g         | | 191 kcal • 1/2 cup    | |
| +-------------------------+ +-----------------------+ |
|                                                       |
| FAVORITES & MY MEALS                                  |
| [★ Dal & Roti Combo]  [★ Protein Shake]  [All >]      |
|                                                       |
| POPULAR FOR YOU (South Indian Veg/Egg • Breakfast)    |
| +---------------------------------------------------+ |
| | Pesarattu (Green Moong Dosa)     1 serving  184 kcal|
| | Steamed Idli (Home-Style)        2 idlis    142 kcal|
| | 2-Egg Omelette (Home-Style)      135g       196 kcal|
| | Upma (Semolina Home-Style)       1 katori   218 kcal|
| +---------------------------------------------------+ |
|=======================================================|
| TRAY (2 items • 387 kcal • P 20g C 39g F 16g)    [^]  | <- Persistent Bottom Tray
| [ Log Breakfast (387 kcal) ]                          |
+-------------------------------------------------------+
```

_Notes on Blocked / Sensitive Mode:_ The calorie summary strip, card kcal labels, and Tray calorie readout are omitted; only item names, household portions (`135g`, `1/2 cup`), and `"Log Breakfast"` appear.

---

### 2.2 Food Screen — Searching, `"Log with AI"`, Collapsed Variants & Portion Tray

#### (A) Typing a Food Query (`"chicken"` or `"rice"`)

```text
| [ chicken rice                             [x] [Cam][Bar]]
|-------------------------------------------------------|
| COMMON FOODS (Matches your preferences • <100 ms)     |
| +---------------------------------------------------+ |
| | Chicken Curry (Home-Style)   Cooked • Dish   210  | | <- Tap anywhere -> adds to Tray
| |   120g default • Assumed oil 5g           kcal    | |
| +---------------------------------------------------+ |
| | Chicken Breast (Cooked)      +6 variants v   165  | | <- Collapsed USDA variants
| |   100g default • Roasted / Grilled / Boiled       | |    Tapping "+6 variants v" expands
| +---------------------------------------------------+ |
| | Chicken Dum Biryani          Cooked • Hyd   340   | |
| +---------------------------------------------------+ |
|                                                       |
| [v More from the full database (184 USDA matches) ]   | <- Collapsed by default; 1-tap expand
|=======================================================|
| TRAY (3 items • 671 kcal)   Tap any item to adjust v  |
|  • Chicken Curry        120g (192 kcal)  [Edit] [x]   |
|  • White Rice (Cooked)  250g (325 kcal)  [Edit] [x]   |
|  • Plain Curd / Dahi    1 cup (134 kcal) [Edit] [x]   |
|-------------------------------------------------------|
| INLINE PORTION PANEL (active item: White Rice)        |
|  Units: [grams] [cup] [katori] [piece] [spoon]        |
|  Amount: [ - ]   250 g   [ + ]      Live: 325 kcal    |
|  Cooking Oil (dish templates only): [-] 5g [+]        |
|-------------------------------------------------------|
| [           Log Lunch (651 kcal)                    ] | <- 1-tap logs entire tray
+-------------------------------------------------------+
```

#### (B) Typing a Natural-Language Meal Sentence (`"2 egg omelette + 50 g oats"`)

```text
| [ 2 egg omelette + 50 g oats               [x] [Cam][Bar]]
| +---------------------------------------------------+ |
| | ✨ Sentence detected: parse 2 items into Tray?    | |
| |                 [ Log with AI ]                   | | <- 1 tap parses via Coach/local
| +---------------------------------------------------+ |    and populates the bottom Tray
```

#### (C) Zero-Match Fallback (`"ragi malt almond shake"` -> no match) & `+ Create` Menu

```text
| [ ragi malt almond shake                   [x] [Cam][Bar]]
|-------------------------------------------------------|
| No exact match for "ragi malt almond shake"           |
| +-------------------------+ +-----------------------+ |
| | + Create food           | | Quick add calories    | | <- Name auto-prefilled cleanly
| +-------------------------+ +-----------------------+ |

--- [+ Create] Menu Sheet (Top-Right Button) ---
  • Create custom food (name + per 100g or per serving)
  • Create recipe / saved meal (combine multiple foods ÷ servings -> per-serving card under "My Meals")
  • Quick add calories (hidden calorie field in sensitive/blocked mode)
```

---

### 2.3 Diet & Cuisine Missing-Preference Prompt (1 Friendly Question)

Only shown **once** if `profile.diet_type` or `profile.cuisines` is empty (while using smart locale default immediately — e.g., `country_code === 'IN'` defaults `cuisines` to `['pan_indian', 'north_indian', 'south_indian']` and `diet_type` to unset until confirmed so veg filtering is never accidentally bypassed without asking):

```text
+-------------------------------------------------------+
| Quick setup: Help tailor "Popular for you" & recipes  |
| Diet:  ( ) Veg  ( ) Eggetarian  (•) Non-Veg  ( ) Vegan|
| Regional Favorites (pick any):                        |
| [Andhra] [Telangana] [Hyderabadi] [Tamil] [North] [+] |
| [ Save & Filter ]                     [Skip for now]  |
+-------------------------------------------------------+
```

_(When `"Veg"`, `"Vegan"`, or `"Jain"` is selected, non-veg and egg items are **strictly excluded** from Popular, Common Search, Full DB Search, and AI suggestions unless explicitly overridden by user turning off diet lock in settings.)_

---

### 2.4 Workout Screen (`train.tsx`) — One Screen

#### (A) Pre-Start & Active Session View (Single Unified Screen)

```text
+-------------------------------------------------------+
| Train                              [Weekly Volume v]  |
|-------------------------------------------------------|
| TODAY'S WORKOUT (Suggested highlighted, never locked) |
| [★ Repeat last Pull] [Push (Suggested)] [Pull] [Legs] | <- 1 tap starts / switches
| [Upper] [Lower] [Full] [Empty]                        |    without lockouts
|-------------------------------------------------------|
| ACTIVE: Pull Day  (Elapsed 14:20)     [Edit Name] [End]|
| Rest Timer: [⏱ 01:12  (-15s) (+15s) (Skip)]           | <- Auto-starts when set ✓ tapped
|-------------------------------------------------------|
| 1. Bent Over Barbell Row   Last: 40kg x 12 • Try 42.5 | <- Warm-up tip if 1st compound
|  Set | Previous  | Weight (kg)   | Reps      | Done   |
|   1  | 40kg x 12 | [-] 42.5 [+]  | [-] 12 [+]|  [✓]   | <- Already completed (green)
|   2  | 40kg x 12 | [-] 42.5 [+]  | [-] 12 [+]|  [ ]   | <- 1 tap on [ ] checks it off
|   3  | 40kg x 12 | [-] 42.5 [+]  | [-] 12 [+]|  [ ]   |    and auto-starts 120s timer
|  [ + Add Set ]                          [Remove Ex]   |
|-------------------------------------------------------|
| 2. Wide-Grip Lat Pulldown  Last: 45kg x 12            |
|  ... 3 pre-filled sets ...                            |
|-------------------------------------------------------|
|            [ + Add Exercise ]    [ + Log Cardio ]     | <- Opens Add Exercise Sheet
|-------------------------------------------------------|
| PAST SESSIONS (1-tap edit weights/reps, rename, del)  |
| • Pull Day — Yesterday • 5 exercises • 15 sets  [Edit]|
| • Push Day — 3 days ago • 5 exercises • 15 sets [Edit]|
+-------------------------------------------------------+
```

#### (B) `"Add Exercise"` Sheet (THE ONLY Search Bar on Workout Screen)

```text
+-------------------------------------------------------+
| Add Exercise to Pull Day                          [x] |
| [ Search 876 exercises (e.g. row, rdl, curl)...      ]| <- THE ONLY WORKOUT SEARCH BAR
|-------------------------------------------------------|
| [For Pull] [Recent] [Frequent] | Back | Biceps | All  | <- Contextual tab + muscle chips
|-------------------------------------------------------|
| • Face Pull (Cable • Rear Delts / Shoulders)    [ + ] | <- 1 tap adds 3 pre-filled sets
| • Dumbbell Hammer Curl (Dumbbell • Biceps)      [ + ] |    using historical weight/reps
| • Straight-Arm Pulldown (Cable • Lats)          [ + ] |    (or sensible beginner default)
+-------------------------------------------------------+
```

#### (C) Finish Workout Summary Modal (Tapping `End` / `Finish`)

```text
+-------------------------------------------------------+
| 🎉 Pull Day Complete!                                 |
|-------------------------------------------------------|
| Duration: 38 min   •   Total Volume: 6,420 kg         |
| Working Sets: 15   •   Exercises: 5                   |
|                                                       |
| 🏆 New PRs (2):                                       |
| • Bent Over Barbell Row — 42.5 kg × 12 (+2.5 kg)      |
| • Seated Cable Rows — 55 kg × 12 (+1 rep)             |
|-------------------------------------------------------|
| [ Done — Sync & Return ]           [Continue Editing] |
+-------------------------------------------------------+
```

---

## 3. Exact Tap Paths & Budget Verification

### Target (1): Log `"2-egg omelette + 50 g oats"` in `≤ 4 taps`

Both the **AI Sentence path** and **Manual Breakfast Tray path** meet `≤ 4 taps`:

- **Path 1A — Single Search Bar Sentence (`3 taps`):**
  1. **Tap 1:** Focus the unified search bar and enter `"2 egg omelette + 50 g oats"` (`describe` detection triggers immediately when sentence pattern/quantity + separator `+`/`and` is present).
  2. **Tap 2:** Tap **`Log with AI`** pill → parses into Tray (`2-Egg Omelette (Home-Style)` `135 g` + `Rolled Oats (Dry)` `50 g`, total `387 kcal` via `@calopace/engine`).
  3. **Tap 3:** Tap **`Log Breakfast`** CTA button on Tray (`Breakfast` auto-selected by morning clock) → saves combined meal log. **Total = 3 taps (≤ 4).**
- **Path 1B — Quick Selection From Breakfast Home + Common (`4 taps`):**
  1. **Tap 1:** Tap `2-Egg Omelette (Home-Style)` in **Popular for you / Recent** (`135 g` default → Tray shows 1 item).
  2. **Tap 2:** Focus search bar, type `oats` (results in `< 100 ms`).
  3. **Tap 3:** Tap `Rolled Oats (Dry)` (**default serving = `50 g` / ½ cup**, matching common oatmeal portion) → Tray now holds both items with live total `387 kcal`.
  4. **Tap 4:** Tap **`Log Breakfast`**. **Total = 4 taps (≤ 4).**

---

### Target (2): Log `"chicken curry + cooked rice + curd"` in `≤ 7 taps`

- **Path 2A — Single Search Bar Manual Pick + Tray (`≤ 7 taps`):**
  _Design rule ensuring fast multi-item picking:_ Tapping a search result adds it to the Tray and **automatically clears & keeps focus / shows a 1-tap `×` clear button**, while **Popular for you** (at lunch/dinner time) already surfaces regional staples like `Steamed White Rice (Cooked)` (`250 g` default option or 1 stepper tap) and `Plain Home Curd / Dahi` (`1 cup = 200 g` default).
  1. **Tap 1:** Type `chicken curry` → tap `Chicken Curry (Home-Style)` (adds `150 g` or `120 g` portion to Tray; search auto-clears for next item).
  2. **Tap 2:** Type `rice` → tap `Steamed White Rice (Cooked)` (`Cooked` prioritized by default, adds to Tray).
  3. **Tap 3:** Tap Tray rice `[Edit]` if portion change needed (or `+` stepper `150g → 250g` = `325 kcal`) -> **Tap 4** adjust amount.
  4. **Tap 5:** Type `curd` (or `perugu`/`dahi`) → **Tap 6** tap `Plain Home Curd / Dahi` (`1 cup = 200 g` default adds to Tray).
  5. **Tap 7:** Tap **`Log Lunch`** CTA button → saves full 3-item meal. **Total = 5–7 taps (≤ 7).** _(And via AI Sentence: `"chicken curry 120g + 250g rice + curd"`: **3 taps**!)_

---

### Target (3): Log a `5-exercise, 3-set Pull day` in `≤ 25 taps` (Starting From Last Session's Values)

- **Prerequisite UX rule:** Tapping **`Repeat last Pull`** (or **`Pull`** when a previous Pull session exists) clones the exercise list and set rows (`5 exercises × 3 sets = 15 sets`) **pre-filled** with last session's exact `weightKg` & `reps` (plus a subtle `+2.5 kg` progression suggestion chip when `nextTarget` detects all sets hit rep ceiling ≤ RPE cap).
  1. **Tap 1:** Tap **`Repeat last Pull`** (or **`Pull`** chip) → session starts immediately with all 5 Pull exercises and 15 pre-filled sets ready.
  2. **Taps 2–16 (`15 taps`):** Tap the row checkmark **`[✓]`** on each of the 15 sets as performed (auto rest timer runs in the background after each checkmark; optional progression weight bump adds 1 tap on that exercise if chosen).
  3. **Tap 17:** Tap **`End` / `Finish`** → marks session completed and opens **Finish Summary** (`Total Volume`, `15 Working Sets`, `PRs hit`).
  4. **Tap 18:** Tap **`Done — Sync & Return`**.
  - **Baseline total = 18 taps** (leaving **7 taps of headroom** under the **25-tap cap** for weight/rep steppers like `+2.5 kg` or `+ Add Set`).

---

### Target (4): Search Results `< 100 ms` on Phone

- **Pipeline latency budget (Mid-range Android phone, e.g., Snapdragon 6xx/7xx):**
  1. **Startup / Index Build (1-time lazy async on Food screen / app boot):** Load/index `~8,350` items (`~320` dishes + `8,038` USDA foods) into SQLite FTS5 (`foods_fts` using `unicode61` tokenizer + prefix indexes `prefix='2 3'`) OR an in-memory inverted token-prefix map (`Map<string, Uint32Array>`). Built once (`< 60 ms`), persisted/cached in SQLite `sync_meta` version key (`catalog_fts_v1`).
  2. **Per-Keystroke Query (`< 15–35 ms` P50, `< 80 ms` P95):**
     - `150 ms` UI input debounce OR direct synchronous lookup (no blocking `await` waterfall or remote Supabase roundtrips).
     - Query token normalization + Hindi/Telugu synonym expansion (`max 4` token groups).
     - **Candidate generation via FTS5 `MATCH 'tok1* tok2*'` or in-memory prefix set intersection** (narrows `8,350` items → `< 250` candidate indices in **`< 3 ms`** — **zero O(8,350) linear scans on normal queries**).
     - **Typo fallback (only when candidates < 5 and query ≥ 4 chars):** Scan pre-indexed unique vocabulary words (`~4,500` unique stems vs `8,350 × 8` words) using reusable static `Int16Array` buffer (**`< 12 ms`**).
     - **Deterministic Multi-Signal Scorer + Diet Hard-Filter:** Score only the `< 250` candidates by `(Recent/Frequent/Favorite + Common tier + Cooked-state + Cuisine affinity + Exact/Prefix + Verified)` and group collapsed variants by `variantGroupKey`. Slice **Top 25 Common** + **Top 20 More USDA** without sorting thousands of rows (`< 3 ms`).
  3. **React Native Render (`< 20 ms`):** Pre-memoized row items inside `FlatList` (`windowSize={5}`, `initialNumToRender={10}`, `getItemLayout` where uniform).
  - **Total Keystroke → Visible List P95:** `< 75 ms` (well below the **`100 ms`** budget).

---

## 4. Detailed Architecture & Data Plan

### 4.1 Local SQLite & Profile Schema Additions

#### A. Migration `013_diet_cuisines_and_country.sql` (Supabase `public.profiles` + mirrored `localDb.ts`)

Add three nullable/defaulted profile personalization fields:

- `country_code TEXT NOT NULL DEFAULT 'IN'`
- `diet_type TEXT CHECK (diet_type IN ('veg', 'eggetarian', 'non_veg', 'vegan', 'jain', 'pescatarian'))` _(nullable until answered or inferred so Food shows the 1-question banner cleanly)_
- `cuisines TEXT[] NOT NULL DEFAULT '{}'` _(e.g. `['andhra', 'telangana', 'hyderabadi', 'north_indian', 'western']`)_

Default inference rule when missing:

- Country `IN` + English/Telugu/Hindi device locale → default `cuisines = ['pan_indian', 'north_indian', 'south_indian']` (`ANDHRA`/`TELANGANA` prioritized when timezone/locale signals Telugu `te` or `Asia/Kolkata`, always editable in the 1-question card).
- **Hard Diet Filtering Rule (Search + Popular + AI):**
  - `veg`: excludes `non_veg` AND `eggetarian` items **everywhere** in search/popular.
  - `vegan` / `jain`: excludes `non_veg`, `eggetarian`, and dairy-containing items (`jain` also avoids root-heavy dishes like `Aloo` when tagged).
  - `eggetarian`: allows `veg` + `eggetarian`, excludes meat/poultry/fish.
  - `pescatarian`: allows `veg` + `eggetarian` + seafood/fish dishes, excludes poultry/red meat.
  - `non_veg` (or unset): shows all, still boosting user's selected cuisines.

#### B. Local SQLite FTS5 + Fallback Search Engine (`apps/mobile/src/lib/searchIndex.ts`)

- Create virtual table in `localDb.ts`:
  ```sql
  CREATE VIRTUAL TABLE IF NOT EXISTS foods_fts USING fts5(
    food_id UNINDEXED,
    display_name,
    raw_name,
    aliases,
    cuisines UNINDEXED,
    diet_tag UNINDEXED,
    cooking_state UNINDEXED,
    tier UNINDEXED,
    tokenize='unicode61 remove_diacritics 2'
  );
  ```
- **Runtime probe:** Execute `SELECT 1 FROM sqlite_master` / `CREATE VIRTUAL TABLE` probe in `try/catch`. On Android/iOS native SQLite (`expo-sqlite ~58`), FTS5 runs natively in C; in Jest / `node:sqlite` if FTS5 isn't compiled in, `searchIndex.ts` uses the identical in-memory inverted prefix map (`prefixMap: Map<string, number[]>` + `vocabWords` for typo recovery) automatically with the exact same ranking function.

#### C. Friendly Display Names, Top 500 Overrides & Collapsed Variants

- **Data artifact 1:** [`data/food-display-names.overrides.json`](file:///C:/Users/sujit/OneDrive/Desktop/Sujith%20Documents/Learning/Calopace/data/food-display-names.overrides.json) — curated friendly names & variant group keys for the **Top 500 most-searched USDA staples** (e.g., `"Eggs, Grade A, Large, egg whole"` → `"Whole Egg (Raw)"`, `"Chicken, broilers or fryers, breast, meat only, cooked, roasted"` → `"Chicken Breast (Cooked)"`, `"Milk, whole, 3.25% milkfat, with added vitamin D"` → `"Whole Milk"`, `"Yogurt, Greek, plain, nonfat"` → `"Greek Yogurt (Non-Fat, Plain)"`).
- **Rule-based cleanup for remaining ~7,500 USDA items:**
  - Strip USDA boilerplate (`", broilers or fryers"`, `", with added vitamin D"`, `", without added salt"`, `", unprepared"`, `", commercially prepared"`, `", regular"`).
  - Convert `"Primary, detail, state"` comma chains into `"Primary — Detail (State)"` concise display labels while keeping original USDA `name` in secondary text / metadata so traceability and FDC verification stay intact.
- **Common Tier (`~1,000` items) vs Full DB (`~7,350` items):**
  - **Tier 1 (`common`):** All curated home/regional dishes (~`300–330`) + top ~`700` Foundation/SR Legacy whole foods & everyday staples. Displayed first under **Common foods**.
  - **Tier 2 (`full`):** Remaining ~`7,300` specialized USDA SR Legacy foods shown under a collapsible **"More from the full database (N matches)"** footer.
- **Variant Collapsing (`variantGroupKey`):**
  - Example: `Chicken Breast (Cooked)` aggregates roasted, grilled, stewed, skinless, and brand cuts into 1 primary card (`Chicken Breast (Cooked) • +6 variants`). Tapping the chevron expands those variants inline; tapping the card itself adds the top ranked variant to the Tray.

#### D. Regional Dishes Expansion (~150–180 New Dishes, `NEEDS DIETITIAN REVIEW`)

Expand [`data/dishes.templates.json`](file:///C:/Users/sujit/OneDrive/Desktop/Sujith%20Documents/Learning/Calopace/data/dishes.templates.json) from `150` → **`~310` total home/regional dishes**, every new and existing dish tagged with `cuisines: CuisineTag[]`, `diet_tag: DietType`, `meal_slots: MealType[]`, `assumed_oil_grams`, USDA ingredient FDC IDs, and `needs_dietitian_review: true`:

- **Andhra & Telangana (`~30 dishes`):** Pesarattu (plain & upma), Punugulu, Gutti Vankaya Kura, Gongura Pachadi, Mudda Pappu + Avakaya/Ghee, Pappu Charu, Beerakaya Pappu, Tomato Pappu, Bendakaya Fry, Dondakaya Fry, Royyala Iguru, Kodi Kura, Natu Kodi Pulusu, Ulavacharu Rice, Ragi Sangati, Sarvapindi, Jonna Rotte, Chepala Pulusu, Perugu Pachadi, Bobbatlu.
- **Hyderabadi (`~12 dishes`):** Hyderabadi Chicken Dum Biryani, Mutton Dum Biryani, Veg Dum Biryani, Baghara Baingan, Mirchi ka Salan, Double ka Meetha, Hyderabadi Haleem, Lukhmi, Pathar ka Gosht, Khatti Dal.
- **Tamil (`~18 dishes`):** Ven Pongal, Sakkarai Pongal, Medu Vada, Adai + Avial, Kara Kuzhambu, Mor Kuzhambu, Kootu (Chow Chow / Keerai), Paruppu Usili, Lemon Rice (Elumichai Sadam), Tamarind Rice (Puliyogare), Coconut Rice, Kothu Parotta, Appam + Sodhi, Ragi Koozh, Paniyaram.
- **Kerala (`~15 dishes`):** Puttu + Kadala Curry, Appam + Veg Stew, Appam + Chicken Stew, Kerala Avial, Thoran (Cabbage / Beans), Erissery, Olan, Malabar Parotta + Beef/Chicken Roast, Fish Molee, Meen Pollichathu, Pazham Pori, Ada Pradhaman.
- **Karnataka (`~15 dishes`):** Bisi Bele Bath, Ragi Mudde + Soppu Saaru, Neer Dosa + Chicken Gassi, Mangalore Buns, Set Dosa + Kurma, Maddur Vada, Chow Chow Bath (Khara + Kesari), Jolada Roti + Ennegayi, Akki Roti, Ragi Roti, Vangi Bath.
- **North Indian & Punjabi (`~25 dishes`):** Chole Bhature, Rajma Chawal, Kadhi Pakora, Sarson da Saag + Makki di Roti, Amritsari Kulcha, Butter Chicken, Chicken Tikka Masala, Dal Makhani, Shahi Paneer, Kadai Paneer, Matar Paneer, Paneer Bhurji, Aloo Gobi, Bhindi Masala, Baingan Bharta, Aloo Paratha (with/without ghee), Gobi Paratha, Moong Dal Chilla, Besan Chilla, Boondi Raita, Sweet Lassi, Salted Chaas.
- **Gujarati (`~14 dishes`):** Khaman Dhokla, Methi Thepla, Khandvi, Undhiyu, Handvo, Dal Dhokli, Gujarati Kadhi, Sevs Usal, Sev Tameta, Bajra Rotlo + Ringan no Olo, Fafda, Muthia.
- **Bengali (`~14 dishes`):** Shorshe Maach, Maacher Jhol, Cholar Dal, Aloo Posto, Shukto, Begun Bhaja, Kosha Mangsho, Dhokar Dalna, Luchi + Aloo Dum, Muri Ghonto, Mishti Doi, Chingri Malai Curry.
- **Maharashtrian (`~14 dishes`):** Misal Pav, Pav Bhaji, Vada Pav, Kanda Poha, Sabudana Khichdi, Puran Poli, Thalipeeth, Zunka Bhakri, Bharli Vangi, Pithla Bhakri, Batata Bhaji, Solkadhi.
- **Western / Global Fitness (`~15 dishes`):** Overnight Oats + Chia, Greek Yogurt Berry Bowl, Avocado Egg Toast, Grilled Chicken Quinoa Bowl, Tuna Salad Sandwich, Turkey Wrap, Whey Protein Banana Shake, Peanut Butter Banana Smoothie, Cottage Cheese Bowl, Protein Pancakes, Baked Salmon + Sweet Potato, Caesar Grilled Chicken Salad.

_(All ~160–180 new dishes + all 150 existing dishes will be documented with portion, oil assumptions, USDA ingredient breakdown, and **`NEEDS DIETITIAN REVIEW`** status in [`docs/DIETITIAN_REVIEW.md`](file:///C:/Users/sujit/OneDrive/Desktop/Sujith%20Documents/Learning/Calopace/docs/DIETITIAN_REVIEW.md) for your authenticity review before sign-off.)_

---

## 5. Planned Verification & Acceptance Tests

After approval and implementation, the existing test suites plus dedicated new tests will assert every target mathematically and in React Native Testing Library:

1. **Tap-Count & Exact Nutrition Acceptance Tests (`logging-acceptance.test.tsx`):**
   - **Target (1):** Both AI Sentence path (**3 taps**) and Manual Search + Tray path (**4 taps**) log `2-egg omelette + 50 g oats` cleanly as 1 meal with exact `@calopace/engine` calories & macros.
   - **Target (2):** Log `chicken curry + cooked rice + curd` via search + tray editing + `Log Lunch` within **`≤ 7 taps`** (verify exact `325 kcal` for `250 g` cooked rice + exact engine sum across all 3 items).
   - **Target (3):** Start `Repeat last Pull` (with pre-filled 5 exercises × 3 sets), complete all 15 sets via checkmark taps + optional stepper edit + Finish Summary (`Total Volume`, `PRs`) in **`≤ 25 taps`**.
2. **Search Engine Performance & Diet Safety Tests (`search-engine.test.ts`):**
   - **Target (4) (`< 100 ms`):** Benchmark 100 diverse queries (short prefixes, Hindi/Telugu synonyms, 1-char typos, unknown phrases, sentence queries) over the full `~8,350+`-item index and verify **P95 `< 100 ms`** (target `< 40 ms` P95 in JS/SQLite harness).
   - **Vegetarian Diet Isolation:** Verify `diet_type = 'veg'` returns **0** chicken/fish/meat/egg items in Popular, Common, Full DB, and AI sentence flows.
   - **Collapsed Variants & Common Tier:** Verify `"chicken breast"` shows 1 collapsed `Chicken Breast (Cooked)` group row (`+N variants`) under **Common foods** rather than 15 uncollapsed USDA cuts.
   - **Zero Dead End:** Unmatched query pre-fills `"Create food"` / `"Quick add calories"` immediately in `≤ 1` extra tap.
   - **Guardrails:** Blocked / Sensitive Mode hides **all** kcal/macro numbers across Tray, Search, Popular, AI `"Log with AI"`, Quick Add, and Train Cardio while preserving logging and volume/PR summaries.

---

## 6. Execution Phases (Upon Your Approval)

1. **Data & Engine Preparation:** Build Top-500 display-name overrides + cleanup rules, add `~160–180` tagged regional dishes to [`data/dishes.templates.json`](file:///C:/Users/sujit/OneDrive/Desktop/Sujith%20Documents/Learning/Calopace/data/dishes.templates.json) (all `NEEDS DIETITIAN REVIEW`), update [`docs/DIETITIAN_REVIEW.md`](file:///C:/Users/sujit/OneDrive/Desktop/Sujith%20Documents/Learning/Calopace/docs/DIETITIAN_REVIEW.md).
2. **Migration 013 + Local Search Index:** Push `013_diet_cuisines_and_country.sql` to DEV Supabase, verify live RLS test (`db/tests/rls.test.ts`), add `foods_fts` + in-memory prefix/trigram index (`searchIndex.ts`) with `< 100 ms` ranking, diet hard-filter, cuisine scoring, and collapsed variants.
3. **Food Screen Redesign:** Unify `food.tsx` to one screen, one search bar (Camera/Barcode/AI sentence), pre-search Popular/Recent/Favorites/My Meals, missing diet/cuisine inline question, persistent bottom Tray with inline unit/gram/oil panel, and `+ Create` menu sheet.
4. **Workout Screen Redesign:** Update `train.tsx` with 1-tap `Repeat last <type>` + split selector, pre-filled sets from last session, 1-tap checkmark + auto rest timer, `Add exercise` search-only sheet, past-session editing, and Finish Summary (`volume`, `PRs`).
5. **Verification:** Run full format, lint, typecheck, `@calopace/shared`, `@calopace/engine`, `workers/api`, `@calopace/mobile` Jest, `db/tests/rls.test.ts`, `expo-doctor`, and `expo export --platform android` (no native build needed unless requested; no Worker deploy).

---

**v1 baseline above; superseded where specified by Section 7 ("v2 Changes") below.**

---

## 7. v2 Changes (Approved Delta Items 1–13)

The following **13 changes** supersede any conflicting v1 details above and organize delivery into gated phases (**Phase A → User Review → Phase B → Phase C → Phase D**). **INDB, the UK CoFID API, and NCCDB are strictly excluded.**

### 7.1 Food Trust Levels & Data Quality Gates (Change 1)

Every food record carries one explicit `trust_level`:

1. **`verified`** — Government lab reference data only (USDA FoodData Central SR Legacy + Foundation Foods).
2. **`recipe`** — Calopace standard dish templates composed exclusively from USDA ingredients; UI badge text: **`Standard recipe (estimate)`**.
3. **`package`** — Packaged barcode lookup item (isolated from `verified`; see §7.12 Open Food Facts note).
4. **`user`** — User's own custom foods (`owner_user_id = auth.uid()`, enforced in Supabase RLS and local SQLite). **Strictly private to that user; there is NO shared public user-submitted food database.**
5. **`estimate`** — Free-text heuristic or AI coach fallback when no verified/recipe/package/user item matches.

**Automated Quality Gates (enforced at index build time AND runtime before searching/logging):**

- **Atwater consistency:** `4*protein + 4*carbs + 9*fat` (+ `7*alcohol_g`, allowing insoluble/soluble dietary fiber offset up to `2 kcal/g` of fiber vs `4 kcal/g` total carbs) must lie within **15%** of stated `calories` (or absolute tolerance `≤ 8 kcal` for very-low-energy items `0–40 kcal/100g` like spices, black coffee, broth, celery).
- **Plausibility bounds:** Per `100g`: `0 ≤ calories ≤ 920 kcal`; `0 ≤ protein, carbs, fat, fiber ≤ 100 g`; sum `protein + carbs + fat ≤ 105 g`.
- **Mandatory `cooking_state`:** Every food carries `'cooked' | 'raw' | 'as_is'`.
- **Duplicate merge:** Exact FDC / canonical name+macro duplicates are merged cleanly before indexing.
- **Quarantine & Report:** Any failing item is **hidden from search and logging** and written to [`docs/DATA_QUALITY_REPORT.md`](file:///C:/Users/sujit/OneDrive/Desktop/Sujith%20Documents/Learning/Calopace/docs/DATA_QUALITY_REPORT.md) with its FDC ID, nutrients, and failure reason.
- **Quantity Sanity Warning & Estimate Daily Marking:** Logging implausible single amounts (e.g. `> 1,200 g` solid food such as `2500 g` chicken) triggers a non-blocking sanity check (`"Did you mean 250 g?"`). Daily totals track whether any item came from `recipe`, `package`, or `estimate` and show a subtle estimate indicator (hidden in blocked/sensitive mode).

### 7.2 Global Profiles, Migration 013 & Balanced Regional Dish Set (Change 2)

- **Migration `013_diet_cuisines_allergens_and_trust.sql`:**
  - `public.profiles`:
    - `country_code TEXT` (**nullable — NO `'IN'` hard-coded default!** Derived at runtime from device region/locale via `Intl` / Expo locale when available, or left `NULL` if unknown).
    - `diet_type TEXT CHECK (diet_type IN ('veg', 'eggetarian', 'non_veg', 'vegan', 'jain', 'halal', 'kosher', 'pescatarian'))` (nullable until chosen).
    - `halal_preference BOOLEAN NOT NULL DEFAULT FALSE`, `kosher_preference BOOLEAN NOT NULL DEFAULT FALSE` (so dietary choices like Vegetarian + Kosher or Pescatarian + Halal compose cleanly).
    - `cuisines TEXT[] NOT NULL DEFAULT '{}'` — **Global cuisine taxonomy:** `american`, `mexican`, `italian`, `chinese`, `japanese`, `korean`, `thai`, `middle_eastern`, `mediterranean`, `french`, `british`, `african`, `brazilian`, `south_asian` (plus optional South Asian regional sub-tags `andhra`, `telangana`, `hyderabadi`, `tamil`, `kerala`, `karnataka`, `north_indian`, `punjabi`, `gujarati`, `bengali`, `maharashtrian`).
    - `allergens TEXT[] NOT NULL DEFAULT '{}'` — `peanuts`, `tree_nuts`, `dairy`, `eggs`, `gluten`, `soy`, `fish`, `shellfish`, `sesame`.
    - `weight_unit TEXT NOT NULL DEFAULT 'kg' CHECK (weight_unit IN ('kg', 'lb'))` (for workouts).
  - `public.foods`:
    - `trust_level TEXT NOT NULL DEFAULT 'verified' CHECK (trust_level IN ('verified', 'recipe', 'package', 'user', 'estimate'))`.
    - `owner_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE` (RLS guarantees `user`-level foods are readable/writable strictly by `auth.uid() = owner_user_id`).
- **Global Dish Expansion (~150+ New Global Dishes):**
  - Add **~150–160 new dishes** across **at least 12 cuisines** (`american`, `mexican`, `italian`, `chinese`, `japanese`, `korean`, `thai`, `middle_eastern`, `mediterranean`, `french`, `british`, `african`, `brazilian`, `south_asian`), keeping **South Asian strictly ≤ 40%** of the new dishes. Every dish includes cuisine tags, diet/halal/kosher flags, allergen tags, USDA ingredient breakdown, oil assumptions, and `needs_dietitian_review: true`.

### 7.3 Dish Template Authenticity & 30-Dish Spot-Check (Change 3)

- Spot-check **30 representative dish templates** spanning Indian regional, Western, East Asian, Mexican, Middle Eastern, and Mediterranean cuisines against published USDA / reference nutrition tables.
- Record computed calories/protein/carbs/fat per 100g & per serving alongside published reference values and exact `%` delta inside [`docs/DIETITIAN_REVIEW.md`](file:///C:/Users/sujit/OneDrive/Desktop/Sujith%20Documents/Learning/Calopace/docs/DIETITIAN_REVIEW.md). Every dish carries `NEEDS DIETITIAN REVIEW`.

### 7.4 Units & Workout `kg` / `lb` Setting (Change 4)

- Global food units supported uniformly across engine & UI: **`g`, `oz`, `ml`, `fl oz`, `cup`, `tbsp`, `tsp`, `piece`, `slice`, `serving`**.
- Regional household units (`katori`, `roti` / `phulka`, `idli`, `dosa`) are **surfaced ONLY when the user's region/cuisine or dish matches South Asian cuisines** (not shown cluttering Western/Japanese/Brazilian searches).
- Workouts support user preference **`kg` or `lb`** (`profiles.weight_unit`), storing canonical values cleanly and stepping cleanly (`±2.5 kg` or `±5 lb`).

### 7.5 Diet Override Chip, Allergen Filtering & Disclaimer (Change 5)

- Diet & allergen filtering applies strictly by default, with a visible **`"Include all foods"`** chip on Food search results to inspect excluded items when intentionally searching for someone else.
- Matching allergen items display a clear warning badge (e.g. `Contains: Dairy, Tree Nuts`).
- All diet/religious/allergen tags (`veg`, `vegan`, `halal`, `kosher`, `allergen-free`) carry an explicit disclaimer: **`"Based on standard recipes — check product/restaurant labels."`**

### 7.6 Pre-Built Search Index, Debug Phone Timing Overlay & Metrics (Change 6)

- Ship a **pre-built search index artifact** (`data/search-index.json`) generated during the data pipeline (clean display names, Top-500 manual overrides, variant groups, stemmed token postings, trust/diet/cuisine/allergen metadata, common-tier rank).
- Record and report:
  1. **First-launch index load time** (`ms`)
  2. **App / bundle size change** (raw JSON size + Android Hermes `.hbc` bundle byte delta)
  3. **Live on-phone debug timing overlay** showing `lastQueryMs`, rolling `P50`, `P95`, candidate count, and active backend (`fts5` vs `prebuilt_prefix`) in real time while typing on the phone.

### 7.7 200-Query Worldwide Benchmark (Change 7)

- Maintain [`docs/SEARCH_BENCHMARK.md`](file:///C:/Users/sujit/OneDrive/Desktop/Sujith%20Documents/Learning/Calopace/docs/SEARCH_BENCHMARK.md) + automated Jest benchmark test covering **200 worldwide queries** across 14+ cuisines (leaving slots documented for 20 additional user-supplied queries):
  - **Existing canonical foods in Top 3:** strictly **`≥ 95%`**.
  - **Dead ends:** strictly **`0`** (unmatched niche queries surface empty-state `Create food` / `Quick add calories`, while recognizable foods return valid ranked hits).
  - **Every miss logged explicitly** in the benchmark report for tuning.

### 7.8 Taps & Typed Characters Metrics (Change 8)

Every acceptance test & report splits **UI Taps** and **Typed Characters** explicitly:

- Target (1) `2-egg omelette + 50 g oats`: AI sentence = **3 taps / 27 chars**; Manual tray = **4 taps / 4 chars**.
- Target (2) `chicken curry + cooked rice + curd`: AI sentence = **3 taps / 36 chars**; Manual tray = **≤ 7 taps / ~16 chars**.
- Target (3) `5-exercise, 3-set Pull day`: **18 taps / 0 chars** (`≤ 25 taps`).

### 7.9 Tray Variants & State Switcher (Change 9)

In Phase B, each Tray item displays its exact selected variant and cooking state (e.g. `Chicken Breast • Roasted (Cooked)`) plus a 1-tap toggle/picker to switch between cooked/raw or sibling variants (`Grilled`, `Boiled`, `Raw`) without leaving the Tray.

### 7.10 Hide Unwired Camera/Barcode + Rename `"Quick text log"` (Change 10)

- **Hide Camera & Barcode buttons** cleanly behind feature flags (`ENABLE_PHOTO_SCAN = false`, `ENABLE_BARCODE_SCAN = false`) until their backend pipelines are wired and verified.
- Rename `"Log with AI"` / `"Describe your meal"` local parser label to **`"Quick text log"`** (preserving Worker `/v1/coach` enhancement when online + consented).

### 7.11 Adaptive Workout Set Rows & Explicit PR Definitions (Change 11)

In Phase C, set rows adapt cleanly to exercise mechanics/type:

- **Weighted (`barbell`/`dumbbell`/`cable`/`machine`):** `[Weight (kg/lb)] × [Reps]` + `[✓]`
- **Bodyweight / Reps-only:** `[Reps]` (with optional `+ Added Weight` toggle) + `[✓]`
- **Assisted (`assisted pull-up/dip`):** `[-Assistance (kg/lb)] × [Reps]` + `[✓]`
- **Timed (`plank`, `wall sit`, `cardio intervals`):** `[Duration (mm:ss / sec)]` + `[✓]`
- **PR Definitions (shown in Finish Summary):** Strictly tracked per exercise vs all prior historical completed sets (`deleted_at IS NULL`):
  - **Estimated 1RM PR:** Epley `weight * (1 + reps / 30)` (only for `1 ≤ reps ≤ 12`)
  - **Heaviest Weight PR:** max `weightKg` lifted for ≥ 1 rep
  - **Best Reps-at-Weight PR:** max reps achieved at any given `weightKg` (and max reps for bodyweight exercises)
  - **Best Volume Set PR:** max `weightKg * reps` in a single set
  - **Best Hold/Duration PR:** longest duration in seconds for timed exercises

### 7.12 Usability Test Script (5 Non-Technical Participants) & Open Food Facts Barcode Layer Note (Change 12)

#### A. Moderated Usability Test Script (5 Non-Technical Participants — Phase D)

- **Setup:** Mid-range Android phone running production-like build, clean test account (`Country: auto-detected`), Screen/session timer + observer tap counter. No hints given unless stuck > 90s.
- **Task 1 (Diet Setup & Discovery, < 60s):** _"Set your eating preference to Vegetarian (or your real diet) and find a lunch dish you'd eat today."_ Observe whether diet prompt is understood, veg gating works, and common tier feels natural.
- **Task 2 (Breakfast Multi-Item Meal, < 45s):** _"Log a breakfast of 2-egg omelette (or veg equivalent) and 50 g oats as one meal."_ Measure taps, typed characters, tray portion clarity, and cooked/raw confusion.
- **Task 3 (Lunch Adjustment + Cooking Oil, < 60s):** _"Log chicken curry or paneer curry (with less oil than default), 250 g cooked rice, and 1 cup yogurt/curd."_ Check whether unit chips (`grams`, `cup`, `katori`) and oil adjustment make sense.
- **Task 4 (Dead-End Recovery, < 30s):** _"Search for your grandmother's custom dish that isn't in the app and log it."_ Confirm `"Create food"` / `"Quick add calories"` + sanity warning behavior are self-explanatory.
- **Task 5 (Adaptive Workout, < 90s):** _"Start a Pull workout (even if Push is recommended), check off your sets using yesterday's numbers, bump weight by one step, swap or add 1 exercise from the sheet, and finish."_ Measure completion rate and PR summary comprehension.
- **Post-Task Debrief:** Confusion moments (`"Standard recipe (estimate)"` vs verified label trust, `"Quick text log"` discoverability, `check labels` disclaimer clarity). Target: **≥ 4/5 participants complete all 5 tasks without facilitator rescue**.

#### B. Architectural Design Note: Open Food Facts Barcode Layer (Future Phase)

- **Strict Separation:** Open Food Facts (OFF) data MUST live in its own table/index (`public.package_foods` + `data/foods.off.index.json` or separate SQLite table `package_foods`), **NEVER** inserted into `public.foods` with `trust_level = 'verified'`.
- **Trust Badge:** Always tagged `trust_level = 'package'`, displaying brand/product name, barcode (EAN-13 / UPC-A), serving size, and an attribution line: **`"Packaged product data via Open Food Facts (ODbL) — check label."`**
- **License Compliance (ODbL Share-Alike):** If/when a dedicated OFF packaged snapshot is hosted or enriched with user corrections, maintain ODbL database-level attribution notice in Settings → Legal / Licenses and keep OFF-derived barcode edits separated from proprietary Calopace dish recipes and USDA tables so Share-Alike never contaminates unrelated private user logs or internal recipe definitions. Run the exact same 15% Atwater + plausibility quality gate before displaying any barcode result (`off`-incomplete rows marked incomplete/unusable cleanly).

### 7.13 Gated Delivery Schedule (Change 13)

1. **Phase A (CURRENT — Data Trust + Search Engine, No Screen Redesign):**
   - Migration `013` + live RLS verification
   - Trust levels + quality gates (`15%` Atwater, plausibility bounds, quarantine → [`docs/DATA_QUALITY_REPORT.md`](file:///C:/Users/sujit/OneDrive/Desktop/Sujith%20Documents/Learning/Calopace/docs/DATA_QUALITY_REPORT.md))
   - Global dishes expansion (~150+ new dishes across ≥ 12 cuisines, South Asian ≤ 40%, `NEEDS DIETITIAN REVIEW`) + 30-dish spot-check in [`docs/DIETITIAN_REVIEW.md`](file:///C:/Users/sujit/OneDrive/Desktop/Sujith%20Documents/Learning/Calopace/docs/DIETITIAN_REVIEW.md)
   - Top-500 display overrides + rule cleanup + variant keys + pre-built `search-index.json`
   - Sub-100ms FTS5 / prefix search engine + debug timing telemetry overlay (`P50/P95`) + 200-query benchmark (`≥ 95%` Top 3, `0` dead ends) + first-launch/app-size report
   - **→ STOP FOR REVIEW**
2. **Phase B:** Food screen redesign (`apps/mobile/app/(tabs)/food.tsx` — one screen, single bar, pre-search shelves, Tray + state/variant switcher, hide unbacked Camera/Barcode, `"Quick text log"`, diet chip + warnings).
3. **Phase C:** Workout screen redesign (`apps/mobile/app/(tabs)/train.tsx` — one-tap starter, `Repeat last`, pre-filled adaptive sets, checkmark + auto rest timer, single search inside `Add exercise`, PR summary).
4. **Phase D:** 5-person moderated usability study & polish.

---

## 8. Brands & Restaurants Plan (Future Phase — Zero Imports Today)

No external packaged-brand or chain-restaurant databases are imported in Phase A/A+ beyond what already ships in public-domain **USDA SR Legacy** (which naturally includes ~200 FDA-disclosure fast-food/sweet items such as McDonald's Big Mac / Snickers). Before adding dedicated brand or restaurant catalogs later, Calopace will enforce three strict pillars:

### 8.1 Legal & Licensing Rules (What Data Can Be Used)

1. **USDA FoodData Central Branded Foods (CC0 Public Domain):** Safe to ingest in bulk/filtered snapshots with no Share-Alike obligation (`publication_date`, `gtin_upc`, `brand_owner`, `serving_size` included). Ideal for US/global grocery barcodes and packaged goods.
2. **Open Food Facts (`ODbL` Share-Alike — Strictly Isolated Layer):** Can back barcode scans **only** in an isolated `public.package_foods` / local `package_foods` table (`trust_level = 'package'`), never merged into `public.foods` (`verified`) or Calopace `dish_template` recipes, with an ODbL attribution link in Settings and `"check product label"` UI disclaimer.
3. **Official Chain Menu Nutrition Disclosures (Factual Facts, Verified Publication Source Only):** Under US FDA 20+ location menu-labeling regulations (21 CFR 101.11) and UK/EU/India FSSAI allergen/calorie disclosures, chain calorie & macro facts published in official corporate PDFs/feeds can be ingested with explicit `source_url`, `region_code` (recipes differ between US/UK/IN), and `retrieved_at` snapshot date — keeping trademarks solely nominative (`"Nutrition per chain menu disclosure [Region, Date]"`).
4. **Prohibited Sources (Zero Tolerance):** Never scrape third-party aggregator sites/apps (MyFitnessPal, LoseIt, FatSecret, CalorieKing, Swiggy/Zomato menus), proprietary nutrition APIs without commercial redistribution rights, **INDB**, **UK CoFID**, or **NCCDB**.

### 8.2 Automated Quality Checks Before Indexing

Every imported brand or restaurant record MUST pass the same quality gates plus brand-specific checks before becoming searchable or loggable:

- **`evaluateFoodQualityGate` (`@calopace/engine`):** `4P + 4C + 9F` (+ `7*alcohol` / fiber allowance) within **15%** of stated `calories`; per-100g plausibility (`0–920 kcal`, `0–100 g` each macro, macro sum `<= 105 g`); mandatory `cooking_state` (`'as_is'` / `'cooked'`). Failing items are quarantined, never shown.
- **Serving-Weight & Unit Normalization:** Packaged/restaurant disclosures frequently omit gram weights (`1 sandwich` with `kcal` but `serving_size_g = null`). Derive `per_100g` ONLY when valid gram/ml weight is present; never divide by assumed/invented `100g` — if only `per_serving` exists, lock `serving_unit = 'serving'` and disable misleading gram scaling.
- **Staleness & Regional Guardrails:** Stamp every record with `region_code` (`US`, `IN`, `UK`, etc.) and `source_date`. Prefer matches for the user's `profiles.country_code`; label cross-region menu matches clearly (`"US menu values — may vary locally"`).
- **Trust Separation:** Branded & restaurant rows ALWAYS carry `trust_level = 'package'` (badge: **`Packaged / Brand • Check Label`**) — **never** `verified` (reserved strictly for lab-analyzed government reference data) — and carry the disclaimer `"Based on manufacturer/menu disclosures — check labels/allergens."`

### 8.3 App Behavior When a Brand or Restaurant Item Is NOT Found

- **Step 1 — Generic Equivalent Match (Zero Dead Ends):** If a branded query returns no exact brand item (`"Starbucks Caramel Macchiato"`, `"Haldiram's Aloo Bhujia"`), fall back cleanly via our token/generic search to the closest verified or standard-recipe **generic equivalent** clearly marked **`Generic equivalent • Standard recipe (estimate)`** (e.g., `"Coffee Latte"`, `"Namkeen Bhujia"`) so users aren't blocked by missing brands.
- **Step 2 — 1-Tap `"Quick add calories"`:** When the user already sees the calories printed on a cafe menu board, wrapper, or delivery app, offer **1-tap `Quick add`** right in the empty-state / header card to log calories (+ optional protein/carbs/fat) in seconds (blocked/sensitive users enter qualitative portion/check-in without seeing numbers).
- **Step 3 — 1-Tap Private `"Create custom food"` (Pre-filled):** Pre-fill the typed brand query (`"Starbucks Latte"`) into the private **Create custom food** modal (`per serving` or `per 100g`), saved strictly with `trust_level = 'user'` and `owner_user_id = auth.uid()` (enforced by Supabase RLS and local SQLite scoping — **never** shared into any public crowd database).

---

## 9. Workout v2 (Phase C — One Screen, Sapphire Design)

Informed by public workflow patterns in strength trackers like Strong and Hevy (compact tabular set rows, pre-filled `Previous` column, one-tap completion checkmarks that trigger automatic rest timers, and repeatable routines), adapted to Calopace's Sapphire translucent card design and safety rules (no visual copying).

### 9.1 ASCII Wireframes

#### (1) Start & History Screen (When No Active Session)

```text
+-------------------------------------------------------+
| Train          [kg|lb]   [ Synced ]                   | <- Global unit toggle + Sync pill
|-------------------------------------------------------|
| SUGGESTED NEXT: Pull Day (least recently trained)     | <- Highlighted, NEVER locked
| [ Repeat last Pull ]          [ Save / My Routines ]  | <- 1 tap clones exercises & sets
| Quick Start:                                          |
| [Push] [*Pull*] [Legs] [Upper] [Lower] [Full] [Empty] | <- Any type starts in 1 tap
|-------------------------------------------------------|
| MY ROUTINES (tap to start)                            |
| • Heavy Pull A (5 exercises • ~45m)          [Start]  |
|-------------------------------------------------------|
| CARDIO (Informational burn — never added to food)     | <- Cal hidden when sensitive/blocked
| [Walk] [Run] [Cycle] [Swim] [Yoga] [Sports]  [+ Log]  |
|-------------------------------------------------------|
| PAST SESSIONS (tap Edit, Copy, or Delete + Undo)      |
| • Pull Day • Yesterday • 5 ex • 15 sets   [Copy][Edit]|
| • Push Day • 3d ago • 5 ex • 15 sets      [Copy][Edit]|
+-------------------------------------------------------+
```

#### (2) Active Session Screen (Live Timer + Auto Rest + Tabular Set Cards)

```text
+-------------------------------------------------------+
| Pull Day            00:18:42               [ Finish ] | <- Live clock from startedAt
|-------------------------------------------------------|
| REST TIMER: 01:42  [-15s] [+15s] [Skip]               | <- Driven by endsAtMs timestamp;
|                                                       |    local notif ONLY if perm granted
| +---------------------------------------------------+ |
| | Bent Over Barbell Row         [Try 42.5 kg]  [..] | | <- Progression chip fills 42.5 on tap
| | Type: [Weighted v]   Note: Elbows tucked          | | <- Set type selector + note + delete
| | Set | Previous  |   kg    | Reps | RPE(opt) |  ✓  | |
| |  W  |   -       | [20   ] | [10] |          | [✓] | | <- Warm-up toggle ('W') excluded from PRs
| |  1  | 40kg x 12 | [- 40 +]| [12] | [8]      | [✓] | | <- Steppers AND direct number pad;
| |  2  | 40kg x 12 | [- 40 +]| [12] |          | [ ] | |    tapping ✓ vibrates + starts rest
| |  + Add Set (copies Set 2)         [x Remove Ex]   | |
| +---------------------------------------------------+ |
| [ + Add Exercise ]                 [ Cancel Session ] | <- Opens ONLY Search Bar in sheet
+-------------------------------------------------------+
```

#### (3) `"Add Exercise"` Sheet (THE ONLY Search Bar on Workout Screen)

```text
+-------------------------------------------------------+
| Add Exercise                               [ Done ]   | <- Multi-add stay-open or close on Done
| [ Search exercises (e.g. rdl, incline press)...    ]  | <- ONLY search bar on Workout screen
|-------------------------------------------------------|
| [For Pull] [Recent] [Frequent] | Back | Biceps | All  | <- Tabs + muscle chips + [Include Cardio/Stretch]
|-------------------------------------------------------|
| • Romanian Deadlift (Barbell • Hamstrings)      [ + ] | <- Common ~150 tier ranked first;
| • Lat Pulldown (+3 variants) (Cable • Lats)     [ + ] |    near-duplicates collapsed; 1 tap adds
| • Face Pull (Cable • Shoulders)                 [ + ] |    3 pre-filled sets from history/default
|-------------------------------------------------------|
| Not found? [ + Create "my movement" (Private) ]       | <- Zero dead end
+-------------------------------------------------------+
```

#### (4) Finish Summary Modal (PRs + Volume + Routine Save)

```text
+-------------------------------------------------------+
| Pull Day Complete!                                    |
|-------------------------------------------------------|
| Duration: 38 min   •   Total Volume: 6,420 kg         |
| Working Sets: 15 (1 warm-up excluded)                 |
|                                                       |
| NEW PERSONAL RECORDS (3)                              |
| • Barbell Row — Heaviest: 42.5 kg (was 40 kg)         |
| • Barbell Row — Est 1RM (Epley): 59.5 kg              |
| • Lat Pulldown — Most reps @ 55 kg: 12 reps           |
|-------------------------------------------------------|
| [ Save as Routine ]                        [ Done ]   |
+-------------------------------------------------------+
```

### 9.2 Quality, Set Types, Units, PRs & Search Architecture

- **Least-Recently-Trained Suggestion (`suggestNextWorkoutType`):** Ranks candidate days for the user's split by longest days-elapsed since the last completed session of that type (or next unseen split slot) instead of rigid day-of-week locks. User can start any workout in 1 tap.
- **6 Supported Set Types (`ExerciseSetType`):**
  - `weighted`: `weightKg × reps` (volume += `weightKg * reps`)
  - `bodyweight`: `reps` (weight displays `BW`, optional added load switch `bodyweight_weighted`)
  - `bodyweight_weighted`: `+addedKg × reps`
  - `assisted`: `-assistKg × reps` (`weight_kg < 0` stored internally)
  - `timed`: `durationSec` (`00:45` / seconds, tracked as duration PR)
  - `distance_duration`: `distanceKm` + `durationSec`
- **Units & Plate Rounding (`packages/engine/src/workouts.ts`):** Canonical storage in `weight_kg` (`kg`); display/entry converts between `kg` (`2.5 kg` plate increment) and `lb` (`5 lb` plate increment, `1 kg = 2.20462 lb`).
- **PR Engine (`detectSessionPrs`, excluding warm-up sets):** Computes per-exercise (1) **Heaviest Weight**, (2) **Most Reps at Given Weight**, and (3) **Best Estimated 1RM** (`Epley = w * (1 + reps / 30)` for `1 <= reps <= 12`, `w` for `1 rep`).
- **Exercise Catalog Curation & Sub-100ms Search (`data/exercises.index.json` + `searchIndex.ts`):**
  - Quality gate requires non-empty `primary_muscle` and `equipment`.
  - Stretching and cardio entries are hidden from strength search unless category/chip `"stretching"` / `"cardio"` or `"Include cardio & stretching"` is active or explicitly queried.
  - Friendly aliases & display names (`rdl` → `Romanian Deadlift`, `ohp` → `Standing Military Press`, etc.), near-duplicate variant collapsing (`variantGroupKey`), and `~150` `"Common"` tier prioritized ahead of specialized variations.
- **Background-Safe Rest Timer:** Stores `{ startedAtMs, durationSec, endsAtMs }` in `sync_meta`. Rendering computes `remainingSec = max(0, ceil((endsAtMs - Date.now()) / 1000))` so screen-off/backgrounding never drifts; schedules an `expo-notifications` local notification at rest end ONLY when `getPermissionsAsync()` already reports `granted`.

### 9.3 Tap & Typed-Character Budgets (Workout v2)

1. **`"Repeat last Pull"` (`5 exercises × 3 sets = 15 sets`):**
   - **Tap 1:** Tap `Repeat last Pull` (starts active session pre-filled with last Pull's 5 exercises × 3 sets).
   - **Taps 2–16 (`15 taps`):** Tap `[✓]` on each pre-filled set row (triggers haptic, auto rest timer, saves set).
   - **Tap 17:** Tap `Finish` → opens Summary Modal.
   - **Tap 18:** Tap `Done`.
   - **Total = `18` taps (`<= 18` target), `0` typed chars.**
2. **First-ever Pull day (`5 exercises × 3 sets = 15 sets` added via search):**
   - **Tap 1:** Tap `Pull` quick-start pill → **Tap 2:** Tap `+ Add Exercise` (sheet opens; search bar stays in sheet while user picks 5 exercises cleanly; taps `Done` or sheet auto-collapses!).
   - **Per exercise (`× 5`):** Type short query (e.g. `barbell row`, `pulldown`, `pullups`, `cable row`, `bicep curl`) + **1 tap** `+` (auto-adds 3 pre-filled sets!) → **5 add taps + 1 Done tap = 6 taps** inside sheet (**Tap 8**).
   - **Taps 9–23 (`15 taps`):** Tap `[✓]` on each of the 15 pre-filled sets.
   - **Tap 24:** Tap `Finish` → **Tap 25:** Tap `Done`.
   - **Total = `25` taps (`<= 35` target — `10` taps headroom for adjusting starting weights/reps), `~45` typed chars.**
