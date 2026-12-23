# Trainer & Strength Coaching Review Checklist

> **TRAINING GOVERNANCE NOTICE:**  
> All workout split recommendations, volume landmarks, progressive overload caps, deload triggers, recovery windows, and exercise substitution rules implemented in `packages/engine` are based on established strength & hypertrophy coaching literature (NSCA, ACSM, Schoenfeld et al., Israetel volume landmarks).  
> Prior to public launch, every rule marked **`NEEDS TRAINER REVIEW`** below must be reviewed and signed off by a certified strength & conditioning specialist (CSCS) or qualified trainer.

---

## 1. Split Recommendation Engine (`recommendSplit` & `splitFor`)

| Rule / Parameter                                         | Implemented Value                                                                                                                                                                                                  | Rationale & Trade-Off                                                                                   | Review Status          |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | ---------------------- |
| **Experience Tiers**                                     | `beginner` ("New to structured lifting or < 6 months consistent"), `intermediate` ("6+ months consistent training & confident on main lifts"), `advanced` ("2+ years structured programming & steady progression") | Determines split complexity, weekly volume targets, and whether specialization splits are offered       | `NEEDS TRAINER REVIEW` |
| **Days-First Routing & Short Session Rule (`< 40 min`)** | `<= 2 days`: `full_body`; `< 40 min` at any frequency: recommends `full_body` (or `upper_lower` if `>= 4` days) instead of higher-volume splits                                                                    | Short sessions cannot safely complete 5–6+ exercises/body-part without rushing warm-ups or rest         | `NEEDS TRAINER REVIEW` |
| **Beginner Guardrails**                                  | `2–3 days` → `full_body`; `>= 4 days` → `upper_lower`; `bro` split is **never** recommended for beginners (though still user-selectable with explicit trade-off warning)                                           | Maximizes weekly movement skill frequency (`2–3x/muscle`) while keeping per-session soreness manageable | `NEEDS TRAINER REVIEW` |
| **Intermediate+ Split Routing**                          | `2 days`: `full_body`; `3 days`: `ppl` (alt: `full_body`); `4 days`: `upper_lower`; `5 days`: `ppl_ul` (alt: `bro`, `upper_lower`); `6 days`: `ppl` (`PPL ×2`)                                                     | Matches weekly schedule density without crowding per-session volume                                     | `NEEDS TRAINER REVIEW` |
| **Bro Split (`chest, back, shoulders, arms, legs`)**     | User-selectable `5`-day specialization split; always surfaces trade-offs: _"bro split trains each muscle once a week"_ and _"bro split works best with 60+ minutes"_                                               | Transparency on lower frequency (`1x/wk`) vs higher per-session recovery and time cost                  | `NEEDS TRAINER REVIEW` |

---

## 2. Weekly Volume Landmarks (`WEEKLY_SET_TARGETS`)

| Experience Level | Target Weekly Hard Sets per Muscle | Display & Tracking Rule                                                                 | Review Status          |
| ---------------- | ---------------------------------- | --------------------------------------------------------------------------------------- | ---------------------- |
| **Beginner**     | `6–10` sets/muscle/week            | Volume progress bar per muscle highlights under `< 6`, target `6–10`, and over `> 10`   | `NEEDS TRAINER REVIEW` |
| **Intermediate** | `10–16` sets/muscle/week           | Volume progress bar per muscle highlights under `< 10`, target `10–16`, and over `> 16` | `NEEDS TRAINER REVIEW` |
| **Advanced**     | `12–20` sets/muscle/week           | Volume progress bar per muscle highlights under `< 12`, target `12–20`, and over `> 20` | `NEEDS TRAINER REVIEW` |

---

## 3. Double Progression & RPE Cap (`nextTarget`)

| Rule / Metric                | Implemented Value                                                                                                                                           | Rationale                                                                | Review Status          |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------- |
| **RPE Friendly Explanation** | _"RPE 1–10 measures how hard a set felt: RPE 8 means you could do 2 more reps."_                                                                            | Accessible self-regulation cue without technical jargon                  | `NEEDS TRAINER REVIEW` |
| **RPE Cap on Progression**   | Default cap `RPE <= 9.0` (configurable): if sets exceed the RPE cap (`maxRpe > cap`), block weight/rep increases and hold load with recovery guidance       | Prevents grinding near failure with deteriorating form on compound lifts | `NEEDS TRAINER REVIEW` |
| **Double Progression Step**  | When all sets hit `repHi` AND average/peak RPE `<= rpeCap`, suggest `+2.5 kg` and reset target reps to `repMin`; otherwise suggest `+1` rep at current load | Conservative progression balancing mechanical tension and joint recovery | `NEEDS TRAINER REVIEW` |

---

## 4. Warm-Up, Rest Times & 48-Hour Muscle Recovery

| Rule / Metric                         | Implemented Value                                                                                                                                                            | Rationale                                                                         | Review Status          |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------- |
| **First Compound Warm-Up Suggestion** | Generates progressive ramp sets for the session's first compound movement (`~50% × 8`, `~70% × 5`, `~85% × 2` rounded to `2.5 kg`, or bodyweight prep if load is `<= 20 kg`) | Prepares joints, CNS, and motor pattern without inducing fatigue                  | `NEEDS TRAINER REVIEW` |
| **Rest Times by Exercise Type**       | Heavy primary compound: `120–150 s` (default `120 s`, `150 s` lower-body barbell compound); isolation/accessory: `60–90 s` (`75 s`)                                          | Phosphocreatine & neural recovery proportional to systemic demand                 | `NEEDS TRAINER REVIEW` |
| **48-Hour Same-Muscle Recovery Rule** | Tracks most recent session timestamps per primary muscle; flags any muscle trained within `< 48` hours and advises swapping or resting                                       | Supports muscle protein synthesis and connective tissue recovery between sessions | `NEEDS TRAINER REVIEW` |

---

## 5. Schedule Resilience, Deloads, Exercise Swaps & PRs

| Rule / Metric                                       | Implemented Value                                                                                                                                                                                                                                                                                                                                                     | Rationale                                                            | Review Status          |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------- |
| **Missed-Day Rescheduling (`rescheduleMissedDay`)** | Shifts the missed workout template into today's slot while skipping/reordering if its primary muscles overlap `< 48 h` with yesterday's completed session; never doubles two sessions on the same day                                                                                                                                                                 | Keeps weekly adherence intact without violating 48-hour recovery     | `NEEDS TRAINER REVIEW` |
| **Lighter Week / Deload Trigger (`suggestDeload`)** | Triggers suggestion after `>= 4` consecutive training weeks (`4–6` week mesocycle mark) OR `>= 2` consecutive sessions of load/rep regression on the same lift; prescribes `-40%` set volume or `-10%` load                                                                                                                                                           | Prevents accumulated systemic fatigue and overreaching plateaus      | `NEEDS TRAINER REVIEW` |
| **Safe Exercise Swaps (`suggestExerciseSwaps`)**    | Filters catalog to matching `primaryMuscles`, allowed user `equipment` (always permitting `body only`), experience level cap, and `INJURY_BLOCK` exclusion                                                                                                                                                                                                            | Zero-friction equipment substitution while maintaining injury safety | `NEEDS TRAINER REVIEW` |
| **Personal Records (`computePersonalRecords`)**     | Tracks heaviest weight lifted, highest single-set volume (`weight × reps`), and estimated 1RM (`Epley: w × (1 + reps / 30)` for `1 <= reps <= 10` only; higher-rep sets count towards weight and volume records but never towards estimated 1RM). Same `1–10` rule as `computeEpley1RmStrictKg` (Progress) and `computeEpley1RmKg` (session summary) since 2026-12-23 | Objective feedback alongside double progression                      | `NEEDS TRAINER REVIEW` |

---

## 6. Flexible Workout Overrides & Cardio Logging

| Rule / Metric                                              | Implemented Value                                                                                                           | Rationale                                                                              | Review Status          |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------- |
| **Off-Plan / Flexible Session Overrides**                  | Suggested split day is non-locking; user may start Push, Pull, Legs, Upper, Lower, Full Body, Custom, or Empty on any day   | Real-world schedule flexibility while progression (`nextTarget`) reads all logged sets | `NEEDS TRAINER REVIEW` |
| **Cardio Burn Estimates (`estimateCardioCaloriesBurned`)** | Informational MET estimate only (`isEstimate: true`, `addToFoodBudget: false`); hidden for blocked and Sensitive Mode users | Keeps resistance & nutrition adherence decoupled from noisy wearable/MET estimates     | `NEEDS TRAINER REVIEW` |
