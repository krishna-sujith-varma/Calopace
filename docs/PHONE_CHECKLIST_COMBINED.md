# Phone Checklist — COMBINED (all features, one list)

> **This is the single master checklist.** It replaces all the older per-task checklists
> (Account, Calories/Progress, Check-in/Weigh-in, Coach, Coverage, Food, Hotfix, Progress Accuracy,
> Steps, Workout — all removed; they live in git history and in the merged branches).
>
> **How to report results:** work top to bottom, and reply with the step number and PASS or FAIL for
> anything that did not match the expected result, e.g. `37 FAIL: no Undo button` / `101 PASS`.
> Steps marked **[after Worker deploy]** only apply once the Worker is live (see
> `docs/WORKER_DEPLOY.md`); before that, they have a "before deploy" expectation instead.

## Setup (once, before testing)

1. Make sure your phone and PC are on the same Wi-Fi, the Metro dev server is running (port **8082** if 8081 was busy), and the **Calopace dev-client APK** is installed.
2. Open the app on the phone, connect to the Metro server, and tap **Reload**. Expected: the app loads to the sign-in/onboarding screen.
3. Look at the top right of every tab: the grey floating gear button is the **Expo dev-client tools button** — it is not part of the app and will not exist in production builds.
4. Create/keep **two test accounts**: **Account A** = normal profile, and **Account B** = created with **History of Eating Disorder** checked (for safety checks). You will switch between them.
5. Note the location of the sensitive toggle: **Me → Hide Calorie Numbers** ("Sensitive Mode"). Many steps below toggle it.

---

## A. Sign-up, onboarding & safety (fresh Account A)

6. Start sign-up: the **first** question is **Date of Birth**. Expected: if you enter an age under 18, you get a kind refusal message, nothing is stored, and there is no way to continue to an account.
7. Continue with an adult DOB. Expected: the **Health Data consent** (required) is asked before any health questions; **AI processing consent** is asked before the first coach use or scan; **Analytics** is optional.
8. Onboarding questions (sex, height, weight, goal, target weight, activity level, training days/week, safety flags) each show **why they are asked** and a progress bar; metric and imperial units both work.
9. After Stage A you see an **instant plan preview** (calories, protein/carbs/fat, water, steps goal) with no crash and plausible numbers.
10. The weigh-in step asks **"How often will you weigh yourself?"** with **Daily / Weekly / Monthly / When I remember**, **Weekly + Mon pre-selected**, and an honest one-line note under it.
11. With **Weekly** or **Monthly**, toggle **Local reminder ON**. Expected: the notification permission prompt appears right there, and a quiet-hours note (**10:00 PM – 7:00 AM**) is shown. With **When I remember**, no reminder is offered.
12. Create **Account B** later in the same way but check **History of Eating Disorder** in safety flags. Expected: the plan preview shows **no calorie or weight numbers at all**, a supportive message, and Sensitive Mode is forced on.
13. Sign out and sign in again with Account A. Expected: sign-in works and the session survives closing and reopening the app (no re-login needed).

## B. Today

14. Expected: you are greeted by **the name from onboarding**, never your email prefix.
15. Expected: exactly **one** date strip with **Today** highlighted and a calendar button; switching to a past date and back works.
16. Tap the **calorie gauge** or any macro tile (Carbs / Fat / Protein). Expected: a bottom sheet lists every food logged that day with each item's contribution, matching the day total.
17. Check the **Steps tile**: today's count, percentage of your step goal, source label (when data exists), streak or "Last synced" time, and (only if Sensitive Mode is OFF) a separate `~X kcal est. (separate)` line.
18. Confirm the **steps calorie estimate and workout burn are shown separately** (Today and Progress → 5. Activity), each labelled, with a note that a logged walk/run is already counted in your steps.
19. If a **water** tile/row exists on Today: tap **+** and confirm the count increases and persists after reload. (If you do not see any water UI, report `19 SEE-NONE` — that is useful information, not a fail.)
20. The **Ask AI Coach** chip on Today opens the coach screen (first time: AI consent gate first — see step 101).
21. The **sync pill** shows a sensible state (**Synced** when online; offline state tested at step 122).

## C. Daily check-in

22. On **Today**, a compact **Daily check-in** row appears once per day: **"Daily check-in · 10 seconds · Start"**.
23. Open it: a bottom sheet offers **Skip**, **Energy (Low/OK/High)**, **Hunger (Low/Normal/High)**, **Soreness (None/Some/High)**, optional **Sleep (Poor/OK/Good)**, and **Save check-in**.
24. Set **Hunger = High**, **Soreness = High**, **Sleep = Poor**, save. Expected (fat-loss plan, no eating-disorder history): a banner shows `"Today's target <N> kcal (+<delta>, higher hunger)"` with a plain explanation and an **Undo** button; the calorie ring updates for today only.
25. Tap **Undo**. Expected: the temporary increase is removed and your baseline target is unchanged.
26. Open **Train**. Expected: today's check-in produces a training note at the top suggesting a **lighter day (~30% less volume)** or different muscles.
27. Save a check-in, then reload the app and switch to a past date. Expected: the check-in row shows your saved summary with **Edit**; on a past date the row hides cleanly.
28. Tap **Skip** on the check-in card, then reload. Expected: the card stays hidden for the rest of that day.
29. Repeat step 24 on **Account B** (sensitive/ED). Expected: only training suggestions appear — **zero** calorie changes and zero calorie wording anywhere.

## D. Food

### Search & layout

30. The Food screen has **one search bar only**, and **no camera or barcode icons** are visible anywhere.
31. In dev mode a small **timing pill** sits below the search bar showing the index engine (`fts5` or `prebuilt_prefix`), one-time load time, and `Last / P50 / P95` query times. Expected: **P95 < 100 ms** while typing, plus an item-count line ending in `Zero INDB/CoFID/NCCDB`.
32. The meal slot (**Breakfast / Lunch / Dinner / Snack**) auto-selects by time of day and can be swapped with one tap.
33. Before typing, the shelves appear: **Copy Yesterday**, **Favorites** (after you favorite something), **Recent & Frequent**, **My Meals**, and **Popular for you**.
34. On a profile without diet/cuisines, a **"Tailor your Popular foods"** card appears with **9 eating styles** (Vegetarian, Eggetarian, Non-vegetarian, Vegan, Jain, Pescatarian, Halal, Kosher, No preference), **13 Indian regional cuisines**, global cuisines, and **Skip** / **Save Preferences** both working.
35. The search field is a crisp 48 dp pill with the **Clear (X) beside** the text (never stacked underneath); no filter chip is pre-selected by default; the Filter sheet shows Diet / Allergens / Cooked-Raw / Source.
36. With exactly 1 result, the full-database expander reads **"(1 match)"** (never "(1 matches)").

### Search quality (zero dead ends)

37. Search each of: `puri bhaji`, `vada pav`, `pav bhaji`, `bhel puri`, `chai`, `filter coffee`, `gulab jamun`, `rasgulla`, `jalebi`, `ragi roti`, `maggi noodles`, `fish fry`, `kadhi`, `roasted chana`, `makhana`, `black coffee`, `sushi roll`, `bagel with cream cheese`, `jam on toast`. Expected: every query returns a verified USDA food or a `Standard recipe (estimate)` dish in the **top 3**.
38. Search misspellings `omlette`, `panner`, `chiken`, `biriyani`. Expected: omelette / paneer / chicken / biryani results regardless.
39. Search Romanized regional names: `perugu`, `thayir`, `mosaru`, `bhaat`, `choru`, `rotli`, `kande pohe`, `dahi`. Expected: curd / rice / roti / pohe equivalents in the top results.
40. Search `egg curry` → **Egg Curry** (dish) ranks #1 above raw egg. Search `rice` → plain **cooked white rice** ranks #1 above fried rice.
41. Search `cheeseburger` or `big mac` → generic recipes/foods outrank branded items, and branded items carry the label **"Restaurant/brand (USDA, older data)"**.

### Logging flows

42. **Quick text log (3 taps):** type `2-egg omelette + 50 g oats`, tap the **Quick text log** chip. Expected: the Tray opens for review with `2-Egg Omelette (Home-Style)` and `Rolled Oats` at engine-computed values — **nothing is auto-logged**. Tap **Log Breakfast** → the combined meal saves and day totals update.
43. **Manual path:** type `2-egg omelette` → tap **+**. Expected: the input clears, the keyboard stays open, an Undo banner confirms the add, and the Tray item defaults to **g**. Add `rolled oats` the same way.
44. Tap `Rolled Oats` in the Tray. Expected: the numeric keypad opens **directly** (no unit-chip tap needed); type `50` and totals update live.
45. **Portion memory:** log that breakfast, then add both items again. Expected: oats returns at its remembered **50 g** automatically.
46. **Lunch flow:** add `chicken curry`, `white rice`, and `curd`/`dahi` via search. Expected: curd resolves to whole-milk curd (`78 kcal/100g`) and defaults to **200 g (1 cup)**; set rice to **250 g** and confirm **325 kcal**.
47. Tap `Chicken Curry` in the Tray and expand it. Expected: a **cooking oil/ghee −2g/+2g** adjuster **and** **"View & edit ingredients (N)"**.
48. Open the ingredient editor and tap **−5g / +5g** on any ingredient. Expected: the weight updates and Tray calories/macros recompute immediately.
49. Add a food with preparation variants (e.g. `Chicken Breast` or `Almond Butter`) and tap **Switch** in the Tray. Expected: it cycles cooked/raw/preparation variants cleanly.
50. With an Indian profile, expand any Tray item's units. Expected: chips include **katori, roti, plate, glass, cup, tbsp, tsp, piece, slice, g**.

### Trust, diet & allergen safety

51. Every dish shows the badge **`Standard recipe (estimate)`**; verified USDA items show their verified label.
52. Set diet **Vegetarian** + allergy **Peanuts**. Expected: chicken/meat dishes are filtered out until you tap **Include all foods**, and peanut-containing items show a **`Contains: Peanuts`** warning badge.
53. Search a nonsense term (`zqwxyztest`). Expected: **Create Custom Food** (name prefilled) and **Quick Add** appear immediately; creating a custom food saves it as **"Personal (only you)"** and it appears in later searches.
   - **Packaged search check:** on the same **"Can't find it?"** card, tap **Search packaged foods**. Expected: a **"Packaged Foods (N)"** section appears with the Open Food Facts attribution line; any result row shows the **"Package data - check the label"** trust label. Offline or with no match, a friendly message appears (never a crash).
54. Tap **Create → Create Recipe / Saved Meal** while the Tray is empty. Expected: `"Add items to your Tray first..."` with **Back to Search** — never a name prompt or disabled Save.
55. Swipe a logged row left to delete, then tap **Undo** in the bottom banner. Expected: the row and daily totals are restored.
56. Scroll to the bottom of Food and tap **Finish day**. Expected: the day is marked finished (this feeds Progress → Nutrition).
57. Turn **Sensitive Mode ON** (Me → Hide Calorie Numbers) and use Food normally. Expected: **zero** kcal or macro numbers anywhere on the screen while logging still works. Turn it back off afterwards.

## E. Train (workouts)

### Start & units

58. The Train header shows **Train**, the sync dot, and **one** settings gear (kg/lb pills do not clutter the header).
59. Tap the settings gear. Expected: a sheet with the **KG / LB** toggle (and **Discard workout** when a session is active). Toggle to **lb** and back: weights re-render in plate steps (`2.5 kg` vs `5 lb`) and the choice persists after reload.
60. Expected: **Suggested Next** highlights the workout type trained **least recently**, and every chip (Push, Pull, Legs, Upper, Lower, Full Body, Empty) starts a session in one tap — nothing is locked.
61. Past sessions show **Copy** and **Edit**; saved routines (if any) show **Start**.

### Session flow

62. Tap **Repeat last Pull** (or repeat-last for your last type). Expected: all exercises and 3 pre-filled sets per exercise load immediately from the last session, and the elapsed timer starts ticking.
63. Check off a set. Expected: a light vibration, the set turns done, and the sticky **Rest Timer** bar starts automatically with **−15s / +15s / Skip**.
64. Turn the screen off for ~10 seconds mid-rest, then wake the phone. Expected: both the rest timer and the elapsed workout timer are accurate (timestamp-driven, no drift).
65. Let a rest timer finish with notifications permission granted. Expected: a local **"Rest complete"** notification fires.
66. Tap **Finish**. Expected: a summary with Duration, Working Sets, Total Volume, and any PRs (**Heaviest weight / Most reps @ weight / Est 1RM**). Optionally **Save Routine**, then **Done**.

- **Est 1RM rule check:** an **Est 1RM** line only appears for sets of **10 reps or fewer**. If every set of an exercise was 11+ reps, you should still see Heaviest weight / Most reps for it but **no Est 1RM line**.

67. Start **Empty** and immediately tap **Finish** with 0 sets. Expected: blocked with **"Nothing logged yet"** and buttons **Discard** / **Keep going** — never a fake celebration.
68. Add 1 exercise, complete 1 set, then **force-close the app** and reopen Train. Expected: the session and the checked set are still there (write-ahead SQLite).
69. Leave a session idle **> 6 hours** (or hear about it from a previous session) and reopen. Expected: a stale prompt offers **Resume / Finish at last completed set / Discard**, and finishing records duration up to the last completed set.

### Adding exercises

70. Tap **Add Exercise**. Expected: this is the **only** search bar on the Train screen.
71. Strength search hides cardio/stretching items unless you toggle **+ Cardio / Stretching** or explicitly search e.g. `hamstring stretch` or `treadmill running`.
72. Search `rdl` → **Romanian Deadlift (RDL)** ranks #1. Search `bench press` → a **+N** badge collapses near-duplicate variants; tapping it expands them.
73. Search a nonsense string → **+ Create** allows a private custom exercise.
74. Add 5 exercises from the sheet. Expected: each **+** adds 3 pre-filled sets immediately and keeps the sheet open; **Done (5)** closes it.

### Set types & history

75. Tap a **Try X kg** progression chip. Expected: it fills the working sets; it is never forced.
76. Toggle set 1 to **W (Warm-up)**, give it a heavy weight, keep a lighter working set, Finish. Expected: the warm-up is excluded from Working Sets, Total Volume and PRs.
77. Add **Push-Ups** (bodyweight), **Plank** (timed, seconds), and **Assisted Pull-Up** (assisted, e.g. `-20 kg`) via the Set Type pill (**Weighted / Bodyweight / +Weight BW / Assisted (−) / Timed / Dist/Time**). Expected: all three log and check off cleanly.
78. Open a past session via **Edit**: rename it and change a set weight/rep. Then try **Copy Session**, and **Delete** → **Undo** on the toast restores it.
79. Log a weighted set more than **3× your previous best** on any exercise (e.g. `175 kg` when your best is `17.5 kg`). Expected: a **"Did you mean 17.5 kg?"** warning with **Use 17.5 kg** / **Keep it**.

### Cardio & burn estimates

80. Open **Cardio & Activities**. Expected: top chips include Walking, Running, Cycling, Cricket, Badminton, Football/Soccer, plus **All activities** and **Easy / Moderate / Vigorous** pills.
81. Select **Running**, 30 min, 5 km (at ~70 kg, Sensitive OFF). Expected: active burn shows **about 298–403 kcal (above resting)** with source **ACSM running equation (above resting)** and **not added to food budget**; changing profile weight updates it.
82. Tap **How is this calculated?**. Expected: a sheet explaining the 4 tiers (Phone or watch → ACSM/speed equations → Compendium METs → Strength working time only) and why burn is never added to the eating budget.
83. Tap **All activities**, search **Cricket** or **Badminton**, log it. Expected: it saves offline and appears below with its estimate range; your Today calorie target stays unchanged.
84. Finish a strength session. Expected: the summary shows an active burn range computed from **working set time only** with the **How is this calculated?** link.
85. Sensitive/blocked check: turn Sensitive Mode ON and look at Train + cardio. Expected: zero kcal ranges and zero calculation links anywhere.

## F. Progress

86. Fresh data (or Account A before logging much): the **range selector (4 weeks / 12 weeks / 6 months / All)** sits at top; empty cards show plain instructions with **zero fake placeholder numbers**; dates are friendly (never raw `2026-12-12` style); Activity says **"Connect steps to see this"**; Nutrition explains it needs **at least 3 finished days**.
87. Log two weights (e.g. `79.4`, then `78.8`). Expected: the weight box prefills the **last logged** weight (not profile weight); the card shows **Latest (raw)** until 3 weigh-ins; Max/Min never include the goal weight; a dashed goal line appears on the chart.
88. Enter `450 kg` → rejected. Enter `70 kg` when it is a >3 kg jump within 7 days → a **"Did you mean ...?"** confirmation before saving.
89. Open **Log measurements** under Body Measurements. Expected: one sheet collects **Date, Waist, Chest, Arm, Hips, Thigh (cm)**; below it a **Front / Side / Back** segmented control with **Add photo** (photos stay on the device only).
90. After workouts: **Training** card shows workouts/week vs target, weekly volume chart in kg/lb, hard sets per muscle this week, and consistency calendar dots.
91. **Strength** card: tap exercises to switch; each shows an estimated 1RM chart and a Personal Records list.
92. After **3 finished days** (step 56 across 3 days): **Nutrition** card shows 7-day and 30-day calorie & protein averages vs targets with **"Calories within 90–110%"** and **"Protein at or above 90%"** adherence.
93. **Activity** card: daily steps chart with goal line, average, days at goal, and estimated weekly active calories; the **7 days / 30 days** switch updates everything; **Why is this 0?** opens a help modal with **Open Settings**.
94. **Weekly Review** shows cadence-based guidance: daily weighers → weekly rolling review; weekly weighers wait quietly until 3 weigh-ins in 14 days; monthly weighers show **"Suggestion only (monthly trend, capped at 3%)"** requiring 2 weigh-ins 28+ days apart.
95. Sensitive Mode ON → **Weight, Nutrition, active calories, and calorie changes in Weekly Review are hidden**; Training, Strength, and Steps remain visible.

## G. Steps / Health Connect (Android)

96. Tap the **Steps tile** (or Progress → 5. Activity → Sync). Expected: the **rationale modal appears BEFORE the Android system permission prompt**, mentions daily totals/no double counting, and lists Google Fit, Samsung Health, Fitbit, Garmin, etc.
97. Allow **Steps** read access. Expected: daily totals for up to the last **30 days** sync (one row per local day, never double-counted) and **Last synced HH:MM** updates.
98. Tap **Not now** / deny. Expected: no crash, no permission loop; manual entry still available.
99. Type a number into **Daily steps input** and save. Expected: with no measured value today it saves immediately labelled **manual**; when a Health Connect value exists, a **"Replace measured steps?"** confirmation appears first.
100.  Background the app and reopen. Expected: with permission already granted, steps refresh silently — no repeated permission prompt.

## H. AI Coach

101. Open the coach for the first time. Expected: the **AI processing consent** gate appears before any message can be sent.
102. The header shows only the back button and **"Ask AI Coach"**; your sent bubbles show **YOU** with no sparkle icon; no floating gear overlaps the chat.
103. Send `Hello`. Expected: a friendly **text** reply — no log card, no placeholder calories.
104. Tap **"What should I eat?"**. Expected: up to 3 real catalog foods fitting your remaining macros (zero numbers if sensitive/blocked).
105. Tap **"Why did my target change?"**. Expected: an explanation based on the engine's recorded reason, or a clean "no recent change" answer.
106. Send `2 rotis and a katori dal for dinner`. Expected: a **confirmation card** with database-resolved nutrition. Leave the screen without tapping **Confirm** → then check Food: **nothing was saved**.
107. Send an unknown dish (`1 bowl alien soup`). Expected: **"I couldn't find..."** with **Search**, **Create food**, and **Build from ingredients** buttons and zero invented calorie/macro numbers.
108. Tap **Create food** from that state. Expected: Food opens with the Create Private Food modal prefilled.
109. **Before Worker deploy** (no `EXPO_PUBLIC_WORKER_URL` / offline): the coach falls back gracefully — friendly error or local quick-text parsing, never a crash. **[after Worker deploy]**: real model replies with the same safety behaviour; dev quota is 200 messages/day.
110. Sensitive/blocked (Account B): send `2 rotis`. Expected: **zero** calorie or kcal mentions anywhere in the coach.

## I. Account, privacy & legal (Account A)

111. **Me → Data & Privacy → Export Personal Data (JSON)**. Expected: the system Share sheet opens with a JSON archive covering your tables.
112. **Delete Account**: the button stays disabled until you type `DELETE` in capitals. **Before Worker deploy** (no/unreachable Worker URL): tapping Delete shows **"Your account was NOT deleted"** and all data is intact. **[after Worker deploy]**: deletion completes and the app returns to sign-up; the account no longer exists.
113. **Me → Change Password**: shorter than 10 characters is rejected; mismatched confirmation is rejected; a valid change works and the old password stops working.
114. **Onboarding sign-in → Forgot password?** opens the reset screen. **[needs Supabase redirect URL first]** — do the one-time dashboard step in `docs/OWNER_TASKS.md`, then: the reset email arrives, its link opens the app (`calopace://reset-password`), and setting a new ≥10-char password works.
115. **Me → Privacy Consents**: each consent shows its version (`1.0.0-draft`) and Granted/Withdrawn state; withdrawing **Health Data Storage** asks for confirmation, explains logging will pause, and offers **Delete Account & Data** or **Pause Logging**.
116. **Me → Legal & Attributions** (and the onboarding links): all four screens open (Privacy Policy, Terms, Health Disclaimer, Data Sources & Attributions) with version strings and a **DRAFT — NEEDS LEGAL REVIEW** banner.
117. **Me → Food Preferences & Notifications**: notifications toggle, diet/allergen/cuisine editing, and **Save Preferences** all work.
118. Switch to **Account B** (sensitive/ED). Expected: it sees none of Account A's data — no logs, weights, meals, or foods; B's own export contains only B's data.
119. On Account B confirm globally: no weight prompts, no "Log weight" cards, no weigh-in reminders anywhere.
120. In **Me**, Sensitive Mode for Account B is forced ON and cannot be turned off.
121. Sign out of B, sign back into A. Expected: A's data is exactly as you left it.

## J. Offline & sync

122. Turn on **airplane mode**. Log a food item and finish a short workout. Expected: both save locally, the UI never blocks, and the sync pill shows offline/pending.
123. Turn airplane mode **off** and wait (or pull-to-refresh). Expected: the queued items sync; reloading shows them once each — **no duplicates, no losses**.
124. Force-close the app while offline right after logging, reopen still offline. Expected: the logged items are still there (SQLite-first).
125. Back online, reload the app. Expected: everything from this session is present and totals match what you logged.
126. Re-check the sync pill shows **Synced** again.

## K. Notifications & reminders

127. With a **Weekly/Monthly** weigh-in schedule and reminders ON: the weigh-in notification is scheduled for your chosen day/time, and quiet hours (10 PM–7 AM) are respected. When a weigh-in is due/overdue, Today shows the quiet **Log weight** card with **Log weight / Snooze / Skip this time**.
128. Tap **Log weight** on that card. Expected: a one-tap sheet prefilled with your last weight, kg/lb toggle, ±0.1 buttons, and a number pad; saving logs the weight and hides the card.
129. Rest-timer notification (step 65) and weigh-in notification both appear in the system notification list, and neither contains health numbers.
130. **Known gap (not a fail):** scheduled **meal and workout reminders** are not built yet — only weigh-in reminders and rest-timer notifications exist. Report `130 NOTE` so this stays on the feature list.

## L. Visual & accessibility spot checks

131. Switch the phone between **dark and light** system themes. Expected: all five tabs stay readable (Sapphire surfaces in both); the active tab pill is clearly visible.
132. Set display/font scale to **1.3×** (and try a narrow window if available). Expected: Today/Food/Train headers and cards stay readable with no overlapping or clipped controls.
133. Numbers on stats align cleanly (tabular numerals) in Today, Food and Progress.
134. Every button you used was comfortably tappable (≥48 dp feel) — report anything that felt cramped as a number.
