/**
 * Pure Progress Analytics Engine (Section 3.5 + Part 1 Progress Accuracy).
 *
 * Computes all Weight, Training, Strength, Nutrition, Activity, and Body Measurement
 * metrics strictly from user logs. Never uses placeholder values; respects safety withholding.
 * [NEEDS DIETITIAN REVIEW] [NEEDS TRAINER REVIEW]
 */

import {
  computePersonalRecords,
  type ExercisePersonalRecords,
  type WorkoutSetType,
} from './workouts';
import { sumNutrition } from './nutrition';

export type ProgressRangeKey = '4w' | '12w' | '6m' | 'all';

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const SHORT_MONTHS = [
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
] as const;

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

export function shortDayLabel(dayIso: string): string {
  const clean = dayIso.slice(0, 10);
  const ms = Date.parse(`${clean}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) return clean;
  const d = new Date(ms);
  return `${d.getUTCDate()} ${SHORT_MONTHS[d.getUTCMonth()] ?? ''}`;
}

/** Formats any YYYY-MM-DD date as "Today", "Yesterday", or "Tue 2 Dec". Never returns raw ISO dates. */
export function formatFriendlyDate(dayIso: string, referenceDay?: string): string {
  const clean = dayIso.slice(0, 10);
  if (referenceDay) {
    if (clean === referenceDay.slice(0, 10)) return 'Today';
    if (clean === addDaysIso(referenceDay, -1)) return 'Yesterday';
  }
  const ms = Date.parse(`${clean}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) return clean;
  const d = new Date(ms);
  return `${SHORT_WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${SHORT_MONTHS[d.getUTCMonth()] ?? ''}`;
}

function isInRange(dayIso: string, cutoffDay: string | null, referenceDay: string): boolean {
  const clean = dayIso.slice(0, 10);
  if (clean > referenceDay) return false;
  if (!cutoffDay) return true;
  return clean >= cutoffDay;
}

/** Strict Epley estimated 1RM valid ONLY for working sets of 1-10 reps. Returns null outside 1-10 reps. */
export function computeEpley1RmStrictKg(weightKg: number, reps: number): number | null {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return null;
  if (!Number.isFinite(reps) || reps < 1 || reps > 10) return null;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export interface WeightSanityCheckResult {
  status: 'ok' | 'reject' | 'warn';
  message: string | null;
  suggestedKg: number | null;
}

/** Rejects weights outside 20-300 kg and warns when a value jumps > 3 kg within 7 days of the last entry. */
export function checkWeightEntrySanity(input: {
  valueKg: number;
  lastLoggedKg: number | null;
  lastLoggedDay: string | null;
  entryDay: string;
}): WeightSanityCheckResult {
  if (!Number.isFinite(input.valueKg) || input.valueKg < 20 || input.valueKg > 300) {
    return {
      status: 'reject',
      message: 'Enter a weight between 20 and 300 kg.',
      suggestedKg: null,
    };
  }
  if (
    input.lastLoggedKg !== null &&
    Number.isFinite(input.lastLoggedKg) &&
    input.lastLoggedDay !== null
  ) {
    const gapDays = Math.abs(diffDaysIso(input.entryDay, input.lastLoggedDay));
    const delta = Math.abs(input.valueKg - input.lastLoggedKg);
    if (gapDays <= 7 && delta > 3) {
      const div10 = Math.round((input.valueKg / 10) * 10) / 10;
      const suggestedKg =
        input.valueKg > 120 && div10 >= 20 && Math.abs(div10 - input.lastLoggedKg) <= 5
          ? div10
          : Math.round(input.lastLoggedKg * 10) / 10;
      return {
        status: 'warn',
        message: `Did you mean ${suggestedKg} kg? That is ${Math.round(delta * 10) / 10} kg from your last weigh-in (${input.lastLoggedKg} kg).`,
        suggestedKg,
      };
    }
  }
  return { status: 'ok', message: null, suggestedKg: null };
}

export interface StrengthSanityCheckResult {
  status: 'ok' | 'warn';
  message: string | null;
  suggestedKg: number | null;
}

/** Warns when an entered weight is > 3x previous best or > 2x bodyweight for that exercise class. */
export function checkStrengthWeightSanity(input: {
  weightKg: number;
  previousBestKg: number | null;
  bodyWeightKg: number | null;
}): StrengthSanityCheckResult {
  const w = input.weightKg;
  if (!Number.isFinite(w) || w <= 0) {
    return { status: 'ok', message: null, suggestedKg: null };
  }
  const overPrevBest =
    input.previousBestKg !== null && input.previousBestKg > 0 && w > input.previousBestKg * 3;
  const overBodyWeight =
    input.bodyWeightKg !== null && input.bodyWeightKg > 0 && w > input.bodyWeightKg * 2;
  if (overPrevBest || overBodyWeight) {
    const div10 = Math.round((w / 10) * 2) / 2;
    const suggestedKg = div10 > 0 ? div10 : Math.round((w / 10) * 10) / 10;
    return {
      status: 'warn',
      message: `Did you mean ${suggestedKg} kg? That looks unusually high compared to your history or body weight.`,
      suggestedKg,
    };
  }
  return { status: 'ok', message: null, suggestedKg: null };
}

export interface WeightProgressSummary {
  hidden: boolean;
  startKg: number | null;
  startDay: string | null;
  rawPoints: Array<{ day: string; label: string; kg: number; isStart?: boolean }>;
  rolling7dPoints: Array<{ day: string; label: string; kg: number }>;
  latestKg: number | null;
  average7dKg: number | null;
  usingRawValues: boolean;
  minLoggedKg: number | null;
  maxLoggedKg: number | null;
  goalKg: number | null;
  goalProgressPct: number | null;
  changeSinceStartKg: number | null;
  weighInCount: number;
  dateRangeLabel: string;
}

/**
 * Computes weight trend with onboarding Start point, raw fallback under 3 weigh-ins,
 * min/max strictly from logged weights (never goal), and direction-aware goal progress.
 */
export function computeWeightProgressSummary(input: {
  entries: ReadonlyArray<{ day: string; weightKg: number }>;
  onboardingStartKg?: number | null;
  onboardingStartDay?: string | null;
  goalKg: number | null;
  range: ProgressRangeKey;
  referenceDay: string;
  hidden: boolean;
}): WeightProgressSummary {
  if (input.hidden) {
    return {
      hidden: true,
      startKg: null,
      startDay: null,
      rawPoints: [],
      rolling7dPoints: [],
      latestKg: null,
      average7dKg: null,
      usingRawValues: true,
      minLoggedKg: null,
      maxLoggedKg: null,
      goalKg: null,
      goalProgressPct: null,
      changeSinceStartKg: null,
      weighInCount: 0,
      dateRangeLabel: '',
    };
  }

  const days = progressRangeDays(input.range);
  const cutoff = days ? addDaysIso(input.referenceDay, -(days - 1)) : null;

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

  const validStartKg =
    typeof input.onboardingStartKg === 'number' &&
    Number.isFinite(input.onboardingStartKg) &&
    input.onboardingStartKg > 0
      ? Math.round(input.onboardingStartKg * 10) / 10
      : null;

  const startKg =
    validStartKg ?? (allSorted.length > 0 ? Math.round(allSorted[0]!.kg * 10) / 10 : null);
  const startDay = input.onboardingStartDay?.slice(0, 10) ?? allSorted[0]?.day ?? null;

  const filtered = allSorted.filter((p) => isInRange(p.day, cutoff, input.referenceDay));
  const rawLoggedPoints = filtered.map((p) => ({
    day: p.day,
    label: shortDayLabel(p.day),
    kg: Math.round(p.kg * 10) / 10,
    isStart: false,
  }));

  // Include onboarding "Start" point on chart when provided and not already equal to the first logged entry
  const rawPoints = [...rawLoggedPoints];
  if (validStartKg !== null && startDay !== null) {
    const firstPoint = rawPoints[0];
    if (!firstPoint) {
      rawPoints.push({
        day: startDay,
        label: 'Start',
        kg: validStartKg,
        isStart: true,
      });
    } else if (firstPoint.day === startDay && firstPoint.kg === validStartKg) {
      rawPoints[0] = { ...firstPoint, label: 'Start', isStart: true };
    } else if (startDay <= firstPoint.day) {
      rawPoints.unshift({
        day: startDay,
        label: 'Start',
        kg: validStartKg,
        isStart: true,
      });
    }
  }

  const weighInCount = rawLoggedPoints.length;
  const usingRawValues = weighInCount < 3;

  // Rolling 7-day average only when >= 3 logged weigh-ins exist
  const rolling7dPoints = usingRawValues
    ? []
    : rawLoggedPoints.map((p) => {
        const winStart = addDaysIso(p.day, -6);
        const inWin = allSorted.filter((x) => x.day >= winStart && x.day <= p.day);
        const avg = inWin.reduce((sum, x) => sum + x.kg, 0) / Math.max(1, inWin.length);
        return {
          day: p.day,
          label: shortDayLabel(p.day),
          kg: Math.round(avg * 10) / 10,
        };
      });

  const latestKg =
    rawLoggedPoints.length > 0 ? rawLoggedPoints[rawLoggedPoints.length - 1]!.kg : validStartKg;
  const average7dKg =
    !usingRawValues && rolling7dPoints.length > 0
      ? rolling7dPoints[rolling7dPoints.length - 1]!.kg
      : null;

  const currentForChange = average7dKg ?? latestKg;
  const changeSinceStartKg =
    startKg !== null && currentForChange !== null && (weighInCount > 0 || average7dKg !== null)
      ? Math.round((currentForChange - startKg) * 10) / 10
      : null;

  // Max/Min show ONLY logged (or start) weights — NEVER the goal!
  const loggedValues = rawPoints.map((p) => p.kg);
  const minLoggedKg = loggedValues.length > 0 ? Math.min(...loggedValues) : null;
  const maxLoggedKg = loggedValues.length > 0 ? Math.max(...loggedValues) : null;

  const goalKg =
    input.goalKg && Number.isFinite(input.goalKg) && input.goalKg > 0
      ? Math.round(input.goalKg * 10) / 10
      : null;

  // Goal progress = (start - current) / (start - goal) — works for BOTH losing and gaining!
  let goalProgressPct: number | null = null;
  if (startKg !== null && goalKg !== null && currentForChange !== null && startKg !== goalKg) {
    const rawPct = ((startKg - currentForChange) / (startKg - goalKg)) * 100;
    goalProgressPct = Math.round(Math.max(0, Math.min(100, rawPct)));
  }

  const dateRangeLabel =
    rawPoints.length >= 2
      ? `${rawPoints[0]!.label} – ${rawPoints[rawPoints.length - 1]!.label}`
      : rawPoints.length === 1
        ? rawPoints[0]!.label
        : '';

  return {
    hidden: false,
    startKg,
    startDay,
    rawPoints,
    rolling7dPoints,
    latestKg,
    average7dKg,
    usingRawValues,
    minLoggedKg,
    maxLoggedKg,
    goalKg,
    goalProgressPct,
    changeSinceStartKg,
    weighInCount,
    dateRangeLabel,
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
  setType?: WorkoutSetType;
  durationSec?: number;
  isWarmup?: boolean;
  createdAt?: string;
}

export interface TrainingProgressSummary {
  totalWorkouts: number;
  workoutsPerWeek: number | null;
  weeksSinceFirstLog: number;
  hasEnoughWorkoutHistory: boolean;
  targetPerWeek: number;
  weeklyVolume: Array<{
    weekStartDay: string;
    label: string;
    volumeKg: number;
    workoutsCount: number;
    workingSets: number;
  }>;
  hardSetsPerMuscleThisWeek: Array<{ muscle: string; sets: number }>;
  consistencyDays: Array<{
    day: string;
    weekdayLabel: string;
    isToday: boolean;
    hasWorkout: boolean;
    hasCardio: boolean;
  }>;
}

const SINGLE_WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

/**
 * Computes workouts/week (only over weeks since user's first log; null under 2 weeks),
 * weighted working-set weekly volume (kg lifted), hard sets/muscle this week,
 * and consistency calendar with weekday labels + today marker.
 */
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

  const allCompleted = input.sessions.filter((sess) => {
    if (!sess.completedAt) return false;
    return (workingSetsBySession.get(sess.id)?.length ?? 0) > 0;
  });

  const completedInRange = allCompleted.filter((sess) =>
    isInRange(sess.startedAt.slice(0, 10), cutoff, input.referenceDay),
  );

  // Weeks since user's FIRST completed workout (never divide by empty future weeks!)
  let weeksSinceFirstLog = 0;
  let workoutsPerWeek: number | null = null;
  let hasEnoughWorkoutHistory = false;
  if (allCompleted.length > 0) {
    const earliestDay = allCompleted
      .map((s) => s.startedAt.slice(0, 10))
      .sort((a, b) => a.localeCompare(b))[0]!;
    const daysSinceFirst = Math.max(1, diffDaysIso(input.referenceDay, earliestDay) + 1);
    weeksSinceFirstLog = Math.round((daysSinceFirst / 7) * 10) / 10;
    if (daysSinceFirst >= 14) {
      hasEnoughWorkoutHistory = true;
      const effectiveSpanDays = days ? Math.min(days, daysSinceFirst) : daysSinceFirst;
      workoutsPerWeek =
        Math.round((completedInRange.length / Math.max(1, effectiveSpanDays / 7)) * 10) / 10;
    }
  }

  // Weekly volume: ONLY weighted working sets (warm-ups & bodyweight-only excluded!)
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
      const st = s.setType ?? 'weighted';
      if ((st === 'weighted' || st === 'bodyweight_weighted') && s.weightKg > 0 && s.reps > 0) {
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

  // Hard sets per primary muscle this week (rolling 7 days ending referenceDay, warm-ups excluded)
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

  const calDaysCount = 28;
  const workoutDaySet = new Set(completedInRange.map((s) => s.startedAt.slice(0, 10)));
  const cardioDaySet = new Set(input.cardioDays.map((d) => d.slice(0, 10)));
  const consistencyDays: TrainingProgressSummary['consistencyDays'] = [];
  for (let i = calDaysCount - 1; i >= 0; i -= 1) {
    const d = addDaysIso(input.referenceDay, -i);
    const ms = Date.parse(`${d}T00:00:00.000Z`);
    const weekdayLabel = Number.isFinite(ms) ? SINGLE_WEEKDAYS[new Date(ms).getUTCDay()]! : '';
    consistencyDays.push({
      day: d,
      weekdayLabel,
      isToday: d === input.referenceDay,
      hasWorkout: workoutDaySet.has(d),
      hasCardio: cardioDaySet.has(d),
    });
  }

  return {
    totalWorkouts: completedInRange.length,
    workoutsPerWeek,
    weeksSinceFirstLog,
    hasEnoughWorkoutHistory,
    targetPerWeek: Math.max(1, Math.round(input.targetPerWeek || 3)),
    weeklyVolume,
    hardSetsPerMuscleThisWeek,
    consistencyDays,
  };
}

export interface ExerciseStrengthTrend {
  exerciseId: string;
  exerciseName: string;
  setType: WorkoutSetType;
  isDumbbell: boolean;
  points: Array<{
    day: string;
    label: string;
    metricValue: number;
    estimated1RmKg: number | null;
    bestWeightKg: number;
    bestReps: number;
    totalLoadKg?: number;
    durationSec?: number;
  }>;
  latestMetricLabel: string;
  latest1RmKg: number | null;
  bestSetLabel: string;
  bestSetWeightKg: number;
  bestSetReps: number;
  prs: ExercisePersonalRecords | null;
}

export interface StrengthProgressSummary {
  exercises: ExerciseStrengthTrend[];
  topRecords: Array<{
    exerciseId: string;
    exerciseName: string;
    setType: WorkoutSetType;
    isDumbbell: boolean;
    label: string;
    estimated1RmKg: number | null;
    bestWeightKg: number;
    bestRepsAtBestWeight: number;
  }>;
}

function lookupBodyWeightOnDay(
  weightEntries: ReadonlyArray<{ day: string; weightKg: number }>,
  day: string,
  fallbackKg: number,
): number {
  let latest = fallbackKg;
  for (const w of weightEntries) {
    if (w.day.slice(0, 10) <= day && Number.isFinite(w.weightKg) && w.weightKg > 0) {
      latest = w.weightKg;
    }
  }
  return latest;
}

/**
 * Exercise-type aware strength progression:
 * - weighted: Epley 1RM for working sets of 1-10 reps only (more reps -> best set, no fake 1RM); dumbbell marked per hand
 * - bodyweight: best reps
 * - bodyweight_weighted: added weight + total load (body weight at date + added) for 1-10 rep 1RM
 * - assisted: lowest assistance magnitude
 * - timed: best time (s)
 */
export function computeStrengthProgressSummary(input: {
  sessions: ReadonlyArray<ProgressSessionInput>;
  sets: ReadonlyArray<ProgressSetInput>;
  exerciseMetaById: Readonly<
    Record<
      string,
      { name: string; primaryMuscle: string; equipment?: string; setType?: WorkoutSetType }
    >
  >;
  weightEntries?: ReadonlyArray<{ day: string; weightKg: number }>;
  fallbackBodyWeightKg?: number;
  range: ProgressRangeKey;
  referenceDay: string;
}): StrengthProgressSummary {
  const days = progressRangeDays(input.range);
  const cutoff = days ? addDaysIso(input.referenceDay, -(days - 1)) : null;
  const sortedWeights = [...(input.weightEntries ?? [])].sort((a, b) => a.day.localeCompare(b.day));
  const fallbackBw =
    input.fallbackBodyWeightKg && input.fallbackBodyWeightKg > 0 ? input.fallbackBodyWeightKg : 70;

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
      setType: WorkoutSetType;
      isDumbbell: boolean;
      sets: Array<{ day: string; weightKg: number; reps: number; durationSec?: number }>;
    }
  >();

  for (const s of input.sets) {
    if (s.isWarmup || !s.exerciseId || !s.sessionId) continue;
    const day = sessionDayById.get(s.sessionId);
    if (!day || !Number.isFinite(s.reps) || s.reps <= 0) continue;
    const meta = input.exerciseMetaById[s.exerciseId];
    const name = meta?.name ?? s.exerciseId;
    const setType = s.setType ?? meta?.setType ?? 'weighted';
    const isDumbbell = (meta?.equipment ?? '').toLowerCase().includes('dumbbell');
    const bucket = byExercise.get(s.exerciseId) ?? { name, setType, isDumbbell, sets: [] };
    bucket.sets.push({
      day,
      weightKg: Number.isFinite(s.weightKg) ? s.weightKg : 0,
      reps: s.reps,
      durationSec: s.durationSec,
    });
    byExercise.set(s.exerciseId, bucket);
  }

  const exercises: ExerciseStrengthTrend[] = [];
  for (const [exerciseId, { name, setType, isDumbbell, sets }] of byExercise.entries()) {
    const perHand = isDumbbell ? ' (per hand)' : '';
    const dayMap = new Map<
      string,
      {
        metricValue: number;
        estimated1RmKg: number | null;
        bestWeightKg: number;
        bestReps: number;
        totalLoadKg?: number;
        durationSec?: number;
      }
    >();

    for (const s of sets) {
      if (setType === 'timed') {
        const dur = s.durationSec ?? s.reps;
        const prev = dayMap.get(s.day);
        if (!prev || dur > prev.metricValue) {
          dayMap.set(s.day, {
            metricValue: dur,
            estimated1RmKg: null,
            bestWeightKg: 0,
            bestReps: s.reps,
            durationSec: dur,
          });
        }
        continue;
      }
      if (setType === 'bodyweight') {
        const prev = dayMap.get(s.day);
        if (!prev || s.reps > prev.metricValue) {
          dayMap.set(s.day, {
            metricValue: s.reps,
            estimated1RmKg: null,
            bestWeightKg: 0,
            bestReps: s.reps,
          });
        }
        continue;
      }
      if (setType === 'assisted') {
        const assistMag = Math.abs(s.weightKg);
        const prev = dayMap.get(s.day);
        if (!prev || assistMag < prev.metricValue) {
          dayMap.set(s.day, {
            metricValue: assistMag,
            estimated1RmKg: null,
            bestWeightKg: -assistMag,
            bestReps: s.reps,
          });
        }
        continue;
      }

      // weighted or bodyweight_weighted
      const isBwWeighted = setType === 'bodyweight_weighted';
      const bwAtDate = isBwWeighted ? lookupBodyWeightOnDay(sortedWeights, s.day, fallbackBw) : 0;
      const loadFor1Rm = isBwWeighted ? bwAtDate + s.weightKg : s.weightKg;
      const strict1Rm = computeEpley1RmStrictKg(loadFor1Rm, s.reps);
      const metric = strict1Rm ?? loadFor1Rm;
      const prev = dayMap.get(s.day);
      if (
        !prev ||
        (strict1Rm !== null && (prev.estimated1RmKg === null || strict1Rm > prev.estimated1RmKg)) ||
        (strict1Rm === null && prev.estimated1RmKg === null && metric > prev.metricValue)
      ) {
        dayMap.set(s.day, {
          metricValue: metric,
          estimated1RmKg: strict1Rm,
          bestWeightKg: Math.round(s.weightKg * 10) / 10,
          bestReps: s.reps,
          totalLoadKg: isBwWeighted ? Math.round(loadFor1Rm * 10) / 10 : undefined,
        });
      }
    }

    const points = Array.from(dayMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([day, val]) => ({ day, label: shortDayLabel(day), ...val }));
    if (points.length === 0) continue;

    const latest = points[points.length - 1]!;
    let latestMetricLabel = '';
    let bestSetLabel = '';
    if (setType === 'timed') {
      const bestDur = Math.max(...points.map((p) => p.durationSec ?? p.metricValue));
      latestMetricLabel = `Best time: ${bestDur}s`;
      bestSetLabel = `${bestDur}s hold`;
    } else if (setType === 'bodyweight') {
      const bestReps = Math.max(...points.map((p) => p.bestReps));
      latestMetricLabel = `Best reps: ${bestReps}`;
      bestSetLabel = `BW × ${bestReps}`;
    } else if (setType === 'assisted') {
      const lowestAssist = Math.min(...points.map((p) => Math.abs(p.bestWeightKg)));
      latestMetricLabel = `Lowest assistance: ${lowestAssist} kg`;
      bestSetLabel = `-${lowestAssist} kg × ${latest.bestReps}`;
    } else if (setType === 'bodyweight_weighted') {
      const totalStr = latest.totalLoadKg ? ` (total ${latest.totalLoadKg} kg)` : '';
      latestMetricLabel =
        latest.estimated1RmKg !== null
          ? `Est. 1RM (total load): ${latest.estimated1RmKg} kg`
          : `Added ${latest.bestWeightKg} kg${totalStr} × ${latest.bestReps}`;
      bestSetLabel = `+${latest.bestWeightKg} kg${totalStr} × ${latest.bestReps}`;
    } else {
      latestMetricLabel =
        latest.estimated1RmKg !== null
          ? `Est. 1RM: ${latest.estimated1RmKg} kg${perHand}`
          : `Best set: ${latest.bestWeightKg} kg × ${latest.bestReps}${perHand}`;
      bestSetLabel = `${latest.bestWeightKg} kg × ${latest.bestReps}${perHand}`;
    }

    const prs =
      setType === 'weighted' || setType === 'bodyweight_weighted'
        ? computePersonalRecords(
            sets.map((s) => ({
              weightKg:
                setType === 'bodyweight_weighted'
                  ? lookupBodyWeightOnDay(sortedWeights, s.day, fallbackBw) + s.weightKg
                  : s.weightKg,
              reps: s.reps,
            })),
          )
        : null;

    exercises.push({
      exerciseId,
      exerciseName: name,
      setType,
      isDumbbell,
      points,
      latestMetricLabel,
      latest1RmKg: latest.estimated1RmKg,
      bestSetLabel,
      bestSetWeightKg: latest.bestWeightKg,
      bestSetReps: latest.bestReps,
      prs,
    });
  }

  exercises.sort(
    (a, b) => b.points.length - a.points.length || (b.latest1RmKg ?? 0) - (a.latest1RmKg ?? 0),
  );

  const topRecords = exercises.slice(0, 6).map((e) => ({
    exerciseId: e.exerciseId,
    exerciseName: e.exerciseName,
    setType: e.setType,
    isDumbbell: e.isDumbbell,
    label: e.bestSetLabel,
    estimated1RmKg: e.latest1RmKg,
    bestWeightKg: e.bestSetWeightKg,
    bestRepsAtBestWeight: e.bestSetReps,
  }));

  return { exercises, topRecords };
}

export interface NutritionProgressSummary {
  hidden: boolean;
  finishedDaysCount7d: number;
  finishedDaysCount30d: number;
  avg7d: {
    daysLogged: number;
    avgCalories: number | null;
    avgProteinG: number | null;
  };
  avg30d: {
    daysLogged: number;
    avgCalories: number | null;
    avgProteinG: number | null;
    daysWithinCalorieTarget: number;
    calorieAdherencePct: number | null;
    daysMeetingProteinTarget: number;
    proteinAdherencePct: number | null;
  };
}

/**
 * Computes nutrition averages and adherence strictly from FINISHED days:
 * - Needs >= 3 finished days to display averages
 * - Calorie adherence: share of finished days within 90-110% of calorie target
 * - Protein adherence: share of finished days at or above 90% of protein target
 */
export function computeNutritionProgressSummary(input: {
  foodLogs: ReadonlyArray<{ day: string; calories: number; protein: number }>;
  finishedDays: ReadonlyArray<string>;
  calorieTarget: number | null;
  proteinTargetG: number | null;
  referenceDay: string;
  hidden: boolean;
}): NutritionProgressSummary {
  if (input.hidden) {
    return {
      hidden: true,
      finishedDaysCount7d: 0,
      finishedDaysCount30d: 0,
      avg7d: { daysLogged: 0, avgCalories: null, avgProteinG: null },
      avg30d: {
        daysLogged: 0,
        avgCalories: null,
        avgProteinG: null,
        daysWithinCalorieTarget: 0,
        calorieAdherencePct: null,
        daysMeetingProteinTarget: 0,
        proteinAdherencePct: null,
      },
    };
  }

  const finishedSet = new Set(input.finishedDays.map((d) => d.slice(0, 10)));
  const itemsByDay = new Map<string, Array<{ calories: number; protein: number }>>();
  for (const row of input.foodLogs) {
    const clean = row.day.slice(0, 10);
    if (clean > input.referenceDay || !finishedSet.has(clean)) continue;
    if (!Number.isFinite(row.calories) || row.calories < 0) continue;
    const arr = itemsByDay.get(clean) ?? [];
    arr.push({
      calories: row.calories,
      protein: Number.isFinite(row.protein) ? Math.max(0, row.protein) : 0,
    });
    itemsByDay.set(clean, arr);
  }

  const dailyTotals = Array.from(itemsByDay.entries()).map(([day, items]) => {
    const total = sumNutrition(items);
    return { day, calories: total.calories, protein: total.protein };
  });

  const cutoff7 = addDaysIso(input.referenceDay, -6);
  const cutoff30 = addDaysIso(input.referenceDay, -29);
  const days7 = dailyTotals.filter((v) => v.day >= cutoff7 && v.day <= input.referenceDay);
  const days30 = dailyTotals.filter((v) => v.day >= cutoff30 && v.day <= input.referenceDay);

  const avg7d = {
    daysLogged: days7.length,
    avgCalories:
      days7.length >= 3
        ? Math.round(days7.reduce((s, v) => s + v.calories, 0) / days7.length)
        : null,
    avgProteinG:
      days7.length >= 3
        ? Math.round(days7.reduce((s, v) => s + v.protein, 0) / days7.length)
        : null,
  };

  let daysWithinCalorieTarget = 0;
  let calorieAdherencePct: number | null = null;
  if (days30.length >= 3 && input.calorieTarget && input.calorieTarget > 0) {
    const lo = input.calorieTarget * 0.9;
    const hi = input.calorieTarget * 1.1;
    daysWithinCalorieTarget = days30.filter((v) => v.calories >= lo && v.calories <= hi).length;
    calorieAdherencePct = Math.round((daysWithinCalorieTarget / days30.length) * 100);
  }

  let daysMeetingProteinTarget = 0;
  let proteinAdherencePct: number | null = null;
  if (days30.length >= 3 && input.proteinTargetG && input.proteinTargetG > 0) {
    const minP = input.proteinTargetG * 0.9;
    daysMeetingProteinTarget = days30.filter((v) => v.protein >= minP).length;
    proteinAdherencePct = Math.round((daysMeetingProteinTarget / days30.length) * 100);
  }

  return {
    hidden: false,
    finishedDaysCount7d: days7.length,
    finishedDaysCount30d: days30.length,
    avg7d,
    avg30d: {
      daysLogged: days30.length,
      avgCalories:
        days30.length >= 3
          ? Math.round(days30.reduce((s, v) => s + v.calories, 0) / days30.length)
          : null,
      avgProteinG:
        days30.length >= 3
          ? Math.round(days30.reduce((s, v) => s + v.protein, 0) / days30.length)
          : null,
      daysWithinCalorieTarget,
      calorieAdherencePct,
      daysMeetingProteinTarget,
      proteinAdherencePct,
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
