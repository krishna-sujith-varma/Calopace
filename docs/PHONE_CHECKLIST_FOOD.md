# Phone Test Checklist — Food Screen (Phase B)

No native rebuild or APK install is required (JavaScript-only Metro reload).

## 0. Connect & Reload on Phone

1. Make sure your phone and PC are on the same Wi-Fi network.
2. Open the installed **Calopace** dev-client APK on your phone.
3. Connect to the LAN Metro server running on port **`8082`** (or shake device → **Reload** if already connected).
4. Open the **Food** tab.

---

## 1. How to Read the Timing Pill (`SearchDebugTimingOverlay`)

In development mode (`__DEV__`), a subtle translucent pill renders below the search bar showing live on-device search telemetry:

```text
Idx:fts5 (4.9ms load)          Last:3.2ms • P50:2.2ms • P95:3.7ms (n=6)
8291 items (1182 common) • Zero INDB/CoFID/NCCDB
```

- **`Idx:<engine> (<X>ms load)`**:
  - `fts5` = native `expo-sqlite` FTS5 full-text index; `prebuilt_prefix` = in-memory prebuilt prefix/synonym fallback if FTS5 is unavailable.
  - `(<X>ms load)` = one-time search index startup latency (target `< 100 ms`).
- **`Last:<Y>ms • P50:<Z>ms • P95:<W>ms (n=<count>)`**:
  - `Last` = execution time of your latest keystroke query.
  - `P50` / `P95` = median and 95th-percentile query latency across the last `n` searches (target `P95 < 100 ms`).
- **`<total> items (<common> common) • Zero INDB/CoFID/NCCDB`**:
  - Confirms only quality-gated USDA SR Legacy + Foundation + Calopace standard recipes + your private foods are searchable.

---

## 2. Single-Screen Layout & Pre-Search Checks

- [ ] **One search bar only**: Verify there is only one search input (`Search foods, dishes, or describe meal`), with no visible camera or barcode icons.
- [ ] **Auto meal slot**: Confirm `Breakfast` / `Lunch` / `Dinner` / `Snack` auto-selects by time of day and can be switched with one tap.
- [ ] **Pre-search shelves**: Verify `Copy Yesterday`, `Favorites` (once favorited), `Recent & Frequent`, `My Meals`, and `Popular for you` appear before typing.
- [ ] **Skippable preferences card**: If diet/cuisines are unset, confirm the `Tailor your Popular foods` card appears cleanly and can either be saved or dismissed with **Skip**.

---

## 3. Breakfast Flow: `"2-egg omelette + 50 g oats"`

### Path A — Quick Text Log (3 taps)

1. Tap the search bar (`Tap 1`) and type `2-egg omelette + 50 g oats` (`26 chars`).
2. Tap the **Quick text log** chip (`Tap 2`).
   - [ ] Confirm the Tray opens for review **without auto-logging**.
   - [ ] Confirm `2-Egg Omelette (Home-Style)` and `Rolled Oats (Old-Fashioned, Dry)` appear with exact `@calopace/engine` kcal/macros.
3. Tap **Log Breakfast** (`Tap 3`).
   - [ ] Verify the combined meal is saved under today's logged foods and day summary totals update immediately.

### Path B — Manual Search, Direct Number Pad & Portion Memory

1. Tap search bar (`Tap 1`) → type `2-egg omelette` → tap **`+`** (`Tap 2`).
   - [ ] Search input clears, keyboard stays open, Undo banner says `Added 2-Egg Omelette (Home-Style)`.
   - [ ] Tray shows default unit **`g`** (grams).
2. Type `rolled oats` (keyboard is already open) → tap **`+`** (`Tap 3`).
3. Tap `Rolled Oats` in the Tray (`Tap 4`).
   - [ ] Confirm the numeric keypad opens **directly** with the number highlighted — **no unit-chip tap needed** because unit defaults to `g`.
   - [ ] Type `50` and observe totals update live.
4. Tap **Log Breakfast** (`Tap 5`).
5. **Portion memory check (4-tap repeat):** Add `2-Egg Omelette` and `Rolled Oats` again → confirm `Rolled Oats` now opens in the Tray at its remembered **`50 g`** automatically, so you only tap Focus (`1`) → `+` Omelette (`2`) → `+` Oats (`3`) → **Log Breakfast** (`4`).

---

## 4. Lunch Flow: `"chicken curry 120g + 250g cooked rice + 1 cup curd"`

1. Tap search bar (`Tap 1`) → type `chicken curry` → tap **`+`** (`Tap 2`).
2. Type `steamed white rice` (or `white rice`) → tap **`+`** (`Tap 3`).
3. Type `dahi` (or `curd`) → tap **`+`** (`Tap 4`).
   - [ ] Confirm `Plain Home Curd / Dahi (Perugu)` uses whole-milk yogurt (`78 kcal/100g`) and adds at `200 g`.
4. Tap `Chicken Curry` in the Tray (`Tap 5`) → numeric keypad opens directly → type `120`.
   - [ ] Expand/scroll in Tray to test the cooking oil `-2g` / `+2g` adjuster on Chicken Curry.
5. Tap `Steamed White Rice` in the Tray (`Tap 6`) → numeric keypad opens directly → type `250` → verify rice kcal is `325 kcal` (`130 kcal/100g`).
6. _(Optional unit change on first log)_ Tap `Plain Home Curd` in the Tray (`Tap 7`) → tap the **`cup`** chip (`Tap 8`) so it reads `1 cup (200g)` (on future logs, Curd remembers `1 cup` automatically).
7. Tap **Log Lunch**.

---

## 5. Trust Labels, Variant Switch, Allergens, Create & Undo Checks

- [ ] **Restaurant/brand ranking & label**: Search `cheeseburger` or `big mac` → confirm generic recipes/foods outrank USDA branded items, and restaurant/brand items show `"Restaurant/brand (USDA, older data)"`.
- [ ] **Variant / cooked-raw Switch**: Add a food with variants (e.g., `Almond Butter` or `Chicken Breast`) → tap **Switch** in the Tray to cycle cooked/raw/preparation variants cleanly.
- [ ] **Diet & Allergen filtering**: Set Vegetarian + Peanut allergy → verify chicken curry is filtered out until **Include all foods** is tapped, and peanut dishes show a `Contains: Peanuts` warning badge.
- [ ] **Zero dead end & Create menu**: Search a nonsense term (`zqwxyztest`) → verify `Create Custom Food` (prefilled name) and `Quick Add` appear; test **+ Create** → **Save Custom Food** (`Personal (only you)`).
- [ ] **Swipe-to-delete + Undo**: Swipe a logged row left (or tap its Delete icon) → tap **Undo** in the bottom banner → verify row and daily totals restore.
- [ ] **Light / Dark theme & Blocked/Sensitive mode**: Confirm readable Sapphire surfaces in both themes, and when Sensitive/Blocked mode is enabled, confirm **zero `kcal` or macro numbers** appear anywhere on the Food screen while logging still works.
