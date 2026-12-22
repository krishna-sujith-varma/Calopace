# Owner Tasks

## Health Connect (Google Play Declaration & Privacy Policy)

Before releasing the Android app to production on Google Play with Health Connect steps enabled, you must complete these steps in **Google Play Console** and your **Privacy Policy**.

### 1. Google Play Console Health Connect Declaration

1. Open **Google Play Console** → select **Calopace**.
2. Go to **Policy and programs** → **App content**.
3. Find **Health apps** and click **Start** (or **Manage**).
4. Select the category that matches Calopace (e.g., **Activity and fitness**).
5. Find the **Health Connect** permissions section.
6. Confirm you only request **read** access to **Steps** (`android.permission.health.READ_STEPS`).
   - Do **not** declare write access unless you later add a feature that writes steps.
   - If `ActiveCaloriesBurned` is requested in a future release, declare it only then.
7. Paste a short, plain explanation for why Calopace needs `READ_STEPS`:
   > Calopace reads daily step totals using Health Connect's aggregate API solely to show the user's daily step count, 7-day and 30-day trends, step goal progress, and gentle streak inside the app. Using daily aggregates prevents double counting across phones and watches. Data is never used for advertising or sold to third parties.
8. Make sure your **Privacy Policy URL** is filled in under **App content → Privacy policy**.
9. In **Data safety**, declare that **Fitness info** (step counts) is collected for **App functionality**, stored securely per user account, and **not** shared for advertising. Note that users can delete their account and data.
10. Submit the declaration for Google review (approval can take several days).

### 2. Required Privacy Policy Wording (copy and paste into your Privacy Policy)

> **Health Connect (Android) Data**
>
> If you choose to connect Health Connect, Calopace requests read-only access to your daily step totals (`Steps`). We use Health Connect's daily aggregate API so that steps recorded by both your phone and a connected watch or fitness app (such as Google Fit, Samsung Health, Fitbit, or Garmin) are not double-counted.
>
> How we use this data:
>
> - To display your daily step total, progress toward your step goal, 7-day and 30-day step trends, and a non-shaming goal streak.
> - To sync one daily total per calendar day to your private Calopace account so your history is available across reloads.
>
> What we do **not** do:
>
> - We do **not** sell your Health Connect data.
> - We do **not** use your Health Connect data for advertising, marketing, or credit/insurance decisions.
> - We do **not** share your Health Connect data with other users or third-party data brokers.
>
> The use of information received from Health Connect will adhere to the Health Connect Permissions policy, including the Limited Use requirements.
>
> You can revoke Calopace's access to Health Connect at any time in your phone's **Health Connect → App permissions → Calopace**. You can also delete your Calopace account and all associated data from the **Me** tab inside the app.

### 3. Developer Notes

- The app shows a clear rationale screen **before** requesting Health Connect permission.
- On **Android 14 and later**, Health Connect is built into the OS.
- On **Android 13 and older**, users must install the Health Connect app from the Google Play Store (the app handles this state and offers a link to the Play Store plus manual step entry).

## Password Reset & Auth Deep Links (Supabase Dashboard)

Before testing **Forgot password?** on a real phone:

1. Open your **Supabase Dashboard** → select the **DEV** project (and repeat later for **Production**).
2. Go to **Authentication** → **URL Configuration**.
3. Under **Redirect URLs**, click **Add URL** and add:
   - `calopace://reset-password`
4. Confirm **Site URL** is set (for development, `calopace://` or your web landing URL).
5. Go to **Authentication** → **Providers** → **Email**:
   - **Minimum password length**: set to **`10`** (matches the app rule).
   - **Confirm email**: currently **OFF** on DEV; must be **ON** before production launch.
6. Go to **Authentication** → **Email Templates** → **Reset Password**:
   - Confirm the email body links to `{{ .ConfirmationURL }}` (Supabase automatically redirects to `calopace://reset-password`).

