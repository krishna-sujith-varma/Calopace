# Phone Test Checklist — G0 Hotfix (`hotfix-logging`)

No native rebuild or APK install is required (JavaScript-only Metro reload on port `8082`).

## 1. Coach & No Fabricated Numbers (S1, S9)

1. Open **Coach** (`Ask AI Coach`).
2. Verify your own sent message bubbles show **`YOU`** with **NO sparkle icon**, and no floating gear overlaps the chat.
3. Type **`Hello`** and tap Send → **Expected:** A friendly conversational greeting reply appears with **NO log card** and **NO 150 kcal** placeholder.
4. Type **`what should I eat`** and tap Send → **Expected:** A helpful meal-balance suggestion appears with **NO log card**.
5. Type **`Bread Omlette`** (or **`asdf`**) and tap Send → **Expected:** Shows **`I couldn't find "Bread Omlette"`** with **zero calorie/macro numbers** and 3 buttons: **Search**, **Create food**, **Build from ingredients**.
6. Tap **Create food** → **Expected:** Opens **Food** with `Bread Omlette` prefilled in the Create Private Food modal.
7. Enable **Sensitive Mode** (or Blocked state) and repeat `"2 rotis"` → **Expected:** **Zero** calorie or `kcal` mentions appear anywhere in Coach.

## 2. Workout Lifecycle & Clean Train Header (S2, S3)

1. Open **Train** tab at `360 dp` / Large font (`1.3x`) → **Expected:** Top header shows **Train**, sync status dot, and a single **Settings gear** icon (`KG / LB` pills do NOT clutter or overlap the header).
2. Tap the **Settings gear** icon → **Expected:** Opens Workout Settings sheet with **KG / LB** toggle (`Discard workout` appears here when a session is active).
3. Tap **Start Empty** → immediately tap **Finish** (with 0 completed sets) → **Expected:** Blocked cleanly with **"Nothing logged yet"** and two buttons: **Discard** and **Keep going** (never celebrates `"Great session"` or logs `0 working sets`).
4. Tap **Keep going** → add 1 exercise, complete 1 set, then force-close the app and reopen **Train** → **Expected:** Session and checked set are still present (write-ahead SQLite).
5. _(Stale > 6h test)_ When reopening a session left idle `> 6 hours`, **Expected:** Stale prompt asks **Resume** / **Finish at last completed set** / **Discard**, and finishing records duration up to the **last completed set** (not wall-clock `now`).

## 3. Food Search Bar, Filters, Empty Tray Guard & Indian Cuisines (S5, S6, S7, S8)

1. Open **Food** tab and type `oats` → **Expected:** Search field stays a crisp horizontal pill (`48 dp` height) with the **Clear (`X`)** button **beside** the text (never stacked underneath in a tall oval).
2. Check filter controls → **Expected:** No filter chip looks pre-selected by default; tap the single **Filter** icon to inspect **Diet**, **Allergens**, **Cooked / Raw**, and **Source**.
3. Expand **"More from the full database"** when 1 match exists → **Expected:** Reads **`(1 match)`** cleanly (never `(1 matches)`).
4. Tap **Create** → **Create Recipe / Saved Meal** while Tray is empty → **Expected:** Shows `"Add items to your Tray first..."` with a **Back to Search** button (never asks for a meal name or shows a disabled Save button).
5. On **Tailor your Popular foods** card (new profile), verify **9 Eating Styles** (`Vegetarian`, `Eggetarian`, `Non-vegetarian`, `Vegan`, `Jain`, `Pescatarian`, `Halal`, `Kosher`, `No preference`), **13 Indian regional cuisines** (`North Indian`, `South Indian`, `Andhra and Telangana`, `Tamil`, `Kerala`, `Karnataka`, `Gujarati`, `Maharashtrian`, `Bengali`, `Punjabi`, `Rajasthani`, `Hyderabadi`, `Indian street food`), global cuisines, and **Skip** / **Save Preferences**.
