# Data & Asset Licenses Register

This document tracks all third-party datasets, fonts, icon packs, and media assets utilized in Calopace. Every asset must have a verified open license (OFL, MIT, Apache 2.0, CC0, Public Domain) compatible with commercial mobile distribution.

---

## 1. Typography & Icons

### Inter Font Family

- **Source:** Rasmus Andersson / Google Fonts
- **License:** SIL Open Font License (OFL) v1.1
- **Usage:** Primary app font across iOS and Android. Tabular numbers enabled for statistics, calorie values, and timers (`fontVariant: ['tabular-nums']`).
- **Attribution:** "Inter font family by Rasmus Andersson, licensed under the SIL Open Font License 1.1."

### Lucide / Phosphor Icons

- **Source:** Lucide Project (lucide.dev)
- **License:** ISC License / MIT License
- **Usage:** App navigation, action sheets, status icons, and metric chips.
- **Attribution:** Permitted for free commercial and private distribution.

---

## 2. Fitness & Exercise Database

### free-exercise-db

- **Source:** github.com/yuhonas/free-exercise-db
- **License:** The Unlicense / Public Domain Dedication (CC0 equivalent)
- **Usage:** Full imported catalog of **876** exercises (`data/exercises.json`), muscle group mapping, mechanics, force, level, equipment, instructions, and image URLs.
- **Notes:** Exercise images are referenced by URL (`https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/...`) without bundling local image blobs into the APK.

---

## 3. Nutrition & Food Databases

### USDA FoodData Central (SR Legacy + Foundation)

- **Source:** U.S. Department of Agriculture, Agricultural Research Service
- **Dataset:** Full Standard Reference Legacy (SR Legacy 2018-04) + Foundation Foods (2025-04-24), deduplicated to **8,038** foods (`data/foods.usda.json`) with cooked/raw classification.
- **License:** Public Domain (U.S. Government Work, CC0 1.0 Universal)
- **Usage:** Verified baseline nutritional reference for raw ingredients, cooked/raw meats, grains, dairy, vegetables, and homemade dish templates (`data/dishes.templates.json`).

### Calopace Home-Style Dish Templates (`data/dishes.templates.json`)

- **Source:** Authored in-house from public-domain USDA SR Legacy + Foundation ingredient records (**150** dishes with editable assumed oil/ghee and portions).
- **License:** Calopace original structured definitions over public-domain USDA data (`[NEEDS DIETITIAN REVIEW]`).

### Open Food Facts

- **Source:** openfoodfacts.org
- **License:** Open Database License (ODbL) v1.0 / Database Contents License (DbCL) v1.0
- **Usage:** On-demand barcode lookup only.
- **Compliance Rules:**
  - Never mirror or bulk dump the full database without separate review.
  - Only cache scanned barcodes locally on device or in user log cache.
  - Send appropriate custom User-Agent identifying the app (`Calopace-App/1.0 (contact@calopace.com)`).
  - Prominently display Open Food Facts attribution on barcode results and in Settings -> Legal & Attributions.

### Indian Nutrient Databank (INDB / ICMR-NIN IFCT 2017)

- **Source:** Indian Food Composition Tables (IFCT 2017) by National Institute of Nutrition (ICMR-NIN), Hyderabad, India.
- **License Status:** FROZEN / NOT IMPORTED pending explicit license confirmation from owner.
- **Usage Rules:**
  - **Do NOT import or seed INDB into Supabase or the mobile app catalog** until license terms are explicitly confirmed. All Indian home-style dishes currently use Calopace-authored dish templates derived from public-domain USDA data.

---

## 4. Policy on AGPL & Proprietary Assets

- **Strict Prohibition:** No AGPLv3-licensed packages, fonts, or datasets may be imported into any workspace package, edge worker, or mobile client.
- **No Trademark Infringement:** UI layouts, color palettes, animations, and icons must be original and distinct; no direct copies of competitor trademarks or proprietary graphics (e.g. MyFitnessPal, Fitbod, Cal AI, Whoop, Apple Fitness).
- **Open Item — Google Stitch Terms Review:** Screen blueprints in `docs/stitch/` were exported from Google Stitch (`projects/6579326575588049384`). Verify Google Stitch commercial export/distribution terms before public store submission (`[NEEDS LEGAL REVIEW]`). All Stitch-generated raster images (`workout_hero.png`, `meal_dal.png`, `meal_bowl.png`, `avatar_default.png`, `onboarding_hero.png`) were **removed** from `apps/mobile/assets/stitch/` on branch `fix/blur-cap-and-asset-cleanup` until commercial-use terms are confirmed; the app now uses plain surfaces, icons, and the local SVG `ProfileAvatar` silhouettes.
