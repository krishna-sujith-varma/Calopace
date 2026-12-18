/**
 * Pure Progress Analytics Engine (Section 3.5).
 *
 * Computes all Weight, Training, Strength, Nutrition, Activity, and Body Measurement
 * metrics strictly from user logs. Never uses placeholder values; respects safety withholding.
 * [NEEDS DIETITIAN REVIEW] [NEEDS TRAINER REVIEW]
 */

import {
  computeEpley1RmKg,
  computePersonalRecords,
  type ExercisePersonalRecords,
} from './workouts';

export type ProgressRangeKey = '4w' | '12w' | '6m' | 'all';

export function progressRangeDays(range: ProgressRangeKey): number | null {
  switch (range) {
    case '4w':
      return 28;
    case '12w':
      return 84;
    case '6m':
      return 180;
    case 'all':
      return null;
  }
}

function addDaysIso(dayIso: string, deltaDays: number): string {
  const baseMs = Date.parse(`${dayIso.slice(0, 10)}T00:00:00.000Z`);
  if (!Number.isFinite(baseMs)) return dayIso.slice(0, 10);
  return new Date(baseMs + deltaDays * 86_400_000).toISOString().slice(0, 10);
}

function diffDaysIso(laterDay: string, earlierDay: string): number {
  const a = Date.parse(`${laterDay.slice(0, 10)}T00:00:00.000Z`);
  const b = Date.parse(`${earlierDay.slice(0, 10)}T00:00:00.000Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((a - b) / 86_400_000);
}

function isoWeekStartDay(dayIso: string): string {
  const ms = Date.parse(`${dayIso.slice(0, 10)}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) return dayIso.slice(0, 10);
  const d = new Date(ms);
  const dow = d.getUTCDay(); // 0=Sun..6=Sat
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  return addDaysIso(dayIso.slice(0, 10), offsetToMonday);
}

function shortDayLabel(dayIso: string): string {
  const clean = dayIso.slice(0, 10);
  const ms = Date.parse(`${clean}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) return clean;
  const d = new Date(ms);
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${d.getUTCDate()} ${months[d.getUTCMonth()] ?? ''}`;
}

function isInRange(dayIso: string, cutoffDay: string | null, referenceDay: string): boolean {
  const clean = dayIso.slice(0, 10);
  if (clean > referenceDay) return false;
  if (!cutoffDay) return true;
  return clean >= cutoffDay;
}

export interface WeightProgressSummary {
  hidden: boolean;
  rawPoints: Array<{ day: string; label: string; kg: number }>;
  rolling7dPoints: Array<{ day: string; label: string; kg: number }>;
  latestKg: number | null;
  average7dKg: number | null;
  goalKg: number | null;
  changeSinceStartKg: number | null;
  weighInCount: number;
}

/** Computes weight trend (true 7-day rolling window average), change since start, goal line, and count. */
export function computeWeightProgressSummary(input: {
  entries: ReadonlyArray<{ day: string; weightKg: number }>;
  goalKg: number | null;
  range: ProgressRangeKey;
  referenceDay: string;
  hidden: boolean;
}): WeightProgressSummary {
  if (input.hidden) {
    return {
      hidden: true,
      rawPoints: [],
      rolling7dPoints: [],
      latestKg: null,
      average7dKg: null,
      goalKg: null,
      changeSinceStartKg: null,
      weighInCount: 0,
    };
  }

  const days = progressRangeDays(input.range);
  const cutoff = days ? addDaysIso(input.referenceDay, -(days - 1)) : null;

  // Deduplicate by day (keep latest entry per day), sort chronologically
  const byDay = new Map<string, number>();
  for (const e of input.entries) {
    const clean = e.day.slice(0, 10);
    if (!Number.isFinite(e.weightKg) || e.weightKg <= 0) continue;
    if (clean > input.referenceDay) continue;
    byDay.set(clean, Math.round(e.weightKg * 100) / 100);
  }
  const allSorted = Array.from(byDay.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([day, kg]) => ({ day, kg }));

  const filtered = allSorted.filter((p) => isInRange(p.day, cutoff, input.referenceDay));
  const rawPoints = filtered.map((p) => ({
    day: p.day,
    label: shortDayLabel(p.day),
    kg: Math.round(p.kg * 10) / 10,
  }));

  // Rolling 7-day calendar window computed against full sorted history so boundary weeks stay smooth
  const rolling7dPoints = filtered.map((p) => {
    const winStart = addDaysIso(p.day, -6);
    const inWin = allSorted.filter((x) => x.day >= winStart && x.day <= p.day);
    const avg = inWin.reduce((sum, x) => sum + x.kg, 0) / Math.max(1, inWin.length);
    return {
      day: p.day,
      label: shortDayLabel(p.day),
      kg: Math.round(avg * 10) / 10,
    };
  });

  const latestKg = rawPoints.length > 0 ? rawPoints[rawPoints.length - 1]!.kg : null;
  const average7dKg =
    rolling7dPoints.length > 0 ? rolling7dPoints[rolling7dPoints.length - 1]!.kg : null;
  const changeSinceStartKg =
    rawPoints.length >= 2
      ? Math.round((rawPoints[rawPoints.length - 1]!.kg - rawPoints[0]!.kg) * 10) / 10
      : null;

  return {
    hidden: false,
    rawPoints,
    rolling7dPoints,
    latestKg,
    average7dKg,
    goalKg:
      input.goalKg && Number.isFinite(input.goalKg) ? Math.round(input.goalKg * 10) / 10 : null,
    changeSinceStartKg,
    weighInCount: rawPoints.length,
  };
}

export interface ProgressSessionInput {
  id: string;
  name: string;
  startedAt: string;
  completedAt: string | null;
}

export interface ProgressSetInput {
  sessionId?: string;
  exerciseId?: string;
  weightKg: number;
  reps: number;
  isWarmup?: boolean;
  createdAt?: string;
}

export interface TrainingProgressSummary {
  totalWorkouts: number;
  workoutsPerWeek: number;
  targetPerWeek: number;
  weeklyVolume: Array<{
    weekStartDay: string;
    label: string;
    volumeKg: number;
    workoutsCount: number;
    workingSets: number;
  }>;
  hardSetsPerMuscleThisWeek: Array<{ muscle: string; sets: number }>;
  consistencyDays: Array<{ day: string; hasWorkout: boolean; hasCardio: boolean }>;
}

/** Computes workouts/week vs target, weekly volume trend, hard sets/muscle this week, and consistency calendar. */
export function computeTrainingProgressSummary(input: {
  sessions: ReadonlyArray<ProgressSessionInput>;
  sets: ReadonlyArray<ProgressSetInput>;
  exerciseMetaById: Readonly<Record<string, { name: string; primaryMuscle: string }>>;
  cardioDays: ReadonlyArray<string>;
  targetPerWeek: number;
  range: ProgressRangeKey;
  referenceDay: string;
}): TrainingProgressSummary {
  const days = progressRangeDays(input.range);
  const cutoff = days ? addDaysIso(input.referenceDay, -(days - 1)) : null;

  const workingSetsBySession = new Map<string, ProgressSetInput[]>();
  for (const s of input.sets) {
    if (!s.sessionId || s.isWarmup) continue;
    const arr = workingSetsBySession.get(s.sessionId) ?? [];
    arr.push(s);
    workingSetsBySession.set(s.sessionId, arr);
  }

  const completedInRange = input.sessions.filter((sess) => {
    if (!sess.completedAt) return false;
    const sessSets = workingSetsBySession.get(sess.id) ?? [];
    if (sessSets.length === 0) return false;
    const day = sess.startedAt.slice(0, 10);
    return isInRange(day, cutoff, input.referenceDay);
  });

  // Span in weeks for workoutsPerWeek
  let spanDays = days ?? 28;
  if (!days && completedInRange.length > 0) {
    const earliestDay = completedInRange
      .map((s) => s.startedAt.slice(0, 10))
      .sort((a, b) => a.localeCompare(b))[0]!;
    spanDays = Math.max(7, diffDaysIso(input.referenceDay, earliestDay) + 1);
  }
  const spanWeeks = Math.max(1, spanDays / 7);
  const workoutsPerWeek = Math.round((completedInRange.length / spanWeeks) * 10) / 10;

  // Weekly volume buckets
  const weekBuckets = new Map<
    string,
    { volumeKg: number; workoutsCount: number; workingSets: number }
  >();
  for (const sess of completedInRange) {
    const day = sess.startedAt.slice(0, 10);
    const weekStart = isoWeekStartDay(day);
    const bucket = weekBuckets.get(weekStart) ?? { volumeKg: 0, workoutsCount: 0, workingSets: 0 };
    const sessSets = workingSetsBySession.get(sess.id) ?? [];
    let sessVol = 0;
    for (const s of sessSets) {
      if (s.weightKg > 0 && s.reps > 0) {
        sessVol += s.weightKg * s.reps;
      }
    }
    bucket.volumeKg += sessVol;
    bucket.workoutsCount += 1;
    bucket.workingSets += sessSets.length;
    weekBuckets.set(weekStart, bucket);
  }

  const weeklyVolume = Array.from(weekBuckets.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([weekStartDay, b]) => ({
      weekStartDay,
      label: shortDayLabel(weekStartDay),
      volumeKg: Math.round(b.volumeKg),
      workoutsCount: b.workoutsCount,
      workingSets: b.workingSets,
    }));

  // Hard sets per primary muscle this week (rolling 7 days ending referenceDay)
  const thisWeekCutoff = addDaysIso(input.referenceDay, -6);
  const muscleCounts = new Map<string, number>();
  for (const sess of completedInRange) {
    const day = sess.startedAt.slice(0, 10);
    if (day < thisWeekCutoff || day > input.referenceDay) continue;
    const sessSets = workingSetsBySession.get(sess.id) ?? [];
    for (const s of sessSets) {
      const meta = s.exerciseId ? input.exerciseMetaById[s.exerciseId] : undefined;
      const muscle = meta?.primaryMuscle || 'Other';
      muscleCounts.set(muscle, (muscleCounts.get(muscle) ?? 0) + 1);
    }
  }
  const hardSetsPerMuscleThisWeek = Array.from(muscleCounts.entries())
    .map(([muscle, sets]) => ({ muscle, sets }))
    .sort((a, b) => b.sets - a.sets || a.muscle.localeCompare(b.muscle));

  // Consistency calendar (up to last 28 days for compact readable grid)
  const calDaysCount = Math.min(28, days ?? 28);
  const workoutDaySet = new Set(completedInRange.map((s) => s.startedAt.slice(0, 10)));
  const cardioDaySet = new Set(input.cardioDays.map((d) => d.slice(0, 10)));
  const consistencyDays: TrainingProgressSummary['consistencyDays'] = [];
  for (let i = calDaysCount - 1; i >= 0; i -= 1) {
    const d = addDaysIso(input.referenceDay, -i);
    consistencyDays.push({
      day: d,
      hasWorkout: workoutDaySet.has(d),
      hasCardio: cardioDaySet.has(d),
    });
  }

  return {
    totalWorkouts: completedInRange.length,
    workoutsPerWeek,
    targetPerWeek: Math.max(1, Math.round(input.targetPerWeek || 3)),
    weeklyVolume,
    hardSetsPerMuscleThisWeek,
    consistencyDays,
  };
}

export interface ExerciseStrengthTrend {
  exerciseId: string;
  exerciseName: string;
  points: Array<{
    day: string;
    label: string;
    estimated1RmKg: number;
    bestWeightKg: number;
    bestReps: number;
  }>;
  latest1RmKg: number;
  bestSetWeightKg: number;
  bestSetReps: number;
  prs: ExercisePersonalRecords;
}

export interface StrengthProgressSummary {
  exercises: ExerciseStrengthTrend[];
  topRecords: Array<{
    exerciseId: string;
    exerciseName: string;
    estimated1RmKg: number;
    bestWeightKg: number;
    bestRepsAtBestWeight: number;
  }>;
}

/** Computes per-exercise estimated 1RM trajectories and personal records across completed working sets. */
export function computeStrengthProgressSummary(input: {
  sessions: ReadonlyArray<ProgressSessionInput>;
  sets: ReadonlyArray<ProgressSetInput>;
  exerciseMetaById: Readonly<Record<string, { name: string; primaryMuscle: string }>>;
  range: ProgressRangeKey;
  referenceDay: string;
}): StrengthProgressSummary {
  const days = progressRangeDays(input.range);
  const cutoff = days ? addDaysIso(input.referenceDay, -(days - 1)) : null;

  const sessionDayById = new Map<string, string>();
  for (const sess of input.sessions) {
    if (!sess.completedAt) continue;
    const d = sess.startedAt.slice(0, 10);
    if (isInRange(d, cutoff, input.referenceDay)) {
      sessionDayById.set(sess.id, d);
    }
  }

  const byExercise = new Map<
    string,
    {
      name: string;
      sets: Array<{ day: string; weightKg: number; reps: number }>;
    }
  >();

  for (const s of input.sets) {
    if (s.isWarmup || !s.exerciseId || !s.sessionId) continue;
    const day = sessionDayById.get(s.sessionId);
    if (!day || !Number.isFinite(s.weightKg) || !Number.isFinite(s.reps) || s.reps <= 0) continue;
    const name = input.exerciseMetaById[s.exerciseId]?.name ?? s.exerciseId;
    const bucket = byExercise.get(s.exerciseId) ?? { name, sets: [] };
    bucket.sets.push({ day, weightKg: s.weightKg, reps: s.reps });
    byExercise.set(s.exerciseId, bucket);
  }

  const exercises: ExerciseStrengthTrend[] = [];
  for (const [exerciseId, { name, sets }] of byExercise.entries()) {
    const prs = computePersonalRecords(sets);
    if (!prs || prs.estimated1RmKg <= 0) continue;

    // Best e1RM & set per day
    const dayMap = new Map<
      string,
      { estimated1RmKg: number; bestWeightKg: number; bestReps: number }
    >();
    for (const s of sets) {
      if (s.weightKg <= 0) continue;
      const e1rm = computeEpley1RmKg(s.weightKg, s.reps);
      const prev = dayMap.get(s.day);
      if (!prev || e1rm > prev.estimated1RmKg) {
        dayMap.set(s.day, {
          estimated1RmKg: e1rm,
          bestWeightKg: Math.round(s.weightKg * 10) / 10,
          bestReps: s.reps,
        });
      }
    }

    const points = Array.from(dayMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([day, val]) => ({
        day,
        label: shortDayLabel(day),
        ...val,
      }));
    if (points.length === 0) continue;

    exercises.push({
      exerciseId,
      exerciseName: name,
      points,
      latest1RmKg: points[points.length - 1]!.estimated1RmKg,
      bestSetWeightKg: prs.bestWeightKg,
      bestSetReps: prs.bestRepsAtBestWeight,
      prs,
    });
  }

  exercises.sort((a, b) => b.points.length - a.points.length || b.latest1RmKg - a.latest1RmKg);

  const topRecords = [...exercises]
    .sort((a, b) => b.prs.estimated1RmKg - a.prs.estimated1RmKg)
    .slice(0, 6)
    .map((e) => ({
      exerciseId: e.exerciseId,
      exerciseName: e.exerciseName,
      estimated1RmKg: e.prs.estimated1RmKg,
      bestWeightKg: e.prs.bestWeightKg,
      bestRepsAtBestWeight: e.prs.bestRepsAtBestWeight,
    }));

  return { exercises, topRecords };
}

export interface NutritionProgressSummary {
  hidden: boolean;
  avg7d: {
    daysLogged: number;
    avgCalories: number | null;
    avgProteinG: number | null;
  };
  avg30d: {
    daysLogged: number;
    avgCalories: number | null;
    avgProteinG: number | null;
    daysWithinTarget: number;
    adherenceRatePct: number | null;
  };
}

/** Computes 7d & 30d calorie/protein averages and ±15% target adherence rate from food logs. */
export function computeNutritionProgressSummary(input: {
  foodLogs: ReadonlyArray<{ day: string; calories: number; protein: number }>;
  calorieTarget: number | null;
  proteinTargetG: number | null;
  referenceDay: string;
  hidden: boolean;
}): NutritionProgressSummary {
  if (input.hidden) {
    return {
      hidden: true,
      avg7d: { daysLogged: 0, avgCalories: null, avgProteinG: null },
      avg30d: {
        daysLogged: 0,
        avgCalories: null,
        avgProteinG: null,
        daysWithinTarget: 0,
        adherenceRatePct: null,
      },
    };
  }

  const dailyTotals = new Map<string, { calories: number; protein: number }>();
  for (const row of input.foodLogs) {
    const clean = row.day.slice(0, 10);
    if (clean > input.referenceDay) continue;
    if (!Number.isFinite(row.calories) || row.calories < 0) continue;
    const prev = dailyTotals.get(clean) ?? { calories: 0, protein: 0 };
    dailyTotals.set(clean, {
      calories: prev.calories + row.calories,
      protein: prev.protein + (Number.isFinite(row.protein) ? Math.max(0, row.protein) : 0),
    });
  }

  const cutoff7 = addDaysIso(input.referenceDay, -6);
  const cutoff30 = addDaysIso(input.referenceDay, -29);
  const days7 = Array.from(dailyTotals.entries()).filter(
    ([d, v]) => d >= cutoff7 && d <= input.referenceDay && v.calories > 0,
  );
  const days30 = Array.from(dailyTotals.entries()).filter(
    ([d, v]) => d >= cutoff30 && d <= input.referenceDay && v.calories > 0,
  );

  const avg7d = {
    daysLogged: days7.length,
    avgCalories:
      days7.length > 0
        ? Math.round(days7.reduce((s, [, v]) => s + v.calories, 0) / days7.length)
        : null,
    avgProteinG:
      days7.length > 0
        ? Math.round(days7.reduce((s, [, v]) => s + v.protein, 0) / days7.length)
        : null,
  };

  let daysWithinTarget = 0;
  let adherenceRatePct: number | null = null;
  if (days30.length > 0 && input.calorieTarget && input.calorieTarget > 0) {
    const lo = input.calorieTarget * 0.85;
    const hi = input.calorieTarget * 1.15;
    daysWithinTarget = days30.filter(([, v]) => v.calories >= lo && v.calories <= hi).length;
    adherenceRatePct = Math.round((daysWithinTarget / days30.length) * 100);
  }

  return {
    hidden: false,
    avg7d,
    avg30d: {
      daysLogged: days30.length,
      avgCalories:
        days30.length > 0
          ? Math.round(days30.reduce((s, [, v]) => s + v.calories, 0) / days30.length)
          : null,
      avgProteinG:
        days30.length > 0
          ? Math.round(days30.reduce((s, [, v]) => s + v.protein, 0) / days30.length)
          : null,
      daysWithinTarget,
      adherenceRatePct,
    },
  };
}

export interface ActivityProgressSummary {
  stepsPoints: Array<{ day: string; label: string; steps: number }>;
  averageSteps: number | null;
  stepTarget: number;
  weeklyActiveKcal: number | null;
  rangeActiveKcal: number | null;
  rangeActiveMinKcal: number | null;
  rangeActiveMaxKcal: number | null;
  activityCount: number;
}

/** Computes steps trend and estimated active calories (cardio + strength) for Progress Activity card. */
export function computeActivityProgressSummary(input: {
  stepEntries: ReadonlyArray<{ day: string; steps: number }>;
  stepTarget: number;
  cardioLogs: ReadonlyArray<{
    day: string;
    estimatedCalories: number;
    minCalories?: number;
    maxCalories?: number;
  }>;
  strengthBurns?: ReadonlyArray<{
    day: string;
    estimatedCalories: number;
    minCalories: number;
    maxCalories: number;
  }>;
  range: ProgressRangeKey;
  referenceDay: string;
  hideCalories: boolean;
}): ActivityProgressSummary {
  const days = progressRangeDays(input.range);
  const cutoff = days ? addDaysIso(input.referenceDay, -(days - 1)) : null;

  const byStepDay = new Map<string, number>();
  for (const s of input.stepEntries) {
    const clean = s.day.slice(0, 10);
    if (!Number.isFinite(s.steps) || s.steps < 0) continue;
    if (!isInRange(clean, cutoff, input.referenceDay)) continue;
    byStepDay.set(clean, Math.round(s.steps));
  }
  const stepsPoints = Array.from(byStepDay.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([day, steps]) => ({ day, label: shortDayLabel(day), steps }));

  const averageSteps =
    stepsPoints.length > 0
      ? Math.round(stepsPoints.reduce((sum, p) => sum + p.steps, 0) / stepsPoints.length)
      : null;

  const weekCutoff = addDaysIso(input.referenceDay, -6);
  const allBurns = [
    ...input.cardioLogs.map((c) => ({
      day: c.day.slice(0, 10),
      est: c.estimatedCalories,
      min: c.minCalories ?? Math.round(c.estimatedCalories * 0.85),
      max: c.maxCalories ?? Math.round(c.estimatedCalories * 1.15),
    })),
    ...(input.strengthBurns ?? []).map((s) => ({
      day: s.day.slice(0, 10),
      est: s.estimatedCalories,
      min: s.minCalories,
      max: s.maxCalories,
    })),
  ].filter((b) => isInRange(b.day, cutoff, input.referenceDay));

  if (input.hideCalories) {
    return {
      stepsPoints,
      averageSteps,
      stepTarget: Math.max(1000, Math.round(input.stepTarget || 8000)),
      weeklyActiveKcal: null,
      rangeActiveKcal: null,
      rangeActiveMinKcal: null,
      rangeActiveMaxKcal: null,
      activityCount: allBurns.length,
    };
  }

  const weeklyActiveKcal = allBurns
    .filter((b) => b.day >= weekCutoff && b.day <= input.referenceDay)
    .reduce((sum, b) => sum + Math.max(0, b.est), 0);
  const rangeActiveKcal = allBurns.reduce((sum, b) => sum + Math.max(0, b.est), 0);
  const rangeActiveMinKcal = allBurns.reduce((sum, b) => sum + Math.max(0, b.min), 0);
  const rangeActiveMaxKcal = allBurns.reduce((sum, b) => sum + Math.max(0, b.max), 0);

  return {
    stepsPoints,
    averageSteps,
    stepTarget: Math.max(1000, Math.round(input.stepTarget || 8000)),
    weeklyActiveKcal,
    rangeActiveKcal,
    rangeActiveMinKcal,
    rangeActiveMaxKcal,
    activityCount: allBurns.length,
  };
}
