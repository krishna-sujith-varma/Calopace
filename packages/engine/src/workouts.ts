/**
 * Deterministic Workout Split, Workout Builder, Progression Guardrails, Recovery & Volume Engine.
 *
 * Ported from seed/original/engine.ts and expanded for Batch 3B.
 * Every new training rule is flagged [NEEDS TRAINER REVIEW] in docs/TRAINER_REVIEW.md.
 * Pure functions. No network calls or PII.
 */

import {
  calculateTargets,
  screen,
  type Goal,
  type PlanTargets,
  type ScreenResult,
  type UserProfile,
} from './engine';
import type { HelplineResource } from './helplines';

export type TrainingLevel = 'beginner' | 'intermediate' | 'advanced';
export type ExerciseLevel = 'beginner' | 'intermediate' | 'expert';
export type ExerciseMechanic = 'compound' | 'isolation';
export type Injury = NonNullable<UserProfile['injuries']>[number];
export type WorkoutSplitId = 'full_body' | 'upper_lower' | 'ppl' | 'bro' | 'ppl_ul' | 'custom';

export const EXPERIENCE_DESCRIPTIONS: Record<TrainingLevel, string> = {
  beginner: 'New to structured lifting or under 6 months consistent.',
  intermediate: '6+ months consistent training and comfortable with main compound lifts.',
  advanced: '2+ years structured programming with steady progressive overload.',
};

/** Weekly hard-set targets per muscle group [NEEDS TRAINER REVIEW]. */
export const WEEKLY_SET_TARGETS: Record<TrainingLevel, { min: number; max: number }> = {
  beginner: { min: 6, max: 10 },
  intermediate: { min: 10, max: 16 },
  advanced: { min: 12, max: 20 },
};

export interface WorkoutProfile extends UserProfile {
  level?: TrainingLevel;
  equipment?: string[];
  sessionMinutes?: number;
  selectedSplit?: WorkoutSplitId;
}

/** Fields matching the public-domain free-exercise-db dataset. */
export interface Exercise {
  id: string;
  name: string;
  level: ExerciseLevel;
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  mechanic: ExerciseMechanic | null;
  category: string;
}

export interface PrescribedExercise {
  exerciseId: string;
  name: string;
  sets: number;
  repLo: number;
  repHi: number;
  restSec: number;
  mechanic: ExerciseMechanic;
  primaryMuscle: string;
}

export interface WorkoutDay {
  name: string;
  exercises: PrescribedExercise[];
}

export interface WeightPoint {
  date: string; // ISO date (YYYY-MM-DD)
  kg: number;
}

export interface BuiltPlan {
  safety: ScreenResult;
  targets: PlanTargets | null;
  workouts: WorkoutDay[];
}

export interface SplitOptionSummary {
  id: WorkoutSplitId;
  label: string;
  shortDesc: string;
  reason: string;
  tradeOff: string;
  dayTemplates: string[];
}

export interface SplitRecommendationResult {
  recommended: WorkoutSplitId;
  alternatives: WorkoutSplitId[];
  reason: string;
  tradeOffs: string[];
  options: SplitOptionSummary[];
}

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

interface Slot {
  muscle: string;
  compound: boolean;
}

const S = (muscle: string, compound: boolean): Slot => ({ muscle, compound });

const TEMPLATES: Record<string, Slot[]> = {
  fullA: [
    S('quadriceps', true),
    S('chest', true),
    S('lats', true),
    S('hamstrings', false),
    S('shoulders', false),
    S('abdominals', false),
  ],
  fullB: [
    S('hamstrings', true),
    S('shoulders', true),
    S('middle back', true),
    S('chest', false),
    S('quadriceps', false),
    S('abdominals', false),
  ],
  upper: [
    S('chest', true),
    S('lats', true),
    S('shoulders', true),
    S('middle back', true),
    S('biceps', false),
    S('triceps', false),
  ],
  lower: [
    S('quadriceps', true),
    S('hamstrings', true),
    S('glutes', true),
    S('calves', false),
    S('abdominals', false),
  ],
  push: [
    S('chest', true),
    S('shoulders', true),
    S('chest', false),
    S('shoulders', false),
    S('triceps', false),
  ],
  pull: [
    S('lats', true),
    S('middle back', true),
    S('biceps', false),
    S('traps', false),
    S('biceps', false),
  ],
  legs: [
    S('quadriceps', true),
    S('hamstrings', true),
    S('glutes', true),
    S('calves', false),
    S('abdominals', false),
  ],
  bro_chest: [S('chest', true), S('chest', true), S('chest', false), S('abdominals', false)],
  bro_back: [S('lats', true), S('middle back', true), S('traps', false), S('middle back', false)],
  bro_shoulders: [
    S('shoulders', true),
    S('shoulders', false),
    S('traps', false),
    S('abdominals', false),
  ],
  bro_arms: [S('biceps', false), S('triceps', false), S('biceps', false), S('triceps', false)],
  bro_legs: [S('quadriceps', true), S('hamstrings', true), S('glutes', true), S('calves', false)],
};

/** Maps a chosen split identifier + training day count into weekly template names. */
export function splitTemplatesFor(splitId: WorkoutSplitId, days: number): string[] {
  const safeDays = Number.isFinite(days) ? days : 0;
  const d = clamp(Math.round(safeDays), 0, 7);
  if (d === 0) return [];

  if (splitId === 'full_body') {
    return Array.from({ length: d }, (_, idx) => (idx % 2 === 0 ? 'fullA' : 'fullB'));
  }
  if (splitId === 'upper_lower') {
    return Array.from({ length: d }, (_, idx) => (idx % 2 === 0 ? 'upper' : 'lower'));
  }
  if (splitId === 'ppl') {
    const cycle = ['push', 'pull', 'legs'];
    return Array.from({ length: d }, (_, idx) => cycle[idx % 3]!);
  }
  if (splitId === 'ppl_ul') {
    const cycle = ['push', 'pull', 'legs', 'upper', 'lower', 'fullA', 'fullB'];
    return cycle.slice(0, d);
  }
  if (splitId === 'custom') {
    const cycle = ['push', 'pull', 'legs', 'upper', 'lower', 'fullA', 'fullB'];
    return cycle.slice(0, d);
  }
  // 'bro' split: Chest, Back, Shoulders, Arms, Legs (5 days; pads full/upper if >5 or slices if <5)
  const broCycle = [
    'bro_chest',
    'bro_back',
    'bro_shoulders',
    'bro_arms',
    'bro_legs',
    'fullA',
    'fullB',
  ];
  return broCycle.slice(0, d);
}

/**
 * Recommends an optimal weekly split based on days/week, session duration, experience, and goal,
 * while surfacing all split options and explicit trade-offs so the user can choose freely.
 * [NEEDS TRAINER REVIEW]
 */
export function recommendSplit(
  days: number,
  sessionMinutes: number,
  experience: TrainingLevel,
  goal: Goal,
): SplitRecommendationResult {
  const safeDays = clamp(Math.round(Number.isFinite(days) ? days : 3), 1, 7);
  const safeMinutes = clamp(
    Math.round(Number.isFinite(sessionMinutes) ? sessionMinutes : 60),
    15,
    180,
  );
  const isShortSession = safeMinutes < 40;

  let recommended: WorkoutSplitId = 'full_body';
  let alternatives: WorkoutSplitId[] = ['upper_lower'];
  let reason = '';

  if (safeDays <= 2) {
    recommended = 'full_body';
    alternatives = ['upper_lower'];
    reason = `At ${safeDays} day${safeDays === 1 ? '' : 's'}/week, Full Body hits every major muscle each session for optimal ${goal.replace('_', ' ')} stimulus.`;
  } else if (isShortSession) {
    if (safeDays >= 4) {
      recommended = 'upper_lower';
      alternatives = ['full_body'];
      reason = `With ${safeMinutes}-minute sessions (< 40 min), Upper/Lower keeps each workout focused and finishes on time.`;
    } else {
      recommended = 'full_body';
      alternatives = ['upper_lower'];
      reason = `With ${safeMinutes}-minute sessions (< 40 min) at ${safeDays} days/week, Full Body delivers high efficiency with concise compound pairings.`;
    }
  } else if (safeDays === 3) {
    if (experience === 'beginner') {
      recommended = 'full_body';
      alternatives = ['upper_lower', 'ppl'];
      reason =
        'Beginners on 3 days/week progress fastest on Full Body because each pattern is practiced 3× weekly.';
    } else {
      recommended = 'ppl';
      alternatives = ['full_body', 'upper_lower'];
      reason = `For ${experience} lifters training 3 days/week (${safeMinutes} min), Push/Pull/Legs provides focused per-muscle volume.`;
    }
  } else if (safeDays === 4) {
    recommended = 'upper_lower';
    alternatives = experience === 'beginner' ? ['full_body', 'ppl'] : ['ppl', 'full_body'];
    reason =
      'At 4 days/week, Upper/Lower hits every muscle twice weekly with balanced 48+ hour recovery windows.';
  } else if (safeDays === 5) {
    if (experience === 'beginner') {
      recommended = 'upper_lower';
      alternatives = ['ppl_ul', 'full_body'];
      reason =
        'For beginners training 5 days/week, rotating Upper/Lower prevents excessive single-session soreness while avoiding once-a-week bro splits.';
    } else {
      recommended = 'ppl_ul';
      alternatives = ['bro', 'upper_lower', 'ppl'];
      reason =
        'At 5 days/week for intermediate/advanced lifters, Push/Pull/Legs + Upper/Lower hits every muscle twice weekly without wasting volume.';
    }
  } else {
    // 6+ days
    if (experience === 'beginner') {
      recommended = 'upper_lower';
      alternatives = ['ppl', 'full_body'];
      reason =
        'At 6+ days/week as a beginner, a rotating Upper/Lower cadence manages joint fatigue better than high-volume specialization splits.';
    } else {
      recommended = 'ppl';
      alternatives = ['ppl_ul', 'upper_lower', 'bro'];
      reason =
        'At 6 days/week, Push/Pull/Legs ×2 pairs natural recovery spacing with 2× weekly muscle frequency.';
    }
  }

  const broTradeOff = [
    'Bro split trains each muscle once a week.',
    'Bro split works best with 60+ minutes.',
    ...(experience === 'beginner'
      ? [
          'Beginners progress faster hitting each muscle 2–3×/week rather than a single weekly bro day.',
        ]
      : []),
  ].join(' ');

  const options: SplitOptionSummary[] = [
    {
      id: 'full_body',
      label: 'Full Body',
      shortDesc: 'Train upper & lower compounds every session',
      reason:
        'High weekly practice frequency (2–3×/muscle) with resilient scheduling if a day is missed.',
      tradeOff:
        safeDays >= 5
          ? 'Recovery between identical heavy compounds gets tight if lifting 5+ days/week.'
          : 'Slightly fewer isolation sets per single muscle in one sitting.',
      dayTemplates: splitTemplatesFor('full_body', safeDays),
    },
    {
      id: 'upper_lower',
      label: 'Upper / Lower',
      shortDesc: 'Alternate upper-body and lower-body days',
      reason: 'Ideal 2×/week muscle frequency with natural 48-hour recovery gaps.',
      tradeOff:
        safeDays <= 2
          ? 'At 2 days/week each muscle only gets hit once weekly.'
          : 'Upper days can feel dense if trying to cram arms, back, chest, and shoulders into < 40 min.',
      dayTemplates: splitTemplatesFor('upper_lower', safeDays),
    },
    {
      id: 'ppl',
      label: 'Push / Pull / Legs',
      shortDesc: 'Group chest/shoulders/triceps, back/biceps, and legs',
      reason: 'Zero overlapping fatigue between pushing, pulling, and lower-body sessions.',
      tradeOff:
        safeDays === 3
          ? 'At 3 days/week each muscle is trained only once weekly.'
          : 'Best with 45–60+ minutes on heavy Push and Pull sessions.',
      dayTemplates: splitTemplatesFor('ppl', safeDays),
    },
    {
      id: 'ppl_ul',
      label: 'PPL + Upper/Lower',
      shortDesc: '5-day hybrid balancing specialization and frequency',
      reason: 'Hits every major muscle group twice across a 5-day training week.',
      tradeOff: 'Requires 5 consistent training days and 50–75 minute sessions for peak recovery.',
      dayTemplates: splitTemplatesFor('ppl_ul', Math.max(safeDays, 5)),
    },
    {
      id: 'bro',
      label: 'Bro Split (Body-Part)',
      shortDesc: 'Dedicated Chest, Back, Shoulders, Arms, Legs days (5 days)',
      reason: 'Maximum focused pump and isolation detail on one muscle area per workout.',
      tradeOff: broTradeOff,
      dayTemplates: splitTemplatesFor('bro', 5),
    },
    {
      id: 'custom',
      label: 'Custom Split',
      shortDesc: 'Mix any workout types freely each session',
      reason: 'Flexible schedule when combining Push, Pull, Legs, Cardio, HIIT, or Mobility.',
      tradeOff: 'You choose the order and weekly muscle balance yourself.',
      dayTemplates: splitTemplatesFor('custom', safeDays),
    },
  ];

  const chosenTradeOffs: string[] = [];
  const recMeta = options.find((o) => o.id === recommended);
  if (recMeta) chosenTradeOffs.push(recMeta.tradeOff);
  if (alternatives.includes('bro') || experience === 'beginner') {
    chosenTradeOffs.push(
      'Bro split trains each muscle once a week, and bro split works best with 60+ minutes.',
    );
  }

  return {
    recommended,
    alternatives,
    reason,
    tradeOffs: Array.from(new Set(chosenTradeOffs)),
    options,
  };
}

/**
 * Selects the weekly workout template split for a given training frequency and experience level.
 * Optionally honors an explicit user-selected WorkoutSplitId.
 */
export function splitFor(
  days: number,
  level: TrainingLevel,
  selectedSplit?: WorkoutSplitId,
): string[] {
  const safeDays = Number.isFinite(days) ? days : 0;
  const d = clamp(Math.round(safeDays), 0, 6);
  if (d === 0) return [];
  if (selectedSplit) {
    return splitTemplatesFor(selectedSplit, d);
  }
  if (d <= 2) return ['fullA', 'fullB'].slice(0, d);
  if (d === 3) {
    return level === 'beginner' ? ['fullA', 'fullB', 'fullA'] : ['push', 'pull', 'legs'];
  }
  if (d === 4) return ['upper', 'lower', 'upper', 'lower'];
  if (d === 5) return ['push', 'pull', 'legs', 'upper', 'lower'];
  return ['push', 'pull', 'legs', 'push', 'pull', 'legs'];
}

export const INJURY_BLOCK: Record<Injury, (e: Exercise) => boolean> = {
  back: (e) =>
    [...e.primaryMuscles, ...e.secondaryMuscles].includes('lower back') ||
    /deadlift|good morning|bent over/i.test(e.name),
  shoulder: (e) => /overhead|military|behind the neck|upright row|snatch/i.test(e.name),
  knee: (e) => /jump|lunge|plyo|pistol|box squat|hack/i.test(e.name),
  wrist: (e) => /wrist|handstand|front squat|clean\b/i.test(e.name),
  ankle: (e) => /jump|plyo|calf|hop|sprint/i.test(e.name),
};

/** Returns evidence-based rest duration in seconds by exercise mechanic and demand [NEEDS TRAINER REVIEW]. */
export function restTimeForExercise(
  exercise: Pick<Exercise, 'mechanic' | 'equipment' | 'primaryMuscles'>,
): number {
  const isCompound = exercise.mechanic === 'compound';
  if (isCompound) {
    const isHeavyLowerOrBarbell =
      exercise.equipment === 'barbell' ||
      exercise.primaryMuscles.some((m) => ['quadriceps', 'hamstrings', 'glutes'].includes(m));
    return isHeavyLowerOrBarbell ? 150 : 120;
  }
  const isSmallCoreOrCalf = exercise.primaryMuscles.some((m) =>
    ['abdominals', 'calves'].includes(m),
  );
  return isSmallCoreOrCalf ? 60 : 75;
}

function prescription(
  goal: Goal,
  level: TrainingLevel,
  exercise: Exercise,
): { sets: number; repLo: number; repHi: number; restSec: number } {
  const compound = exercise.mechanic === 'compound';
  const sets = level === 'beginner' ? 3 : compound ? 4 : 3;
  const isMuscleGain = goal === 'muscle_gain';
  const restSec = restTimeForExercise(exercise);

  if (compound) {
    return {
      sets,
      repLo: isMuscleGain ? 6 : 8,
      repHi: isMuscleGain ? 10 : 12,
      restSec,
    };
  }
  return {
    sets: 3,
    repLo: isMuscleGain ? 10 : 12,
    repHi: 15,
    restSec,
  };
}

const ALLOWED_LEVELS: Record<TrainingLevel, ExerciseLevel[]> = {
  beginner: ['beginner'],
  intermediate: ['beginner', 'intermediate'],
  advanced: ['beginner', 'intermediate', 'expert'],
};

/**
 * Deterministically builds a weekly workout schedule filtered by equipment, level, split choice,
 * session length, and injuries. Keeps exercises consistent across 4-week mesocycle blocks.
 */
export function buildWorkouts(
  profile: WorkoutProfile,
  library: Exercise[],
  weekIndex = 0,
): WorkoutDay[] {
  const level: TrainingLevel = profile.level ?? 'beginner';
  const equipment = profile.equipment ?? [];
  const sessionMinutes = Number.isFinite(profile.sessionMinutes) ? profile.sessionMinutes! : 60;
  const trainingDays = profile.trainingDaysPerWeek ?? 3;
  const injuries = profile.injuries ?? [];

  const allowedEquip = new Set(['body only', ...equipment.map((e) => e.toLowerCase())]);
  const allowedLevels = ALLOWED_LEVELS[level];
  const safeWeek = Number.isFinite(weekIndex) && weekIndex >= 0 ? weekIndex : 0;
  const block = Math.floor(safeWeek / 4);
  const maxSlots = clamp(Math.floor(sessionMinutes / 9), 4, 8);

  return splitFor(trainingDays, level, profile.selectedSplit).map((tpl, dayIdx) => {
    const used = new Set<string>();
    const exercises: PrescribedExercise[] = [];
    const templateSlots = TEMPLATES[tpl] ?? [];

    for (const slot of templateSlots.slice(0, maxSlots)) {
      let cands = library.filter(
        (e) =>
          (e.category === 'strength' || e.category === 'powerlifting') &&
          e.primaryMuscles.includes(slot.muscle) &&
          allowedLevels.includes(e.level) &&
          allowedEquip.has((e.equipment ?? 'body only').toLowerCase()) &&
          !used.has(e.id) &&
          !injuries.some((inj) => INJURY_BLOCK[inj](e)),
      );
      const preferred = cands.filter((e) => (e.mechanic === 'compound') === slot.compound);
      if (preferred.length > 0) cands = preferred;
      if (cands.length === 0) continue;

      cands.sort((a, b) => a.id.localeCompare(b.id));
      const ex = cands[(block + dayIdx) % cands.length];
      if (!ex) continue;

      used.add(ex.id);
      exercises.push({
        exerciseId: ex.id,
        name: ex.name,
        mechanic: ex.mechanic === 'compound' ? 'compound' : 'isolation',
        primaryMuscle: ex.primaryMuscles[0] ?? slot.muscle,
        ...prescription(profile.goal, level, ex),
      });
    }

    return { name: `Day ${dayIdx + 1} — ${tpl.replace('bro_', 'bro ')}`, exercises };
  });
}

export interface MuscleVolumeProgress {
  muscle: string;
  sets: number;
  targetMin: number;
  targetMax: number;
  fillRatio: number;
  status: 'below' | 'optimal' | 'high';
}

/**
 * Computes weekly completed sets per primary muscle against beginner (6-10),
 * intermediate (10-16), or advanced (12-20) targets. [NEEDS TRAINER REVIEW]
 */
export function computeWeeklyMuscleVolume(
  weeklySets: ReadonlyArray<{ exerciseId: string }>,
  library: ReadonlyArray<Pick<Exercise, 'id' | 'primaryMuscles'>>,
  level: TrainingLevel,
): MuscleVolumeProgress[] {
  const { min: targetMin, max: targetMax } = WEEKLY_SET_TARGETS[level];
  const exerciseMap = new Map(library.map((e) => [e.id, e]));
  const counts = new Map<string, number>();

  for (const s of weeklySets) {
    const ex = exerciseMap.get(s.exerciseId);
    const primary = ex?.primaryMuscles[0];
    if (!primary) continue;
    counts.set(primary, (counts.get(primary) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([muscle, sets]) => ({
      muscle,
      sets,
      targetMin,
      targetMax,
      fillRatio: clamp(sets / targetMax, 0, 1),
      status: sets < targetMin ? 'below' : sets <= targetMax ? 'optimal' : 'high',
    }));
}

export interface WarmupSetSuggestion {
  setNumber: number;
  weightKg: number;
  reps: number;
  label: string;
}

const roundToHalfPlate = (weightKg: number): number =>
  Math.max(2.5, Math.round(weightKg / 2.5) * 2.5);

/**
 * Generates ramp warm-up sets for the first compound lift of a session. [NEEDS TRAINER REVIEW]
 */
export function buildWarmupSets(
  workingWeightKg: number,
  isFirstCompound: boolean,
): WarmupSetSuggestion[] {
  if (!isFirstCompound || !Number.isFinite(workingWeightKg) || workingWeightKg <= 0) {
    return [];
  }
  if (workingWeightKg <= 20) {
    return [
      {
        setNumber: 1,
        weightKg: Math.max(5, Math.round((workingWeightKg * 0.5) / 2.5) * 2.5),
        reps: 8,
        label: 'Light mobility & pattern primer',
      },
    ];
  }
  return [
    {
      setNumber: 1,
      weightKg: roundToHalfPlate(workingWeightKg * 0.5),
      reps: 8,
      label: 'Warm-up 50%',
    },
    {
      setNumber: 2,
      weightKg: roundToHalfPlate(workingWeightKg * 0.7),
      reps: 5,
      label: 'Warm-up 70%',
    },
    {
      setNumber: 3,
      weightKg: roundToHalfPlate(workingWeightKg * 0.85),
      reps: 2,
      label: 'Primer 85%',
    },
  ];
}

export interface RecoveryCheckResult {
  canTrainWithoutWarning: boolean;
  blockedMuscles: Array<{ muscle: string; hoursAgo: number; hoursRemaining: number }>;
  message: string | null;
}

/**
 * Enforces the 48-hour recovery rule before repeating the same primary muscle group. [NEEDS TRAINER REVIEW]
 */
export function check48HourRecovery(
  targetMuscles: ReadonlyArray<string>,
  recentSessions: ReadonlyArray<{ muscle: string; trainedAtIso: string }>,
  nowIso: string = new Date().toISOString(),
): RecoveryCheckResult {
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(nowMs)) {
    return { canTrainWithoutWarning: true, blockedMuscles: [], message: null };
  }

  const targetSet = new Set(targetMuscles.map((m) => m.toLowerCase()));
  const blockedMap = new Map<
    string,
    { muscle: string; hoursAgo: number; hoursRemaining: number }
  >();

  for (const item of recentSessions) {
    const muscle = item.muscle.toLowerCase();
    if (!targetSet.has(muscle)) continue;
    const ms = Date.parse(item.trainedAtIso);
    if (!Number.isFinite(ms)) continue;
    const diffHours = (nowMs - ms) / 3_600_000;
    if (diffHours >= 0 && diffHours < 48) {
      const existing = blockedMap.get(muscle);
      const hoursAgo = Math.round(diffHours * 10) / 10;
      const hoursRemaining = Math.max(0.5, Math.round((48 - diffHours) * 10) / 10);
      if (!existing || hoursAgo < existing.hoursAgo) {
        blockedMap.set(muscle, { muscle, hoursAgo, hoursRemaining });
      }
    }
  }

  const blockedMuscles = Array.from(blockedMap.values());
  if (blockedMuscles.length === 0) {
    return { canTrainWithoutWarning: true, blockedMuscles: [], message: null };
  }

  const top = blockedMuscles[0]!;
  return {
    canTrainWithoutWarning: false,
    blockedMuscles,
    message: `48h recovery notice: ${top.muscle} was trained ${top.hoursAgo}h ago. Wait ${top.hoursRemaining}h or swap to a fresh muscle group.`,
  };
}

export interface RescheduleResult {
  recommendedDayIndex: number;
  dayName: string;
  skippedMissedIndices: number[];
  reason: string;
}

/**
 * Sensibly picks today's session when an earlier split day was missed without violating 48h recovery.
 * [NEEDS TRAINER REVIEW]
 */
export function rescheduleMissedDay(
  plannedDays: ReadonlyArray<WorkoutDay>,
  completedDayIndices: ReadonlyArray<number>,
  recentlyTrainedMuscles48h: ReadonlyArray<string>,
  scheduledTodayIndex: number,
): RescheduleResult | null {
  if (plannedDays.length === 0) return null;
  const completed = new Set(completedDayIndices);
  const recentSet = new Set(recentlyTrainedMuscles48h.map((m) => m.toLowerCase()));

  const pendingIndices = plannedDays.map((_, idx) => idx).filter((idx) => !completed.has(idx));

  if (pendingIndices.length === 0) {
    return {
      recommendedDayIndex: scheduledTodayIndex % plannedDays.length,
      dayName: plannedDays[scheduledTodayIndex % plannedDays.length]!.name,
      skippedMissedIndices: [],
      reason: 'All planned sessions for this week are complete.',
    };
  }

  const nonConflicting = pendingIndices.filter((idx) => {
    const day = plannedDays[idx]!;
    return !day.exercises.some((ex) => recentSet.has(ex.primaryMuscle.toLowerCase()));
  });

  if (nonConflicting.length > 0) {
    const chosen = nonConflicting[0]!;
    const skippedMissedIndices = pendingIndices.filter((idx) => idx < chosen);
    const isCatchup = chosen < scheduledTodayIndex;
    return {
      recommendedDayIndex: chosen,
      dayName: plannedDays[chosen]!.name,
      skippedMissedIndices,
      reason: isCatchup
        ? `Rescheduled missed "${plannedDays[chosen]!.name}" into today since target muscles are rested (48h+ clear).`
        : skippedMissedIndices.length > 0
          ? `Skipped overlapping day(s) under 48h recovery and shifted to "${plannedDays[chosen]!.name}".`
          : `Proceeding with scheduled "${plannedDays[chosen]!.name}".`,
    };
  }

  const fallbackIdx = pendingIndices[0]!;
  return {
    recommendedDayIndex: fallbackIdx,
    dayName: plannedDays[fallbackIdx]!.name,
    skippedMissedIndices: [],
    reason: `All remaining split days overlap muscles trained in the last 48h — use lighter sets on "${plannedDays[fallbackIdx]!.name}" or take a rest day.`,
  };
}

export interface DeloadSuggestion {
  shouldDeload: boolean;
  reason: string | null;
  prescription: string | null;
}

/**
 * Triggers a lighter recovery week after 4-6 continuous training weeks OR 2+ consecutive regression sessions.
 * [NEEDS TRAINER REVIEW]
 */
export function suggestDeload(input: {
  weeksSinceDeload: number;
  consecutiveRegressionSessions: number;
}): DeloadSuggestion {
  if (input.consecutiveRegressionSessions >= 2) {
    return {
      shouldDeload: true,
      reason: `${input.consecutiveRegressionSessions} consecutive sessions showed strength regression. A lighter week restores performance.`,
      prescription:
        'Cut working sets by 40% (2 sets/lift) and trim load 10% at RPE 6–7 for 7 days.',
    };
  }
  if (input.weeksSinceDeload >= 4) {
    return {
      shouldDeload: true,
      reason: `You have trained ${input.weeksSinceDeload} weeks straight (4–6 week mesocycle milestone).`,
      prescription:
        'Schedule a lighter week: 2 working sets per exercise at RPE 6–7 to clear fatigue.',
    };
  }
  return {
    shouldDeload: false,
    reason: null,
    prescription: null,
  };
}

/**
 * Suggests injury-safe, equipment-matched replacement exercises for the same primary muscle.
 * [NEEDS TRAINER REVIEW]
 */
export function suggestExerciseSwaps(
  currentExercise: Exercise,
  library: ReadonlyArray<Exercise>,
  options: {
    equipment: ReadonlyArray<string>;
    experience: TrainingLevel;
    injuries: ReadonlyArray<Injury>;
  },
): Exercise[] {
  const allowedEquip = new Set(['body only', ...options.equipment.map((e) => e.toLowerCase())]);
  const allowedLevels = ALLOWED_LEVELS[options.experience];
  const primary = currentExercise.primaryMuscles[0];
  if (!primary) return [];

  return library
    .filter(
      (candidate) =>
        candidate.id !== currentExercise.id &&
        candidate.primaryMuscles.includes(primary) &&
        allowedEquip.has((candidate.equipment ?? 'body only').toLowerCase()) &&
        allowedLevels.includes(candidate.level) &&
        !options.injuries.some((inj) => INJURY_BLOCK[inj](candidate)),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface ExercisePersonalRecords {
  bestWeightKg: number;
  bestRepsAtBestWeight: number;
  bestVolumeSetKg: number;
  estimated1RmKg: number;
}

/**
 * Computes personal records (max weight, max single-set volume, and Epley estimated 1RM).
 */
export function computePersonalRecords(
  sets: ReadonlyArray<{ weightKg: number; reps: number }>,
): ExercisePersonalRecords | null {
  if (!sets || sets.length === 0) return null;
  let bestWeightKg = 0;
  let bestRepsAtBestWeight = 0;
  let bestVolumeSetKg = 0;
  let estimated1RmKg = 0;

  for (const s of sets) {
    if (!Number.isFinite(s.weightKg) || !Number.isFinite(s.reps) || s.reps <= 0) continue;
    if (
      s.weightKg > bestWeightKg ||
      (s.weightKg === bestWeightKg && s.reps > bestRepsAtBestWeight)
    ) {
      bestWeightKg = s.weightKg;
      bestRepsAtBestWeight = s.reps;
    }
    const vol = Math.round(s.weightKg * s.reps * 10) / 10;
    if (vol > bestVolumeSetKg) bestVolumeSetKg = vol;

    // Epley is only valid for 1-10 reps (matches computeEpley1RmStrictKg and the Project Document §5.5).
    if (s.reps <= 10) {
      const e1rm = s.reps === 1 ? s.weightKg : Math.round(s.weightKg * (1 + s.reps / 30) * 10) / 10;
      if (e1rm > estimated1RmKg) estimated1RmKg = e1rm;
    }
  }

  if (bestWeightKg <= 0 && bestVolumeSetKg <= 0) return null;
  return {
    bestWeightKg,
    bestRepsAtBestWeight,
    bestVolumeSetKg,
    estimated1RmKg,
  };
}

/**
 * Computes least-squares weight trend slope in kg/week over weigh-in points.
 * Returns null when fewer than 3 points or less than 10 days of span are provided.
 */
export function weeklySlope(points: WeightPoint[]): number | null {
  if (points.length < 3) return null;
  const first = points[0];
  if (!first) return null;
  const t0 = new Date(first.date).getTime();
  if (!Number.isFinite(t0)) return null;

  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of points) {
    const t = new Date(p.date).getTime();
    if (!Number.isFinite(t) || !Number.isFinite(p.kg)) return null;
    xs.push((t - t0) / 86_400_000);
    ys.push(p.kg);
  }

  const firstX = xs[0];
  const lastX = xs[xs.length - 1];
  if (firstX === undefined || lastX === undefined) return null;
  const span = lastX - firstX;
  if (span < 10) return null;

  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i]! - mx;
    const dy = ys[i]! - my;
    num += dx * dy;
    den += dx * dx;
  }
  return den === 0 ? null : (num / den) * 7;
}

/**
 * Single entry-point that screens safety, computes calorie/macro targets (when allowed),
 * and builds the weekly workout plan.
 */
export function buildPlan(
  profile: WorkoutProfile,
  library: Exercise[],
  weekIndex = 0,
  helplineOverride?: HelplineResource[],
): BuiltPlan {
  const safety = screen(profile, helplineOverride);
  if (!safety.allowsCalorieTargets) {
    return { safety, targets: null, workouts: [] };
  }
  return {
    safety,
    targets: calculateTargets(profile),
    workouts: buildWorkouts(profile, library, weekIndex),
  };
}

export type ActivityIntensity = 'easy' | 'moderate' | 'vigorous';

export type CardioActivityType =
  | 'walking'
  | 'running'
  | 'treadmill'
  | 'cycling'
  | 'swimming'
  | 'rowing'
  | 'elliptical'
  | 'stair_climber'
  | 'jump_rope'
  | 'hiking'
  | 'hiit'
  | 'yoga'
  | 'pilates'
  | 'dance'
  | 'zumba'
  | 'martial_arts'
  | 'football'
  | 'cricket'
  | 'badminton'
  | 'basketball'
  | 'tennis'
  | 'sports'
  | 'strength'
  | 'other';

export type CalorieMethodSource =
  | 'measured'
  | 'acsm_walking'
  | 'acsm_running'
  | 'cycling_speed_band'
  | 'compendium_met'
  | 'strength_working_time';

export interface ActivityCompendiumEntry {
  id: CardioActivityType;
  label: string;
  hasDistance: boolean;
  showInCardioPicker: boolean;
  mets: Record<ActivityIntensity, number>;
  codes: Record<ActivityIntensity, string>;
}

/**
 * Compendium of Physical Activities (2011 / 2024 Adult Compendium) METs and 5-digit codes.
 * All METs represent GROSS expenditure; engine calculations subtract 1.0 MET resting baseline
 * so Calopace reports active calories burned ABOVE resting. [NEEDS DIETITIAN REVIEW] [NEEDS TRAINER REVIEW]
 */
export const ACTIVITY_COMPENDIUM_TABLE: Record<CardioActivityType, ActivityCompendiumEntry> = {
  walking: {
    id: 'walking',
    label: 'Walking',
    hasDistance: true,
    showInCardioPicker: true,
    mets: { easy: 3.0, moderate: 3.8, vigorous: 4.8 },
    codes: { easy: '17170', moderate: '17190', vigorous: '17200' },
  },
  running: {
    id: 'running',
    label: 'Running',
    hasDistance: true,
    showInCardioPicker: true,
    mets: { easy: 6.0, moderate: 9.3, vigorous: 11.5 },
    codes: { easy: '12030', moderate: '12050', vigorous: '12110' },
  },
  treadmill: {
    id: 'treadmill',
    label: 'Treadmill',
    hasDistance: true,
    showInCardioPicker: true,
    mets: { easy: 3.8, moderate: 6.0, vigorous: 9.3 },
    codes: { easy: '17190', moderate: '12030', vigorous: '12050' },
  },
  cycling: {
    id: 'cycling',
    label: 'Cycling',
    hasDistance: true,
    showInCardioPicker: true,
    mets: { easy: 4.3, moderate: 6.8, vigorous: 8.0 },
    codes: { easy: '01015', moderate: '01020', vigorous: '01030' },
  },
  swimming: {
    id: 'swimming',
    label: 'Swimming',
    hasDistance: true,
    showInCardioPicker: true,
    mets: { easy: 5.8, moderate: 6.0, vigorous: 9.8 },
    codes: { easy: '18240', moderate: '18310', vigorous: '18230' },
  },
  rowing: {
    id: 'rowing',
    label: 'Rowing',
    hasDistance: true,
    showInCardioPicker: true,
    mets: { easy: 5.0, moderate: 7.3, vigorous: 11.0 },
    codes: { easy: '02071', moderate: '02070', vigorous: '02073' },
  },
  elliptical: {
    id: 'elliptical',
    label: 'Elliptical',
    hasDistance: true,
    showInCardioPicker: true,
    mets: { easy: 4.2, moderate: 5.0, vigorous: 6.5 },
    codes: { easy: '02048', moderate: '02048', vigorous: '02048' },
  },
  stair_climber: {
    id: 'stair_climber',
    label: 'Stair Climber',
    hasDistance: false,
    showInCardioPicker: true,
    mets: { easy: 4.5, moderate: 6.8, vigorous: 9.3 },
    codes: { easy: '17133', moderate: '17131', vigorous: '17134' },
  },
  jump_rope: {
    id: 'jump_rope',
    label: 'Jump Rope',
    hasDistance: false,
    showInCardioPicker: true,
    mets: { easy: 8.8, moderate: 10.0, vigorous: 11.8 },
    codes: { easy: '15552', moderate: '15551', vigorous: '15550' },
  },
  hiking: {
    id: 'hiking',
    label: 'Hiking',
    hasDistance: true,
    showInCardioPicker: true,
    mets: { easy: 3.8, moderate: 5.3, vigorous: 7.0 },
    codes: { easy: '17081', moderate: '17082', vigorous: '17010' },
  },
  hiit: {
    id: 'hiit',
    label: 'HIIT',
    hasDistance: false,
    showInCardioPicker: true,
    mets: { easy: 7.0, moderate: 8.5, vigorous: 11.0 },
    codes: { easy: '02210', moderate: '02210', vigorous: '02214' },
  },
  yoga: {
    id: 'yoga',
    label: 'Yoga',
    hasDistance: false,
    showInCardioPicker: true,
    mets: { easy: 2.0, moderate: 2.3, vigorous: 4.0 },
    codes: { easy: '02170', moderate: '02022', vigorous: '02160' },
  },
  pilates: {
    id: 'pilates',
    label: 'Pilates',
    hasDistance: false,
    showInCardioPicker: true,
    mets: { easy: 1.8, moderate: 2.8, vigorous: 3.8 },
    codes: { easy: '02103', moderate: '02105', vigorous: '02022' },
  },
  dance: {
    id: 'dance',
    label: 'Dance',
    hasDistance: false,
    showInCardioPicker: true,
    mets: { easy: 3.0, moderate: 5.5, vigorous: 7.8 },
    codes: { easy: '03030', moderate: '03010', vigorous: '03015' },
  },
  zumba: {
    id: 'zumba',
    label: 'Zumba',
    hasDistance: false,
    showInCardioPicker: true,
    mets: { easy: 5.5, moderate: 6.5, vigorous: 7.8 },
    codes: { easy: '02315', moderate: '02310', vigorous: '03015' },
  },
  martial_arts: {
    id: 'martial_arts',
    label: 'Martial Arts',
    hasDistance: false,
    showInCardioPicker: true,
    mets: { easy: 5.5, moderate: 10.3, vigorous: 11.3 },
    codes: { easy: '15430', moderate: '15430', vigorous: '15433' },
  },
  football: {
    id: 'football',
    label: 'Football / Soccer',
    hasDistance: true,
    showInCardioPicker: true,
    mets: { easy: 3.5, moderate: 7.0, vigorous: 9.5 },
    codes: { easy: '15615', moderate: '15610', vigorous: '15605' },
  },
  cricket: {
    id: 'cricket',
    label: 'Cricket',
    hasDistance: false,
    showInCardioPicker: true,
    mets: { easy: 3.8, moderate: 4.8, vigorous: 6.0 },
    codes: { easy: '15150', moderate: '15150', vigorous: '15150' },
  },
  badminton: {
    id: 'badminton',
    label: 'Badminton',
    hasDistance: false,
    showInCardioPicker: true,
    mets: { easy: 5.5, moderate: 7.0, vigorous: 9.0 },
    codes: { easy: '15030', moderate: '15020', vigorous: '15025' },
  },
  basketball: {
    id: 'basketball',
    label: 'Basketball',
    hasDistance: false,
    showInCardioPicker: true,
    mets: { easy: 5.0, moderate: 7.5, vigorous: 8.0 },
    codes: { easy: '15070', moderate: '15055', vigorous: '15040' },
  },
  tennis: {
    id: 'tennis',
    label: 'Tennis',
    hasDistance: false,
    showInCardioPicker: true,
    mets: { easy: 4.5, moderate: 5.0, vigorous: 8.0 },
    codes: { easy: '15685', moderate: '15675', vigorous: '15690' },
  },
  sports: {
    id: 'sports',
    label: 'General Sports',
    hasDistance: false,
    showInCardioPicker: false,
    mets: { easy: 5.0, moderate: 7.0, vigorous: 9.0 },
    codes: { easy: '15675', moderate: '15610', vigorous: '15025' },
  },
  strength: {
    id: 'strength',
    label: 'Strength Training',
    hasDistance: false,
    showInCardioPicker: false,
    mets: { easy: 3.5, moderate: 5.0, vigorous: 6.0 },
    codes: { easy: '02054', moderate: '02052', vigorous: '02050' },
  },
  other: {
    id: 'other',
    label: 'Other Activity',
    hasDistance: false,
    showInCardioPicker: true,
    mets: { easy: 3.0, moderate: 4.5, vigorous: 6.5 },
    codes: { easy: '02022', moderate: '02030', vigorous: '02057' },
  },
};

export const CARDIO_PICKER_ACTIVITIES: ReadonlyArray<ActivityCompendiumEntry> = Object.values(
  ACTIVITY_COMPENDIUM_TABLE,
).filter((item) => item.showInCardioPicker);

export const CARDIO_ACTIVITY_METS: Record<CardioActivityType, number> = Object.fromEntries(
  Object.values(ACTIVITY_COMPENDIUM_TABLE).map((item) => [item.id, item.mets.moderate]),
) as Record<CardioActivityType, number>;

/** Maps any granular activity into the Postgres cardio_logs CHECK-allowed coarse category. */
export function dbCategoryForCardioActivity(
  activityType: CardioActivityType,
): 'walking' | 'running' | 'cycling' | 'swimming' | 'yoga' | 'sports' | 'other' {
  switch (activityType) {
    case 'walking':
    case 'hiking':
      return 'walking';
    case 'running':
    case 'treadmill':
      return 'running';
    case 'cycling':
      return 'cycling';
    case 'swimming':
      return 'swimming';
    case 'yoga':
    case 'pilates':
      return 'yoga';
    case 'football':
    case 'cricket':
    case 'badminton':
    case 'basketball':
    case 'tennis':
    case 'martial_arts':
    case 'sports':
      return 'sports';
    default:
      return 'other';
  }
}

function cyclingBandFromSpeedKmH(speedKmH: number): { met: number; code: string } {
  if (speedKmH < 16.0) return { met: 4.3, code: '01015' };
  if (speedKmH < 19.3) return { met: 6.8, code: '01020' };
  if (speedKmH < 22.5) return { met: 8.0, code: '01030' };
  if (speedKmH < 25.7) return { met: 10.0, code: '01040' };
  return { met: 12.0, code: '01050' };
}

export interface ActivityCalorieEstimateInput {
  activityType: CardioActivityType;
  durationMinutes: number;
  weightKg: number;
  distanceKm?: number | null;
  intensity?: ActivityIntensity;
  gradePercent?: number;
  measuredActiveCalories?: number | null;
  workingSetsCount?: number;
  explicitWorkingMinutes?: number;
}

export interface ActivityCalorieEstimateResult {
  estimatedCalories: number;
  minCalories: number;
  maxCalories: number;
  rangeLabel: string;
  method: CalorieMethodSource;
  sourceLabel: string;
  compendiumCode: string | null;
  effectiveMet: number;
  workingMinutesUsed: number;
  explanation: string;
  isEstimate: boolean;
  addToFoodBudget: false;
}

/**
 * Estimates ACTIVE energy expenditure (above resting 1.0 MET) using the 4-tier section 3.4 hierarchy:
 * 1. Measured active calories from Health Connect / HealthKit ("from your phone or watch")
 * 2. Distance & speed equations (ACSM walking/running or Compendium cycling speed bands)
 * 3. Compendium of Physical Activities MET by activity & intensity
 * 4. Strength MET applied to working time (never wall-clock session length)
 * Always returned as a range and NEVER added to the daily eating budget.
 * [NEEDS DIETITIAN REVIEW] [NEEDS TRAINER REVIEW]
 */
export function estimateActivityCaloriesBurned(
  input: ActivityCalorieEstimateInput,
): ActivityCalorieEstimateResult {
  const safeDuration =
    typeof input.durationMinutes === 'number' && Number.isFinite(input.durationMinutes)
      ? Math.max(0, Math.min(1440, input.durationMinutes))
      : 0;
  const safeWeight =
    typeof input.weightKg === 'number' && Number.isFinite(input.weightKg)
      ? clamp(input.weightKg, 25, 300)
      : 70;
  const intensity: ActivityIntensity = input.intensity ?? 'moderate';
  const entry = ACTIVITY_COMPENDIUM_TABLE[input.activityType] ?? ACTIVITY_COMPENDIUM_TABLE.other;

  // Hierarchy 1: Sensor-measured active calories from Health Connect / HealthKit
  if (
    typeof input.measuredActiveCalories === 'number' &&
    Number.isFinite(input.measuredActiveCalories) &&
    input.measuredActiveCalories > 0
  ) {
    const measured = Math.round(clamp(input.measuredActiveCalories, 0, 10000));
    const minCalories = Math.max(0, Math.round(measured * 0.9));
    const maxCalories = Math.max(minCalories, Math.round(measured * 1.1));
    return {
      estimatedCalories: measured,
      minCalories,
      maxCalories,
      rangeLabel: `about ${minCalories.toLocaleString()}–${maxCalories.toLocaleString()} kcal`,
      method: 'measured',
      sourceLabel: 'from your phone or watch',
      compendiumCode: null,
      effectiveMet:
        safeDuration > 0
          ? Math.round((1 + (measured * 200) / (3.5 * safeWeight * safeDuration)) * 10) / 10
          : 1,
      workingMinutesUsed: Math.round(safeDuration * 10) / 10,
      explanation: `Measured directly from your connected phone or watch (${measured} kcal active energy above resting). Displayed as an approximate range because wearable sensors still vary slightly.`,
      isEstimate: false,
      addToFoodBudget: false,
    };
  }

  if (safeDuration <= 0) {
    return {
      estimatedCalories: 0,
      minCalories: 0,
      maxCalories: 0,
      rangeLabel: 'about 0–0 kcal',
      method: 'compendium_met',
      sourceLabel: `Compendium of Physical Activities (code ${entry.codes[intensity]}, above resting)`,
      compendiumCode: entry.codes[intensity],
      effectiveMet: entry.mets[intensity],
      workingMinutesUsed: 0,
      explanation:
        'Log at least 1 minute of activity to estimate active energy burned above resting.',
      isEstimate: true,
      addToFoodBudget: false,
    };
  }

  const distanceKm =
    typeof input.distanceKm === 'number' &&
    Number.isFinite(input.distanceKm) &&
    input.distanceKm > 0
      ? Math.min(500, input.distanceKm)
      : null;
  const gradeFraction =
    typeof input.gradePercent === 'number' && Number.isFinite(input.gradePercent)
      ? clamp(input.gradePercent, 0, 30) / 100
      : 0;

  let netKcal = 0;
  let method: CalorieMethodSource = 'compendium_met';
  let sourceLabel = `Compendium of Physical Activities (code ${entry.codes[intensity]}, above resting)`;
  let compendiumCode: string | null = entry.codes[intensity];
  let effectiveMet = entry.mets[intensity];
  let workingMinutesUsed = safeDuration;
  let explanation = '';

  // Hierarchy 2: Distance & speed equations (ACSM Walking / Running, Cycling speed band)
  if (
    distanceKm !== null &&
    (input.activityType === 'walking' ||
      input.activityType === 'hiking' ||
      input.activityType === 'running' ||
      input.activityType === 'treadmill')
  ) {
    const speedKmH = (distanceKm / safeDuration) * 60;
    const speedMPerMin = (distanceKm * 1000) / safeDuration;
    const useRunningEq =
      (input.activityType === 'running' || input.activityType === 'treadmill') && speedKmH >= 6.4;

    const netVo2 = useRunningEq
      ? 0.2 * speedMPerMin + 0.9 * speedMPerMin * gradeFraction
      : 0.1 * speedMPerMin + 1.8 * speedMPerMin * gradeFraction;
    netKcal = ((netVo2 * safeWeight) / 1000) * 5 * safeDuration;
    effectiveMet = Math.round((1 + netVo2 / 3.5) * 10) / 10;
    compendiumCode = null;
    method = useRunningEq ? 'acsm_running' : 'acsm_walking';
    sourceLabel = useRunningEq
      ? 'ACSM running equation (above resting)'
      : 'ACSM walking equation (above resting)';
    explanation = `Calculated from ${distanceKm.toFixed(1)} km in ${Math.round(safeDuration)} min (${speedKmH.toFixed(1)} km/h) at ${Math.round(safeWeight * 10) / 10} kg using the ${useRunningEq ? 'ACSM Running' : 'ACSM Walking'} equation with resting metabolism (1.0 MET) subtracted.`;
  } else if (distanceKm !== null && input.activityType === 'cycling') {
    const speedKmH = (distanceKm / safeDuration) * 60;
    const band = cyclingBandFromSpeedKmH(speedKmH);
    effectiveMet = band.met;
    compendiumCode = band.code;
    netKcal = ((effectiveMet - 1) * 3.5 * safeWeight * safeDuration) / 200;
    method = 'cycling_speed_band';
    sourceLabel = `Compendium cycling speed band (${band.code}, above resting)`;
    explanation = `Estimated from ${speedKmH.toFixed(1)} km/h average cycling speed using Compendium code ${band.code} (${band.met} METs) above resting at ${Math.round(safeWeight * 10) / 10} kg.`;
  } else if (input.activityType === 'strength') {
    // Hierarchy 4: Strength MET applied ONLY to active working time (sets + short recovery), never wall-clock stay
    const rawWorkingMin =
      typeof input.explicitWorkingMinutes === 'number' &&
      Number.isFinite(input.explicitWorkingMinutes) &&
      input.explicitWorkingMinutes > 0
        ? clamp(input.explicitWorkingMinutes, 1, safeDuration)
        : typeof input.workingSetsCount === 'number' &&
            Number.isFinite(input.workingSetsCount) &&
            input.workingSetsCount > 0
          ? clamp(input.workingSetsCount * 2.2, 1, safeDuration * 0.75)
          : clamp(safeDuration * 0.45, 1, safeDuration);
    workingMinutesUsed = Math.round(rawWorkingMin * 10) / 10;
    netKcal = ((effectiveMet - 1) * 3.5 * safeWeight * workingMinutesUsed) / 200;
    method = 'strength_working_time';
    sourceLabel = `Compendium resistance MET (${compendiumCode}, working time only)`;
    explanation = `Applied Compendium code ${compendiumCode} (${effectiveMet} METs) above resting to ~${workingMinutesUsed} active working minutes (not full ${Math.round(safeDuration)} min wall-clock gym time) at ${Math.round(safeWeight * 10) / 10} kg.`;
  } else {
    // Hierarchy 3: Compendium of Physical Activities MET by activity & intensity
    netKcal = ((effectiveMet - 1) * 3.5 * safeWeight * safeDuration) / 200;
    explanation = `Estimated from ${entry.label} (${intensity} effort, Compendium code ${compendiumCode}, ${effectiveMet} METs) above resting 1.0 MET over ${Math.round(safeDuration)} min at ${Math.round(safeWeight * 10) / 10} kg.`;
  }

  const estimatedCalories = Math.max(0, Math.round(netKcal));
  const minCalories = Math.max(0, Math.round(netKcal * 0.85));
  const maxCalories = Math.max(minCalories, Math.round(netKcal * 1.15));

  return {
    estimatedCalories,
    minCalories,
    maxCalories,
    rangeLabel: `about ${minCalories.toLocaleString()}–${maxCalories.toLocaleString()} kcal`,
    method,
    sourceLabel,
    compendiumCode,
    effectiveMet,
    workingMinutesUsed: Math.round(workingMinutesUsed * 10) / 10,
    explanation,
    isEstimate: true,
    addToFoodBudget: false,
  };
}

/**
 * Estimates active energy expenditure above resting for cardio & recreational activities.
 * Delegates to estimateActivityCaloriesBurned. NEVER added to eating budget.
 * [NEEDS TRAINER REVIEW] [NEEDS DIETITIAN REVIEW]
 */
export function estimateCardioCaloriesBurned(
  input: ActivityCalorieEstimateInput,
): ActivityCalorieEstimateResult {
  return estimateActivityCaloriesBurned(input);
}

export type WeightUnit = 'kg' | 'lb';
export type WorkoutSetType =
  'weighted' | 'bodyweight' | 'bodyweight_weighted' | 'assisted' | 'timed' | 'distance_duration';

export const KG_TO_LB = 2.20462;

/** Converts canonical stored kg to user display weight in kg (0.5/decimal) or lb. */
export function kgToDisplayWeight(weightKg: number, unit: WeightUnit): number {
  if (!Number.isFinite(weightKg)) return 0;
  if (unit === 'kg') return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * KG_TO_LB * 10) / 10;
}

/** Converts user-entered display weight (kg or lb) back into canonical kg for internal storage. */
export function displayWeightToKg(displayWeight: number, unit: WeightUnit): number {
  if (!Number.isFinite(displayWeight)) return 0;
  if (unit === 'kg') return Math.round(displayWeight * 100) / 100;
  return Math.round((displayWeight / KG_TO_LB) * 100) / 100;
}

/** Steps weight up/down by standard plate increments (2.5 kg or 5 lb) and returns canonical kg. */
export function stepWeightKg(
  weightKg: number,
  unit: WeightUnit,
  direction: 1 | -1,
  setType: WorkoutSetType = 'weighted',
): number {
  const safeKg = Number.isFinite(weightKg) ? weightKg : 0;
  let nextKg: number;
  if (unit === 'kg') {
    const snapped = Math.round(safeKg / 2.5) * 2.5;
    nextKg = snapped + direction * 2.5;
  } else {
    const lb = safeKg * KG_TO_LB;
    const snappedLb = Math.round(lb / 5) * 5;
    const nextLb = snappedLb + direction * 5;
    nextKg = Math.round((nextLb / KG_TO_LB) * 100) / 100;
  }

  if (setType === 'assisted') {
    return clamp(Math.round(nextKg * 100) / 100, -250, 0);
  }
  return clamp(Math.round(nextKg * 100) / 100, 0, 500);
}

/** Computes remaining rest seconds from absolute timestamp so screen-off/background never drifts. */
export function computeRestTimerRemainingSec(endsAtMs: number | null, nowMs = Date.now()): number {
  if (endsAtMs === null || !Number.isFinite(endsAtMs)) return 0;
  return Math.max(0, Math.ceil((endsAtMs - nowMs) / 1000));
}

function splitCandidateNames(splitId: WorkoutSplitId): string[] {
  if (splitId === 'full_body') return ['Full Body'];
  if (splitId === 'upper_lower') return ['Upper', 'Lower'];
  if (splitId === 'bro') return ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs'];
  if (splitId === 'ppl_ul') return ['Push', 'Pull', 'Legs', 'Upper', 'Lower'];
  if (splitId === 'custom') return ['Full Body', 'Push', 'Pull', 'Legs', 'Upper', 'Lower'];
  return ['Push', 'Pull', 'Legs'];
}

/**
 * Recommends the next workout type from recent completed history (least-recently-trained wins),
 * independent of day-of-week. Never locks other workouts.
 */
export function suggestNextWorkoutType(
  splitId: WorkoutSplitId,
  pastSessions: ReadonlyArray<{ name: string; completedAt: string | null; startedAt: string }>,
): { suggestedType: string; reason: string; candidateTypes: string[] } {
  const candidateTypes = splitCandidateNames(splitId);
  const completed = pastSessions.filter((s) => Boolean(s.completedAt));

  let bestType = candidateTypes[0]!;
  let oldestMs = Number.POSITIVE_INFINITY;
  let neverTrained = false;

  for (const cand of candidateTypes) {
    const candLower = cand.toLowerCase();
    const matching = completed.filter((s) => s.name.toLowerCase().includes(candLower));
    if (matching.length === 0) {
      bestType = cand;
      neverTrained = true;
      break;
    }
    let mostRecentMs = 0;
    for (const m of matching) {
      const t = Date.parse(m.completedAt ?? m.startedAt);
      if (Number.isFinite(t) && t > mostRecentMs) mostRecentMs = t;
    }
    if (mostRecentMs < oldestMs) {
      oldestMs = mostRecentMs;
      bestType = cand;
    }
  }

  const reason = neverTrained
    ? `Next unlogged workout in your ${splitId.replace('_', '/').toUpperCase()} rotation.`
    : `Least recently trained workout from your history.`;

  return { suggestedType: bestType, reason, candidateTypes };
}

export type SessionPrKind =
  'heaviest_weight' | 'most_reps_at_weight' | 'estimated_1rm' | 'best_duration';

export interface SessionPrItem {
  exerciseId: string;
  exerciseName: string;
  kind: SessionPrKind;
  label: string;
  value: number;
  previousBest: number | null;
}

export interface SessionSetInput {
  exerciseId: string;
  exerciseName: string;
  setType?: WorkoutSetType;
  weightKg: number;
  reps: number;
  durationSec?: number;
  isWarmup?: boolean;
}

export interface SessionSummaryAndPrResult {
  durationSec: number;
  workingSetsCount: number;
  warmupSetsCount: number;
  totalVolumeKg: number;
  prs: SessionPrItem[];
}

export function computeEpley1RmKg(weightKg: number, reps: number): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0 || !Number.isFinite(reps) || reps <= 0) return 0;
  // Epley is only valid for 1-10 reps (Project Document §5.5; same rule as computeEpley1RmStrictKg).
  // Higher-rep sets return 0 so no estimated-1RM PR is ever claimed from them.
  if (reps > 10) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

/**
 * Summarizes a workout session and detects strictly-defined PRs
 * (heaviest weight, most reps at a given weight, best Epley est. 1RM, best timed hold)
 * excluding all warm-up sets from working sets, volume, and PRs.
 */
export function summarizeWorkoutSessionAndPrs(input: {
  sessionSets: ReadonlyArray<SessionSetInput>;
  priorHistoricalSets: ReadonlyArray<
    Pick<
      SessionSetInput,
      'exerciseId' | 'weightKg' | 'reps' | 'durationSec' | 'isWarmup' | 'setType'
    >
  >;
  durationSec: number;
  unit?: WeightUnit;
}): SessionSummaryAndPrResult {
  const unit = input.unit ?? 'kg';
  const workingSets = input.sessionSets.filter((s) => !s.isWarmup);
  const warmupSetsCount = input.sessionSets.length - workingSets.length;

  let totalVolumeKg = 0;
  for (const s of workingSets) {
    const kind = s.setType ?? 'weighted';
    if ((kind === 'weighted' || kind === 'bodyweight_weighted') && s.weightKg > 0 && s.reps > 0) {
      totalVolumeKg += s.weightKg * s.reps;
    }
  }
  totalVolumeKg = Math.round(totalVolumeKg * 10) / 10;

  // Index baseline PRs from prior non-warmup historical sets
  const baseByEx = new Map<
    string,
    {
      bestWeightKg: number;
      best1RmKg: number;
      repsByWeightKey: Map<string, number>;
      bestDurationSec: number;
    }
  >();

  for (const prev of input.priorHistoricalSets) {
    if (prev.isWarmup) continue;
    let entry = baseByEx.get(prev.exerciseId);
    if (!entry) {
      entry = {
        bestWeightKg: 0,
        best1RmKg: 0,
        repsByWeightKey: new Map(),
        bestDurationSec: 0,
      };
      baseByEx.set(prev.exerciseId, entry);
    }
    if (prev.weightKg > 0 && prev.reps > 0) {
      if (prev.weightKg > entry.bestWeightKg) entry.bestWeightKg = prev.weightKg;
      const e1rm = computeEpley1RmKg(prev.weightKg, prev.reps);
      if (e1rm > entry.best1RmKg) entry.best1RmKg = e1rm;
    }
    if (prev.reps > 0 && prev.setType !== 'timed') {
      const wKey = String(Math.round(prev.weightKg * 10) / 10);
      const prevReps = entry.repsByWeightKey.get(wKey) ?? 0;
      if (prev.reps > prevReps) entry.repsByWeightKey.set(wKey, prev.reps);
    }
    const dur =
      prev.setType === 'timed' ? (prev.durationSec ?? prev.reps) : (prev.durationSec ?? 0);
    if (dur > entry.bestDurationSec) entry.bestDurationSec = dur;
  }

  // Evaluate session working sets per exercise
  const sessionByEx = new Map<string, { name: string; sets: SessionSetInput[] }>();
  for (const s of workingSets) {
    const bucket = sessionByEx.get(s.exerciseId) ?? { name: s.exerciseName, sets: [] };
    bucket.sets.push(s);
    sessionByEx.set(s.exerciseId, bucket);
  }

  const prs: SessionPrItem[] = [];
  for (const [exId, { name, sets }] of sessionByEx.entries()) {
    const base = baseByEx.get(exId) ?? {
      bestWeightKg: 0,
      best1RmKg: 0,
      repsByWeightKey: new Map<string, number>(),
      bestDurationSec: 0,
    };

    let sessMaxWeight = 0;
    let sessMax1Rm = 0;
    let sessMaxDur = 0;
    const sessRepsByWKey = new Map<string, { weightKg: number; reps: number }>();

    for (const s of sets) {
      if (s.setType === 'timed') {
        const dur = s.durationSec ?? s.reps;
        if (dur > sessMaxDur) sessMaxDur = dur;
        continue;
      }
      if (s.weightKg > 0 && s.reps > 0) {
        if (s.weightKg > sessMaxWeight) sessMaxWeight = s.weightKg;
        const e1rm = computeEpley1RmKg(s.weightKg, s.reps);
        if (e1rm > sessMax1Rm) sessMax1Rm = e1rm;
      }
      if (s.reps > 0) {
        const wKey = String(Math.round(s.weightKg * 10) / 10);
        const cur = sessRepsByWKey.get(wKey);
        if (!cur || s.reps > cur.reps) {
          sessRepsByWKey.set(wKey, { weightKg: s.weightKg, reps: s.reps });
        }
      }
    }

    if (sessMaxWeight > base.bestWeightKg && sessMaxWeight > 0) {
      const disp = kgToDisplayWeight(sessMaxWeight, unit);
      prs.push({
        exerciseId: exId,
        exerciseName: name,
        kind: 'heaviest_weight',
        label: `Heaviest Weight: ${disp} ${unit}`,
        value: sessMaxWeight,
        previousBest: base.bestWeightKg > 0 ? base.bestWeightKg : null,
      });
    }

    if (sessMax1Rm > base.best1RmKg && sessMax1Rm > 0) {
      const disp1Rm = kgToDisplayWeight(sessMax1Rm, unit);
      prs.push({
        exerciseId: exId,
        exerciseName: name,
        kind: 'estimated_1rm',
        label: `Est 1RM (Epley): ${disp1Rm} ${unit}`,
        value: sessMax1Rm,
        previousBest: base.best1RmKg > 0 ? base.best1RmKg : null,
      });
    }

    for (const [wKey, info] of sessRepsByWKey.entries()) {
      const priorAtWeight = base.repsByWeightKey.get(wKey) ?? 0;
      if (info.reps > priorAtWeight) {
        const dispW = kgToDisplayWeight(info.weightKg, unit);
        prs.push({
          exerciseId: exId,
          exerciseName: name,
          kind: 'most_reps_at_weight',
          label:
            info.weightKg === 0
              ? `Most Reps (BW): ${info.reps}`
              : `Most Reps @ ${dispW} ${unit}: ${info.reps}`,
          value: info.reps,
          previousBest: priorAtWeight > 0 ? priorAtWeight : null,
        });
        break; // Report top reps-at-weight PR per exercise in summary
      }
    }

    if (sessMaxDur > base.bestDurationSec && sessMaxDur > 0) {
      prs.push({
        exerciseId: exId,
        exerciseName: name,
        kind: 'best_duration',
        label: `Best Hold: ${sessMaxDur}s`,
        value: sessMaxDur,
        previousBest: base.bestDurationSec > 0 ? base.bestDurationSec : null,
      });
    }
  }

  return {
    durationSec: Math.max(0, Math.round(input.durationSec)),
    workingSetsCount: workingSets.length,
    warmupSetsCount,
    totalVolumeKg,
    prs,
  };
}
