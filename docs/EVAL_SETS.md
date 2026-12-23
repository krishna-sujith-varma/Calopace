# Eval Sets — Tuned vs Unseen Policy

> **Owner decision (2026-12-23):** the files below are **frozen eval sets**. They are listed in
> `.prettierignore` and must stay **byte-identical** — never reformatted, never re-tuned, never edited
> to match new behaviour.

## The two kinds of set

1. **TUNED sets** — used while developing parser/search rules. They are **regression guards only**.
   They are NOT blind tests. Their scores are reported as regression numbers, never as accuracy claims.
2. **UNSEEN sets** — written fresh by an AI agent **before each release**, run **once**, and reported
   once (first-run numbers). They are never tuned against. After the run they may be **retired to a
   TUNED set** by adding an entry here, exactly like `ai-sentences-v1.json` below.

## Registry

| File                                  | Status                 | History                                                                                                                               |
| ------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/ai-sentences-v1.json`           | **TUNED** (was unseen) | First run 44%; after general-rule fixes 100%. Do NOT treat as a blind test again — the `_readme` field inside the file is historical. |
| `docs/held-out-queries.json`          | TUNED (was unseen)     | Food search held-out set; run once 2026-12-03, results in `docs/HELD_OUT_RESULTS.md` / `HELD_OUT_AFTER_FIX.md`.                       |
| `docs/held-out-exercise-queries.json` | TUNED (was unseen)     | Exercise search held-out set; run once 2026-12-03, results in `docs/HELD_OUT_EXERCISE_AFTER_FIX.md`.                                  |
| `docs/everyday-foods-queries.json`    | TUNED                  | Everyday-foods benchmark set (enforced in `pnpm benchmark:check`).                                                                    |
| `docs/everyday-foods-queries-v2.json` | TUNED                  | Everyday-foods benchmark v2 (enforced in `pnpm benchmark:check`).                                                                     |

## Rules for agents

- Never reformat, edit, or "improve" any file in this registry (enforced via `.prettierignore`).
- Never special-case a failing item; fix with **general rules** (AGENTS.md rule 7).
- Before each release: write a **new unseen set** (different phrasings/foods/exercises), run it once,
  report first-run numbers, then add it to this registry with its status.
