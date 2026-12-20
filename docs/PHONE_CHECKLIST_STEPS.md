# Phone Checklist — Steps Tracking

Run these checks on your Android phone while Metro is running (reload the app after pulling `steps-tracking`).

1. **Confirm no custom gear button**
   - Look at the top right of Today, Food, Train, Progress, and Me.
   - Expected: The grey floating gear/tools button is the **Expo dev-client tools button** (only present in development builds, not in our app code or production builds).

2. **Check Today Steps tile**
   - Open the **Today** tab.
   - Expected: You see the **Steps** tile with today's count, percentage, your engine step goal (by activity level), source label (when data exists), streak or "Last synced" time, and (for non-blocked/non-sensitive accounts) a separate `~X kcal est. (separate)` line.

3. **Check permission rationale screen before prompt**
   - Tap the **Steps** tile (or open **Progress → 5. Activity → Sync**).
   - Expected: Before Android shows the system permission prompt, Calopace shows the **"Connect Health Connect for steps"** rationale modal mentioning daily totals (no double counting) and listing Google Fit, Samsung Health, Fitbit, Garmin, and others.

4. **Handle permission denied or Health Connect unavailable**
   - Tap **Not now** or deny permission in the prompt.
   - Expected: The app does not crash or loop; you see a clear message and can still enter steps manually.

5. **Connect & sync daily steps (if Health Connect has data)**
   - Allow read access to **Steps** in Health Connect.
   - Expected: Daily totals for up to the last 30 days sync into the app (one row per local day, never double-counted). **Last synced HH:MM** updates.

6. **Check "Why is this 0?" help**
   - On **Progress → 5. Activity**, tap **"Why is this 0?"**.
   - Expected: A help modal opens explaining how to check allowed apps in Health Connect and offers an **Open Settings** button.

7. **Check 7-day / 30-day trend**
   - On **Progress → 5. Activity**, switch between **7 days** and **30 days**.
   - Expected: Chart, **Avg**, **Days at goal**, and gentle non-shaming **Streak** update immediately.

8. **Check separate calorie estimate & safety hiding**
   - Expected: Steps-based calories are labelled as a **separate estimate** and never added to workout calories or the eating budget. When sensitive/blocked mode is enabled, all calorie figures are hidden.

9. **Check manual entry and overwrite confirmation**
   - Type a number into **Daily steps input** and tap **+** (Save steps).
   - Expected: If today has NO measured Health Connect value, it saves immediately labelled **`manual`**. If today ALREADY has a Health Connect value, a confirmation dialog asks **"Replace measured steps?"** before overwriting.

10. **Check app-open refresh**
    - Send the app to the background and reopen it.
    - Expected: If Health Connect permission is already granted, steps refresh silently in the background without popping up a permission prompt.
