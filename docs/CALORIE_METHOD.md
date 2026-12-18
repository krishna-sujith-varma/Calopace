# Calopace Calorie Burn Methodology & Formula Audit

> Status: `[NEEDS DIETITIAN REVIEW]` `[NEEDS TRAINER REVIEW]`
> Scope: Active energy expenditure (calories **above resting 1.0 MET**) for cardio, sports, recreational activities, and strength working time.
> Policy: **Estimated active calories are strictly informational and are NEVER added to the user's daily eating calorie budget** (daily TDEE targets already include baseline activity). Always hidden for `blocked`, `sensitiveMode`, and `eatingDisorderHistory` users.

---

## 1. Method Hierarchy (Section 3.4)

Every activity estimate resolves through this deterministic 4-tier hierarchy inside `packages/engine`:

1. **Level 1 — Measured (`from your phone or watch`)**
   When Health Connect (Android) or Apple HealthKit (iOS) supplies active calories for the session/period (`measuredActiveCalories > 0`), Calopace uses that measured value directly and labels it `from your phone or watch` (with a tight ±10% device variance range note).
2. **Level 2 — Distance & Speed Equations (ACSM + Cycling Compendium Bands)**
   When `distanceKm > 0` and `durationMinutes > 0` are logged for:
   - **Walking / Hiking**: ACSM Walking Equation (0% grade):
     $$\text{Net VO}_2\ (\text{mL}\cdot\text{kg}^{-1}\cdot\text{min}^{-1}) = 0.1 \times v_{m/min}$$
   - **Running / Treadmill running**: ACSM Running Equation (0% grade, for speeds ≥ 6.4 km/h / 106.7 m/min; slower paces blend/step cleanly into walking/jogging):
     $$\text{Net VO}_2\ (\text{mL}\cdot\text{kg}^{-1}\cdot\text{min}^{-1}) = 0.2 \times v_{m/min}$$
   - **Conversion (ACSM)**: `Net kcal = (Net VO2 × weightKg / 1000) × 5.0 × durationMinutes` (equivalent to `1 L O2 ≈ 5.0 kcal`).
   - **Cycling by speed band** (Compendium of Physical Activities):
     - `< 16.0 km/h` (`< 10 mph`): code `01015` (**4.3 METs**)
     - `16.0 – 19.2 km/h` (`10–11.9 mph`): code `01020` (**6.8 METs**)
     - `19.3 – 22.4 km/h` (`12–13.9 mph`): code `01030` (**8.0 METs**)
     - `22.5 – 25.6 km/h` (`14–15.9 mph`): code `01040` (**10.0 METs**)
     - `≥ 25.7 km/h` (`≥ 16 mph`): code `01050` (**12.0 METs**)
3. **Level 3 — Compendium MET by Activity & Intensity (`easy | moderate | vigorous`)**
   When distance/speed or sensor data is unavailable, Calopace uses the published **Adult Compendium of Physical Activities** (`pacompendium.com`, 2011 / 2024 revisions), subtracting resting baseline (`1.0 MET`) so only **active energy above resting** is counted:
   $$\text{Net kcal} = \frac{(\text{MET} - 1.0) \times 3.5 \times \text{weightKg} \times \text{durationMinutes}}{200}$$
4. **Level 4 — Strength Training Working Time Only**
   Applies Compendium resistance-training METs (`02054`: `3.5`, `02052`: `5.0`, `02050`: `6.0`) strictly to **active working time** (working sets + short intra-set rests ≈ 2.0–2.5 min per working set, capped safely below wall-clock session length) — never multiplying a 60–90 minute gym stay (including phone breaks and socializing) by continuous aerobic METs.

Every computed estimate displays a **±15% honest range** (`about low–high kcal`), because individual efficiency, terrain, wind, and post-exercise oxygen consumption vary by 15–40%.

---

## 2. Audit of Previous (`v1`) vs Published (`v2`) Active-Calorie Math

The previous implementation (`packages/engine/src/workouts.ts`, `v1`) used `(Gross MET × 3.5 × kg × min) / 200` and `distanceKm × kg × 0.95` for running. Audit against published net equations across **50, 60, 70, and 90 kg**:

| Activity & Example                                                  | Old (`v1`) Formula                 | Old 50 / 60 / 70 / 90 kg (kcal) | New (`v2`) Active Formula (Source)                        | New Active 50 / 60 / 70 / 90 kg (kcal) | Difference & Audit Note                                                                                 |
| ------------------------------------------------------------------- | ---------------------------------- | ------------------------------- | --------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Walking** (5 km/h, 60 min, 5 km)                                  | Gross `3.8 × 3.5 × w × 60 / 200`   | 200 / 239 / **279** / 359       | ACSM Walking Net `0.1 × 83.33 × w × 5 / 1000 × 60`        | 125 / 150 / **175** / 225              | **Old was +59% too high** at 70 kg because resting 1.0 MET (+74 kcal) + higher gross MET were included. |
| **Running** (5 km in 30 min, 10 km/h)                               | `max(Gross 8.3 MET, 5 × w × 0.95)` | 238 / 285 / **333** / 428       | ACSM Running Net `0.2 × 166.67 × w × 5 / 1000 × 30`       | 250 / **300** / **350** / 450          | Old mixed gross MET with an ad-hoc `0.95` factor; **v2 gives exact 5.0 kcal/kg above resting**.         |
| **Cycling** (16–19 km/h, 30 min, 9 km)                              | Gross `6.8 × 3.5 × w × 30 / 200`   | 179 / 214 / **250** / 321       | Compendium `01020` Net `(6.8 - 1.0) × 3.5 × w × 30 / 200` | 152 / 183 / **213** / 274              | Old included 1.0 MET resting baseline (+37 kcal @ 70 kg); v2 aligns with ~200 kcal vector.              |
| **Swimming** (leisure/lap, 30 min)                                  | Gross `7.0 × 3.5 × w × 30 / 200`   | 184 / 221 / **257** / 331       | Compendium `18310` Net `(6.0 - 1.0) × 3.5 × w × 30 / 200` | 131 / 158 / **184** / 236              | Aligned to 2024 Compendium `18310` (6.0 MET) above resting.                                             |
| **Yoga** (30 min, general Hatha)                                    | Gross `2.8 × 3.5 × w × 30 / 200`   | 74 / 88 / **103** / 132         | Compendium `02022` / `02160` Net `(2.3 - 1.0)` moderate   | 34 / 41 / **48** / 61                  | Old overstated low-intensity mobility work by >2× by including resting BMR.                             |
| **Strength** (10 working sets ≈ 22 working min in 60-min gym visit) | _Not calculated_                   | —                               | Compendium `02052` Net `(5.0 - 1.0) × 3.5 × w × 22 / 200` | 77 / 92 / **108** / 139                | Applied only to active working minutes, never wall-clock gym time.                                      |

---

## 3. Published Compendium Codes & Example Active Calories (Above Resting)

Sources: **2024 / 2011 Adult Compendium of Physical Activities** (`https://pacompendium.com`, Herrmann et al., _J Sport Health Sci_ 2024; Ainsworth et al., _Med Sci Sports Exerc_ 2011) and **ACSM's Guidelines for Exercise Testing and Prescription** (Metabolic Equations).

| Activity ID     | Label             | Easy MET (Code)      | Moderate MET (Code)       | Vigorous MET (Code)    | Moderate Active kcal @ 30 min (50 / 60 / 70 / 90 kg) | Distance / Special Rule                                                      |
| --------------- | ----------------- | -------------------- | ------------------------- | ---------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------- |
| `walking`       | Walking           | 3.0 (`17170`)        | **3.8** (`17190`)         | 4.8 (`17200`)          | 74 / 88 / **103** / 132                              | ACSM Walking when `distanceKm > 0`                                           |
| `running`       | Running           | 6.0 (`12030`)        | **9.3** (`12050`)         | 11.5 (`12110`)         | 218 / 261 / **305** / 392                            | ACSM Running when `distanceKm > 0` (5 km / 30 min @ 70 kg = **350 kcal**)    |
| `treadmill`     | Treadmill         | 3.8 (`17190`)        | **6.0** (`12030`)         | 9.3 (`12050`)          | 131 / 158 / **184** / 236                            | ACSM Walking (`< 7.5 km/h`) or ACSM Running (`≥ 7.5 km/h`) if distance given |
| `cycling`       | Cycling           | 4.3 (`01015`)        | **6.8** (`01020`)         | 8.0 (`01030`)          | 152 / 183 / **213** / 274                            | Compendium speed bands `01015..01050` when `distanceKm > 0`                  |
| `swimming`      | Swimming          | 5.8 (`18240`)        | **6.0** (`18310`)         | 9.8 (`18230`)          | 131 / 158 / **184** / 236                            | Pool distance optional                                                       |
| `rowing`        | Rowing            | 5.0 (`02071`)        | **7.3** (`02070`)         | 11.0 (`02073`)         | 165 / 198 / **232** / 298                            | Ergometer / machine                                                          |
| `elliptical`    | Elliptical        | 4.2 (`02048` light)  | **5.0** (`02048`)         | 6.5 (`02048` hard)     | 105 / 126 / **147** / 189                            | Compendium `02048` moderate baseline                                         |
| `stair_climber` | Stair Climber     | 4.5 (`17133`)        | **6.8** (`17131`)         | 9.3 (`17134`)          | 152 / 183 / **213** / 274                            | —                                                                            |
| `jump_rope`     | Jump Rope         | 8.8 (`15552`)        | **10.0** (`15551`)        | 11.8 (`15550`)         | 236 / 284 / **331** / 425                            | —                                                                            |
| `hiking`        | Hiking            | 3.8 (`17081`)        | **5.3** (`17082`)         | 7.0 (`17010`)          | 113 / 135 / **158** / 203                            | Distance supported                                                           |
| `hiit`          | HIIT              | 7.0 (`02210`)        | **8.5** (`02210`/`02214`) | 11.0 (`02214`)         | 197 / 236 / **276** / 354                            | —                                                                            |
| `yoga`          | Yoga              | 2.0 (`02170`)        | **2.3** (`02022`)         | 4.0 (`02160`)          | 34 / 41 / **48** / 61                                | —                                                                            |
| `pilates`       | Pilates           | 1.8 (`02103`)        | **2.8** (`02105`)         | 3.8 (`02022`)          | 47 / 57 / **66** / 85                                | —                                                                            |
| `dance`         | Dance             | 3.0 (`03030`)        | **5.5** (`03010`)         | 7.8 (`03015`)          | 118 / 142 / **165** / 213                            | —                                                                            |
| `zumba`         | Zumba             | 5.5 (`02315`)        | **6.5** (`02310`)         | 7.8 (`03015`)          | 144 / 173 / **202** / 260                            | —                                                                            |
| `martial_arts`  | Martial Arts      | 5.5 (`15430` drills) | **10.3** (`15430`)        | 11.3 (`15433`)         | 244 / 293 / **342** / 440                            | —                                                                            |
| `football`      | Football / Soccer | 3.5 (`15615` walk)   | **7.0** (`15610`)         | 9.5 (`15605`)          | 158 / 189 / **221** / 284                            | Distance optional                                                            |
| `cricket`       | Cricket           | 3.8 (`15150` field)  | **4.8** (`15150`)         | 6.0 (`15150` bowl/run) | 100 / 120 / **140** / 180                            | Compendium `15150` (4.8 METs)                                                |
| `badminton`     | Badminton         | 5.5 (`15030`)        | **7.0** (`15020`)         | 9.0 (`15025`)          | 158 / 189 / **221** / 284                            | —                                                                            |
| `basketball`    | Basketball        | 5.0 (`15070`)        | **7.5** (`15055`)         | 8.0 (`15040`)          | 171 / 205 / **239** / 307                            | —                                                                            |
| `tennis`        | Tennis            | 4.5 (`15685`)        | **5.0** (`15675`)         | 8.0 (`15690`)          | 105 / 126 / **147** / 189                            | —                                                                            |
| `sports`        | General Sports    | 5.0 (`15675`)        | **7.0** (`15610`)         | 9.0 (`15025`)          | 158 / 189 / **221** / 284                            | Backwards-compatible category                                                |
| `strength`      | Strength Training | 3.5 (`02054`)        | **5.0** (`02052`)         | 6.0 (`02050`)          | 105 / 126 / **147** / 189                            | Applied to working time only                                                 |
| `other`         | Other Activity    | 3.0 (`02022`)        | **4.5** (`02030` mod)     | 6.5 (`02057`)          | 92 / 110 / **129** / 165                             | Fallback Compendium MET                                                      |

---

## 4. Sanity Vector Verification

1. **Running 5 km in 30 min (`10.0 km/h` = `166.67 m/min`):**
   ACSM Net `VO2 = 0.2 × 166.667 = 33.333 mL/kg/min` -> `33.333 × 5 / 1000 × 30 = 5.00 kcal/kg` -> **300 kcal @ 60 kg**, **350 kcal @ 70 kg** (range `298–403 kcal`). **Matches target vector exactly.**
2. **Walking 5 km/h for 60 min at 70 kg (`83.33 m/min`):**
   ACSM Net `VO2 = 0.1 × 83.333 = 8.333 mL/kg/min` -> `8.333 × 70 / 1000 × 5 × 60 = 175 kcal` (range `149–201 kcal`). **Matches target vector (`175 kcal`) exactly.**
3. **Cycling 16–19 km/h for 30 min at 70 kg:**
   Compendium speed band `01020` (`6.8 METs`) -> `(6.8 − 1.0) × 3.5 × 70 × 30 / 200 = 213 kcal` (range `181–245 kcal`, vs ~200 kcal rule-of-thumb; Compendium `01020` net value is kept per primary source).
4. **Strength session with 15 working sets over a 60-min gym visit at 70 kg (moderate `5.0 METs`):**
   Working time capped to ~2.2 min per set (e.g., `33` active minutes vs 60 min wall-clock) -> `(5.0 − 1.0) × 3.5 × 70 × 33 / 200 = 162 kcal` (instead of an inflated ~368 kcal gross wall-clock figure).
