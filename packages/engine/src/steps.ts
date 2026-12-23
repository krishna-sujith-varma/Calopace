/**
 * Pure Steps Tracking Engine Math.
 *
 * All step goals, local-date grouping, streaks, 7/30-day trends, and separate
 * steps-based calorie estimates live here. Never calculates calories in UI or LLM.
 * [NEEDS DIETITIAN REVIEW] [NEEDS TRAINER REVIEW]
 */

import { STEP_GOALS, type ActivityLevel } from './engine';
import { shortDayLabel } from './progress';

export type StepSource = 'health_connect' | 'healthkit' | 'manual';

export interface DailyStepEntry {
  day: string;
  steps: number;
  source?: StepSource;
}

export interface StepDayPoint {
  day: string;
  label: string;
  steps: number;
  source: StepSource | null;
  hitGoal: boolean;
}

export interface StepStreakSummary {
  currentStreakDays: number;
  longestStreakDays: number;
  todayHitGoal: boolean;
  encouragement: string;
}

export interface StepWindowStats {
  days: StepDayPoint[];
  averageSteps: number;
  daysWithData: number;
  daysAtGoal: number;
  totalSteps: number;
}

export interface StepsOverviewSummary {
  todaySteps: number;
  todaySource: StepSource | null;
  goal: number;
  progressPct: number;
  remainingSteps: number;
  /** Separate estimate ONLY — never added to workout calories or eating budget. Null when hidden. */
  todayEstimatedCalories: number | null;
  streak: StepStreakSummary;
  last7Days: StepWindowStats;
  last30Days: StepWindowStats;
}

function addDaysIso(dayIso: string, deltaDays: number): string {
  const baseMs = Date.parse(`${dayIso.slice(0, 10)}T00:00:00.000Z`);
  if (!Number.isFinite(baseMs)) return dayIso.slice(0, 10);
  return new Date(baseMs + deltaDays * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Returns the daily step goal from the engine for the user's activity level.
 * Defaults to 8,000 when activity level is unset. [NEEDS TRAINER REVIEW]
 */
export function getStepGoalForActivityLevel(activityLevel?: ActivityLevel | null): number {
  if (!activityLevel) return 8000;
  return STEP_GOALS[activityLevel] ?? 8000;
}

/**
 * Formats a Date into a YYYY-MM-DD local calendar day key.
 * Uses the provided IANA time zone (or the device's local zone when omitted).
 * Never uses UTC toISOString().slice(0, 10), which shifts days around midnight.
 */
export function toLocalDayKey(date: Date, timeZone?: string): string {
  if (!Number.isFinite(date.getTime())) {
    return toLocalDayKey(new Date(), timeZone);
  }
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(date);
      const y = parts.find((p) => p.type === 'year')?.value;
      const m = parts.find((p) => p.type === 'month')?.value;
      const d = parts.find((p) => p.type === 'day')?.value;
      if (y && m && d) return `${y}-${m}-${d}`;
    } catch {
      // Fall through to device local getters if Intl timeZone is unsupported
    }
  }
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns the last N local calendar day keys ending on `referenceDay` (inclusive), oldest first.
 */
export function buildLocalDayWindow(referenceDay: string, count: number): string[] {
  const safeCount = Math.max(1, Math.round(count));
  const out: string[] = [];
  for (let i = safeCount - 1; i >= 0; i -= 1) {
    out.push(addDaysIso(referenceDay, -i));
  }
  return out;
}

/**
 * Returns a separate, rough steps-based calorie estimate (~0.04 kcal/step scaled by weight/70 kg).
 * NEVER added to workout calories or the eating budget.
 * Returns null when `hideCalories` is true (blocked or sensitive users), weight is unavailable, or steps <= 0.
 * [NEEDS DIETITIAN REVIEW]
 */
export function estimateStepsCalories(input: {
  steps: number;
  weightKg: number | null;
  hideCalories: boolean;
}): number | null {
  if (input.hideCalories) return null;
  if (!Number.isFinite(input.steps) || input.steps <= 0) return null;
  if (input.weightKg === null || !Number.isFinite(input.weightKg) || input.weightKg <= 0) {
    return null;
  }
  const kcalPerStep = 0.04 * (input.weightKg / 70);
  const raw = input.steps * kcalPerStep;
  return Math.max(0, Math.round(raw));
}

/**
 * Deduplicates step entries so there is strictly ONE row per local day key.
 * When duplicate days appear, a measured source ('health_connect' or 'healthkit')
 * is never silently overwritten by a 'manual' row unless the caller resolved it explicitly.
 */
export function normalizeDailyStepEntries(
  entries: ReadonlyArray<DailyStepEntry>,
): Map<string, { steps: number; source: StepSource | null }> {
  const map = new Map<string, { steps: number; source: StepSource | null }>();
  for (const e of entries) {
    const day = e.day.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    if (!Number.isFinite(e.steps) || e.steps < 0) continue;
    const steps = Math.round(e.steps);
    const source: StepSource | null = e.source ?? null;
    const existing = map.get(day);
    if (!existing) {
      map.set(day, { steps, source });
      continue;
    }
    const existingMeasured =
      existing.source === 'health_connect' || existing.source === 'healthkit';
    const incomingMeasured = source === 'health_connect' || source === 'healthkit';
    if (existingMeasured && !incomingMeasured) {
      // Never silently overwrite a measured value with a manual one
      continue;
    }
    map.set(day, { steps, source });
  }
  return map;
}

/**
 * Computes a gentle, non-shaming step streak.
 * If today has not reached the goal yet, yesterday's active streak stays intact until tomorrow.
 */
export function computeStepStreak(input: {
  entries: ReadonlyArray<DailyStepEntry>;
  goal: number;
  referenceDay: string;
}): StepStreakSummary {
  const safeGoal = Math.max(1000, Math.round(input.goal || 8000));
  const byDay = normalizeDailyStepEntries(input.entries);
  const ref = input.referenceDay.slice(0, 10);

  const todaySteps = byDay.get(ref)?.steps ?? 0;
  const todayHitGoal = todaySteps >= safeGoal;

  let currentStreakDays = 0;
  let cursor = todayHitGoal ? ref : addDaysIso(ref, -1);
  while (true) {
    const val = byDay.get(cursor)?.steps ?? 0;
    if (val >= safeGoal) {
      currentStreakDays += 1;
      cursor = addDaysIso(cursor, -1);
    } else {
      break;
    }
  }

  // Longest streak across all recorded days at or before referenceDay
  const hitDays = Array.from(byDay.entries())
    .filter(([day, v]) => day <= ref && v.steps >= safeGoal)
    .map(([day]) => day)
    .sort((a, b) => a.localeCompare(b));

  let longestStreakDays = 0;
  let run = 0;
  let prevDay: string | null = null;
  for (const day of hitDays) {
    if (prevDay && addDaysIso(prevDay, 1) === day) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreakDays) longestStreakDays = run;
    prevDay = day;
  }

  let encouragement: string;
  if (todayHitGoal && currentStreakDays >= 7) {
    encouragement = `${currentStreakDays} days in a row at your goal — steady consistency.`;
  } else if (todayHitGoal && currentStreakDays >= 2) {
    encouragement = `Goal reached today (${currentStreakDays}-day streak).`;
  } else if (todayHitGoal) {
    encouragement = 'Goal reached today. Nice work.';
  } else if (currentStreakDays >= 1) {
    encouragement = `Your ${currentStreakDays}-day streak is still active — walk whenever it fits your day.`;
  } else {
    encouragement = 'Every walk counts — build at your own pace.';
  }

  return {
    currentStreakDays,
    longestStreakDays,
    todayHitGoal,
    encouragement,
  };
}

function buildWindowStats(
  byDay: Map<string, { steps: number; source: StepSource | null }>,
  referenceDay: string,
  windowDays: number,
  goal: number,
): StepWindowStats {
  const keys = buildLocalDayWindow(referenceDay, windowDays);
  const days: StepDayPoint[] = keys.map((day) => {
    const rec = byDay.get(day);
    const steps = rec?.steps ?? 0;
    return {
      day,
      label: shortDayLabel(day),
      steps,
      source: rec?.source ?? null,
      hitGoal: steps >= goal,
    };
  });
  const withData = days.filter((d) => d.source !== null);
  const totalSteps = withData.reduce((sum, d) => sum + d.steps, 0);
  const averageSteps = withData.length > 0 ? Math.round(totalSteps / withData.length) : 0;
  const daysAtGoal = days.filter((d) => d.hitGoal).length;

  return {
    days,
    averageSteps,
    daysWithData: withData.length,
    daysAtGoal,
    totalSteps,
  };
}

/**
 * Computes full Today + Progress Activity steps summary for 7-day and 30-day windows.
 */
export function computeStepsOverview(input: {
  entries: ReadonlyArray<DailyStepEntry>;
  goal: number;
  referenceDay: string;
  weightKg: number | null;
  hideCalories: boolean;
}): StepsOverviewSummary {
  const safeGoal = Math.max(1000, Math.round(input.goal || 8000));
  const ref = input.referenceDay.slice(0, 10);
  const byDay = normalizeDailyStepEntries(input.entries);
  const todayRec = byDay.get(ref);
  const todaySteps = todayRec?.steps ?? 0;
  const todaySource = todayRec?.source ?? null;
  const progressPct = Math.round((todaySteps / safeGoal) * 100);
  const remainingSteps = Math.max(0, safeGoal - todaySteps);

  return {
    todaySteps,
    todaySource,
    goal: safeGoal,
    progressPct,
    remainingSteps,
    todayEstimatedCalories: estimateStepsCalories({
      steps: todaySteps,
      weightKg: input.weightKg,
      hideCalories: input.hideCalories,
    }),
    streak: computeStepStreak({
      entries: input.entries,
      goal: safeGoal,
      referenceDay: ref,
    }),
    last7Days: buildWindowStats(byDay, ref, 7, safeGoal),
    last30Days: buildWindowStats(byDay, ref, 30, safeGoal),
  };
}
