# Deploying the Calopace API Worker (DEV) — Windows PowerShell Guide

This guide walks you step-by-step through deploying `calopace-api-dev` to Cloudflare Workers using **Windows PowerShell**.

> **Safety reminder:** Never paste any secret key (`AI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, tokens, or `.env` contents) into chat, email, or git. Enter them directly when `wrangler secret put` prompts you.

---

## 1. Create a free Cloudflare account

1. Go to [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up).
2. Sign up with your email and verify it.
3. Choose the **Free** plan. No credit card is required for Workers Free tier.

---

## 2. Log in from Windows PowerShell

Open **PowerShell** and run:

```powershell
cd C:\Users\sujit\Dev\Calopace\workers\api
npx wrangler login
```

A browser window will open. Click **Allow** to connect Wrangler to your Cloudflare account.

---

## 3. Set the 4 secrets (DEV environment)

Run each command one at a time in PowerShell. When prompted, paste the value and press **Enter** (it will not show on screen — that is normal).

```powershell
npx wrangler secret put AI_API_KEY --env dev
npx wrangler secret put SUPABASE_URL --env dev
npx wrangler secret put SUPABASE_ANON_KEY --env dev
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY --env dev
```

Where to find each value:

1. **`AI_API_KEY`**
   - Go to [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey) → **Create API key** (free tier is for **development only**).
2. **`SUPABASE_URL`**
   - Go to your **DEV Supabase project** → **Project Settings** → **API** → **Project URL** (`https://xxxx.supabase.co`).
3. **`SUPABASE_ANON_KEY`**
   - Same Supabase **API** page → **anon / public** key.
4. **`SUPABASE_SERVICE_ROLE_KEY`**
   - Same Supabase **API** page → **service_role** key (click **Reveal**, copy, and paste ONLY into `wrangler secret put` — never into the mobile app or git).

---

## 4. Deploy to DEV

```powershell
cd C:\Users\sujit\Dev\Calopace\workers\api
npx wrangler deploy --env dev
```

At the end, Wrangler prints your Worker URL, for example:
`https://calopace-api-dev.<your-subdomain>.workers.dev`

Test the health endpoint in PowerShell:

```powershell
Invoke-RestMethod "https://calopace-api-dev.<your-subdomain>.workers.dev/health"
```

---

## 5. Put the Worker URL into the app (NOT a secret)

`EXPO_PUBLIC_WORKER_URL` is a public URL (no secret keys inside).

- **Local dev (`apps/mobile/.env`):**
  Add this line (replace with your actual URL):

  ```
  EXPO_PUBLIC_WORKER_URL=https://calopace-api-dev.<your-subdomain>.workers.dev
  ```

  Then restart Metro so Expo picks up the new variable.

- **Expo Dashboard (for EAS builds):**
  1. Go to [expo.dev](https://expo.dev) → your project (`calopace-fitness`).
  2. Go to **Project settings** → **Environment variables**.
  3. Add `EXPO_PUBLIC_WORKER_URL` with your Worker URL.
  4. Select the **development** environment (and later **production** for your production Worker URL).

---

## 6. View live logs (verify no request bodies or health data appear)

```powershell
cd C:\Users\sujit\Dev\Calopace\workers\api
npx wrangler tail --env dev
```

Press `Ctrl+C` to stop tailing logs. Logs should only show method, path, status code, duration, and timestamp — never request bodies, food names, or user health data.

---

## 7. Run the smoke test

Set environment variables in PowerShell (do NOT commit them):

```powershell
$env:WORKER_URL = "https://calopace-api-dev.<your-subdomain>.workers.dev"
$env:TEST_USER_JWT = "<short-lived access token for a test user>"
$env:SUPABASE_ANON_KEY = "<your public anon key>"
pnpm tsx scripts/worker-smoke.ts
```

Optional flags:

- `$env:SMOKE_CHECK_CONSENT_WITHDRAWN = "1"` (when the test user has `ai_processing` consent OFF)
- `$env:SMOKE_CHECK_QUOTA = "1"` (sends requests until 429 is returned)

---

## 8. Roll back a bad deployment

```powershell
cd C:\Users\sujit\Dev\Calopace\workers\api
npx wrangler deployments list --env dev
npx wrangler rollback --env dev
```

---

## 9. How to rotate each key

1. Generate the new key in the provider dashboard:
   - Gemini: **Google AI Studio → API keys → Create new key** (delete the old key after step 2).
   - Supabase `anon` / `service_role`: **Supabase Dashboard → Project Settings → API → Rotate** (only if compromised; rotating breaks existing clients until updated).
2. Run the matching `npx wrangler secret put <KEY_NAME> --env dev` command in PowerShell with the new value.
3. Cloudflare applies the new secret immediately to new requests. Confirm with `Invoke-RestMethod "<WORKER_URL>/health"` and `scripts/worker-smoke.ts`.
4. Delete or revoke the old key in the provider dashboard.
