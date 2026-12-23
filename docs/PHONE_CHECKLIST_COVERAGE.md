# Phone Test Checklist — G1 Data Coverage (`data-coverage`)

No native rebuild or APK install is required (JavaScript-only Metro reload on port `8082`).

## 1. Everyday Indian & Global Foods (0 Dead Ends)

1. Open **Food** tab and search `puri bhaji`, `vada pav`, `pav bhaji`, `bhel puri`, `chai`, `filter coffee`, `gulab jamun`, `rasgulla`, `jalebi`, `ragi roti`, `maggi noodles`, `fish fry`, `kadhi`, `roasted chana`, `makhana`, `black coffee`, `sushi roll`, `bagel with cream cheese`, and `jam on toast` → **Expected:** Every query returns a verified USDA food or `Standard recipe (estimate)` dish in the top 3 results (zero dead ends and zero fabricated numbers).

## 2. Romanized Indian-Language Aliases & Misspellings

1. Search `omlette`, `panner`, `chiken`, `biriyani` → **Expected:** Returns `2-Egg Omelette`, `Paneer`, `Chicken`, and `Biryani` cleanly despite spelling variants.
2. Search regional Romanized names: `perugu` (Telugu), `thayir` (Tamil), `mosaru` (Kannada), `bhaat` (Bengali), `choru` (Malayalam), `rotli` (Gujarati), `kande pohe` (Marathi), `dahi` (Hindi) → **Expected:** Resolves to plain whole-milk curd / steamed rice / roti / pohe in the top results.

## 3. Dish Ingredient Breakdown, Yield & Live Editing

1. Add any standard recipe (e.g. `Dal Tadka` or `2-Egg Omelette`) to the **Tray** → **Expected:** Badge reads **`Standard recipe (estimate)`**.
2. Tap the item in the **Tray** to expand it → **Expected:** Shows **Cooking oil/ghee** (`-2g` / `+2g`) AND **`View & edit ingredients (N)`**.
3. Tap **`View & edit ingredients`** and press `-5g` or `+5g` on any ingredient → **Expected:** Ingredient weight updates and Tray calories/macros recompute immediately via the engine.

## 4. Regional Portion Units & Ranking Rules

1. With an Indian profile (`countryCode = IN` or Indian cuisines selected), expand a dish in the **Tray** → **Expected:** Portion unit chips include **`katori`**, **`roti`**, **`plate`**, **`glass`**, **`cup`**, **`tbsp`**, **`tsp`**, **`piece`**, **`slice`**, and **`g`**.
2. Search `egg curry` → **Expected:** **`Egg Curry`** dish ranks #1 (outranks raw egg).
3. Search `rice` → **Expected:** Plain **`Rice (white, cooked)`** ranks #1 (outranks `Chicken Fried Rice`).
