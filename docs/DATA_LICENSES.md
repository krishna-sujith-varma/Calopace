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
- **Usage:** Base catalog of exercises (~800 exercises), muscle group mapping, mechanics, equipment requirements, and instructions.
- **Notes:** Images referenced via CDN; cached locally; target bucket migration scheduled before v1.0 store submission.

---

## 3. Nutrition & Food Databases

### USDA FoodData Central (SR Legacy + Foundation)

- **Source:** U.S. Department of Agriculture, Agricultural Research Service
- **Dataset:** Standard Reference Legacy (SR Legacy) & Foundation Foods only (Excluding branded commercial datasets)
- **License:** Public Domain (U.S. Government Work, CC0 1.0 Universal)
- **Usage:** Baseline nutritional reference for raw ingredients, whole foods, meats, vegetables, and standard metric servings.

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
- **License Status:** Government research publication.
- **Usage Rules:**
  - Primary source of regional Indian home-cooked foods and raw Indian ingredients.
  - Used for non-commercial nutritional factual values.
  - Prior to production monetization, verify exact terms with ICMR-NIN guidelines or utilize derived non-proprietary chemical macro equivalency tables.
  - Recorded as: "Nutritional reference data derived from Indian Food Composition Tables (IFCT 2017), ICMR - National Institute of Nutrition."

---

## 4. Policy on AGPL & Proprietary Assets

- **Strict Prohibition:** No AGPLv3-licensed packages, fonts, or datasets may be imported into any workspace package, edge worker, or mobile client.
- **No Trademark Infringement:** UI layouts, color palettes, animations, and icons must be original and distinct; no direct copies of competitor trademarks or proprietary graphics (e.g. MyFitnessPal, Fitbod, Cal AI, Whoop, Apple Fitness).
- **Open Item — Google Stitch Terms Review:** Screen blueprints in `docs/stitch/` were exported from Google Stitch (`projects/6579326575588049384`). Verify Google Stitch commercial export/distribution terms before public store submission (`[NEEDS LEGAL REVIEW]`).
