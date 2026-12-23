# Phone Checklist — Daily Check-in & Weigh-in Schedule

## Part 1: Daily Check-in (Today + Train)

1. Open the app on **Today**.
   - **Expected:** A small **Daily check-in** card appears once per day with **Skip**, **Energy (Low / OK / High)**, **Hunger (Low / Normal / High)**, **Soreness (None / Some / High)**, optional **Sleep (Poor / OK / Good)**, and **Save check-in**.
2. Tap **Hunger -> High**, **Soreness -> High**, **Sleep -> Poor**, and tap **Save check-in**.
   - **Expected (fat-loss plan without eating-disorder history):** Today's target banner appears as `"Today's target <N> kcal (+<delta>, higher hunger)"` with a plain explanation and an **Undo** button, the Calorie ring updates for today, and a **Training adjustment (30% lighter)** note appears suggesting a lighter day or different muscles.
3. Tap **Undo** on the calorie target banner.
   - **Expected:** The temporary higher-hunger calorie increase is removed, and your baseline target stays unchanged.
4. Open the **Train** tab.
   - **Expected:** The same **30% lighter** training note from today's check-in appears cleanly at the top.
5. Check on a fresh day or test account and tap **Skip** on the Daily check-in card, then reload the app.
   - **Expected:** The card hides and stays hidden for that day.
6. Test with **Sensitive Mode** (Settings in **Me -> Hide Calorie Numbers**) enabled:
   - **Expected:** The Daily check-in only shows training suggestions; zero calorie changes and zero calorie wording appear anywhere.

## Part 2: Weigh-in Schedule at Sign-up & Quiet Weigh-in Card

1. Start onboarding -> pass Date of Birth and Goal -> look at the next step: **"How often will you weigh yourself?"**.
   - **Expected:** Options **Daily**, **Weekly**, **Monthly**, **When I remember** appear with **Weekly** + **Mon** selected by default and the honest one-line note underneath.
2. Pick **Weekly** or **Monthly**, toggle **Local reminder** ON.
   - **Expected:** Notification permission is requested right there in context, quiet hours (10:00 PM – 7:00 AM) note is shown, and no reminder nags for **When I remember**.
3. On **Today**, when a scheduled weigh-in is due or overdue (and Sensitive Mode / eating-disorder history are OFF):
   - **Expected:** A quiet **Log weight** card appears with **Log weight**, **Snooze**, and **Skip this time** (no shaming text).
4. Tap **Log weight**.
   - **Expected:** A one-tap weight sheet opens prefilled with your last weight, `kg / lb` toggle, **- 0.1** and **+ 0.1** buttons, and a number pad. Tap **Save weight** -> the weight logs cleanly and the card hides.
5. Open **Progress**:
   - **Expected:** Daily weighers adapt weekly; Weekly weighers wait cleanly until at least 3 weigh-ins over 14 days; Monthly weighers see `"Suggestion only (monthly trend, capped at 3%)"` requiring 2 weigh-ins 28+ days apart.
6. Repeat with an account that checked **History of Eating Disorder** during onboarding:
   - **Expected:** No weight reminders are enabled, and no "Log weight" cards or weight prompts appear anywhere.
