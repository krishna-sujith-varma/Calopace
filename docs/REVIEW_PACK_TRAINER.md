# Trainer Review Pack — 1-hour sign-off

> **For the reviewer:** Calopace builds weekly strength plans and per-session targets with a small
> deterministic TypeScript package (`packages/engine`) — no AI decides training numbers. This pack
> lists every training rule that needs your sign-off. Mark each section
> **APPROVED / CHANGE (with value) / REJECT**. Code locations are cited so you can verify.

## 1. Split recommendation (`recommendSplit`, `splitFor` — workouts.ts)

- Experience tiers: beginner (< 6 months), intermediate (6+ months), advanced (2+ years).
- ≤ 2 days → full body; 3 days → PPL; 4 days → upper/lower; 5 days → PPL+UL (alternatives offered); 6 days → PPL ×2.
- Sessions < 40 min always recommend full body (or upper/lower at ≥ 4 days). Bro split is never recommended to beginners (still selectable with a trade-off warning). Suggestions are **never locked** — the user can start any split any day.

**Q1:** Approve the routing table and the beginner guardrails?

## 2. Weekly volume (`WEEKLY_SET_TARGETS`)

| Level        | Hard sets per muscle/week |
| ------------ | ------------------------- |
| Beginner     | 6–10                      |
| Intermediate | 10–16                     |
| Advanced     | 12–20                     |

**Q2:** Approve the ranges?

## 3. Double progression & RPE (`nextTarget`)

- All sets hit the top of the rep range **and** RPE ≤ **9.0** → +2.5 kg and reps reset to range bottom; otherwise +1 rep.
- RPE is explained to users as "how many more reps you could do".

**Q3:** Approve the +2.5 kg step, the rep-range logic, and the RPE 9.0 cap?

## 4. Session structure

- Warm-up ramp for the first compound: ~50% × 8, ~70% × 5, ~85% × 2 (2.5 kg rounding; bodyweight prep ≤ 20 kg). Warm-ups are excluded from volume totals and PRs.
- Rest: 120 s compounds (150 s lower-body barbell), 75 s isolation.
- 48-hour same-muscle recovery check; missed-day rescheduling never doubles sessions or violates the 48 h rule; deload suggested after ≥ 4 consecutive training weeks or ≥ 2 regression sessions (**−40% sets** or **−10% load**).

**Q4:** Approve warm-up, rest, recovery, rescheduling and deload rules?

## 5. Personal records & 1RM

- PRs tracked per exercise: heaviest weight, most reps at a given weight, best single-set volume, and estimated 1RM (Epley `w × (1 + reps/30)`).
- **One rule everywhere since 2026-12-23: sets of 1–10 reps only.** A set above 10 reps still counts towards heaviest-weight, most-reps and volume records, but never produces an estimated 1RM. (Before this the Progress screen used 1–10 while the session summary allowed up to 12 and the records list had no limit; they were unified to the Project Document's rule.)

**Q5:** Do you approve 1–10 as the cut-off for Epley, or would you set a different range? (If you change it, all three places change together.)

## 6. Units, set types & injury safety

- Canonical storage in kg; display/entry kg (2.5 kg steps) or lb (5 lb steps), 1 kg = 2.20462 lb.
- Set types: weighted, bodyweight, bodyweight+added, assisted (negative kg), timed (seconds), distance+duration.
- Injury blocks: back/shoulder/knee/wrist/ankle each exclude specific movement patterns (`INJURY_BLOCK`); swaps (`suggestExerciseSwaps`) match muscle, allowed equipment (bodyweight always allowed), and level.

**Q6:** Approve units/set types and the injury exclusion list?

## 7. Calorie-burn method (informational only)

- 4-tier hierarchy: (1) measured from phone/watch; (2) ACSM walking/running equations + cycling speed bands; (3) Compendium MET **minus 1.0 resting**; (4) strength working time only (~2.2 min/set cap, never wall-clock). Displayed as a **±15% range**, **never added to the food budget**, hidden in sensitive mode.
- Full audit with published equations and sanity vectors: `docs/CALORIE_METHOD.md`.

**Q7:** Approve the method and the working-time-only rule for lifting?

## 8. Exercise catalog (876 exercises)

- Source: `free-exercise-db` (public domain), quality-gated (primary muscle + equipment required), friendly aliases (`rdl` → Romanian Deadlift), variant collapsing, cardio/stretching hidden from strength search unless requested. List: `data/exercises.json`; report: `docs/EXERCISE_COVERAGE.md`, `docs/EXERCISE_QUALITY_REPORT.md`.

**Q8:** Skim the list for any movement you would never prescribe to general adults?

---

## Sign-off

| Section                  | Verdict (APPROVED / CHANGE / REJECT) | Notes |
| ------------------------ | ------------------------------------ | ----- |
| 1 Splits                 |                                      |       |
| 2 Volume                 |                                      |       |
| 3 Progression            |                                      |       |
| 4 Session structure      |                                      |       |
| 5 PRs / 1RM range        |                                      |       |
| 6 Units/set types/injury |                                      |       |
| 7 Burn method            |                                      |       |
| 8 Catalog                |                                      |       |

Reviewer name & credentials: ______________ Date: ____________
