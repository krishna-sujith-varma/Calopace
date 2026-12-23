# Phone Checklist — Account, Privacy, Legal & Worker Prep

Run these checks on your Android phone while Metro is running.

1. **Grey gear button check**
   - Look at the top right of Today, Food, Train, Progress, and Me.
   - Expected: The grey floating gear/tools button is the **Expo dev-client tools button** (not in our app code or production builds).

2. **Steps vs workout calories are separate**
   - Open **Today** and **Progress → 5. Activity**.
   - Expected: Steps calorie estimate and workout burn estimate are shown separately, each labelled, with a note that a logged walk or run is already counted in your steps.

3. **Export Personal Data (JSON)**
   - Go to **Me → Data & Privacy → Export Personal Data (JSON)**.
   - Expected: The system Share sheet opens with a JSON archive of your account data across all user tables.

4. **Delete Account safety guard (Worker not deployed yet)**
   - Go to **Me → Data & Privacy → Delete Account**.
   - Expected: The **Delete** button stays disabled until you type `DELETE` in capital letters. Tapping **Delete** while `EXPO_PUBLIC_WORKER_URL` is missing/unreachable shows a clear error (**"Your account was NOT deleted"**) and keeps your data intact.

5. **Forgot Password & Change Password**
   - On onboarding Sign In step, tap **Forgot password?** → opens Reset password screen.
   - Go to **Me → Data & Privacy → Change Password** → rejects passwords shorter than 10 characters and mismatched confirmation.

6. **Consent Center**
   - Go to **Me → Privacy Consents**.
   - Expected: Each consent shows its **Version** (`1.0.0-draft`) and **Granted / Withdrawn** state. Turning off **Health Data Storage** asks for confirmation, explains that logging will pause, and offers **Delete Account & Data** or **Pause Logging**.

7. **Legal & Attributions screens**
   - Go to **Me → Legal & Attributions** (and also check the links on onboarding).
   - Expected: All 4 screens open cleanly (**Privacy Policy**, **Terms of Service**, **Health Disclaimer**, **Data Sources & Attributions**) with version string and **DRAFT — NEEDS LEGAL REVIEW** banner.

8. **Food preferences & Notifications**
   - Go to **Me → Food Preferences & Notifications**.
   - Expected: Toggle Notifications, edit diet / allergens / cuisines, and tap **Save Preferences**.
