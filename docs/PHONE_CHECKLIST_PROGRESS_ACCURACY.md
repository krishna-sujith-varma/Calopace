# Phone Checklist — Progress Accuracy, Today Polish & Numbers Audit

## Part 1: Progress Accuracy

1. Open **Progress** on a fresh account with no logs yet.
   - **Expected:** Weight shows friendly labels (never `2026-12-12`), Activity shows **"Connect steps to see this"** with no 0 kcal burn row, Nutrition explains it needs **at least 3 finished days**.
2. Log 2 weights (e.g. `79.4 kg`, then `78.8 kg`).
   - **Expected:** Weight box prefills **last logged weight** (`78.8`), not profile weight; card displays **Latest (raw)** (no 7-day average until 3 weigh-ins), **Max/Min** never use the goal weight, and waist is no longer inside the Weight card.
3. Try entering `70 kg` (jump > 3 kg in 7 days) or `450 kg`.
   - **Expected:** `450 kg` is rejected; `70 kg` shows a **"Did you mean ...?"** confirmation before saving.
4. Open **Log measurements** under **6. Body Measurements & Private Photos**.
   - **Expected:** One sheet collects **Date, Waist, Chest, Arm, Hips, Thigh (cm)**. Below it is a **Front / Side / Back** segmented control with one **Add photo** button.
5. On **Food**, log a meal and scroll to the bottom -> tap **Finish day**. Repeat across 3 days.
   - **Expected:** Progress **4. Nutrition** calculates averages and shows **"Calories within 90–110%"** and **"Protein at or above 90%"** using finished days only.
6. On **Train**, log a weighted set over 3× your previous best (e.g. `175 kg` instead of `17.5 kg`).
   - **Expected:** A **"Did you mean 17.5 kg?"** warning lets you tap **Use 17.5 kg** or **Keep it**.

## Part 2: Today & Navigation

1. Open **Today**.
   - **Expected:** Only **one** date strip appears (with Today highlighted and the calendar button). You are greeted by the name you entered in onboarding (never your email address prefix).
2. Look at the **Daily check-in** row on Today.
   - **Expected:** Shows one compact line: **"Daily check-in · 10 seconds · Start"**. Tap it to open the bottom sheet, save, and see it collapse to one summary line with **Edit**. Switch to a past date -> the check-in row hides cleanly.
3. Open **Train** after saving a check-in with high soreness or low energy.
   - **Expected:** The training advice appears directly on the **Train** start card.
4. Check the bottom tab bar in dark and light modes.
   - **Expected:** The active tab pill is a clearly visible grey behind the selected icon and label.

## Part 3: Tap-to-Inspect Nutrition Numbers

1. On **Today**, tap the Calorie gauge or any macro tile (**Carbs / Fat / Protein**).
   - **Expected:** A bottom sheet lists every food logged for that day and its contribution matching the day total.
