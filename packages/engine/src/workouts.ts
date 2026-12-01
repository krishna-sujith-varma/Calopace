/**
 * Deterministic Workout Split, Workout Builder, Unified Plan Builder, and Weight Trend Slope.
 *
 * Ported from seed/original/engine.ts and adapted to @calopace/engine types.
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

export interface WorkoutProfile extends UserProfile {
  level?: TrainingLevel;
  equipment?: string[];
  sessionMinutes?: number;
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
};

/**
 * Selects the weekly workout template split for a given training frequency and experience level.
 */
export function splitFor(days: number, level: TrainingLevel): string[] {
  const safeDays = Number.isFinite(days) ? days : 0;
  const d = clamp(Math.round(safeDays), 0, 6);
  if (d === 0) return [];
  if (d <= 2) return ['fullA', 'fullB'].slice(0, d);
  if (d === 3) {
    return level === 'beginner' ? ['fullA', 'fullB', 'fullA'] : ['push', 'pull', 'legs'];
  }
  if (d === 4) return ['upper', 'lower', 'upper', 'lower'];
  if (d === 5) return ['push', 'pull', 'legs', 'upper', 'lower'];
  return ['push', 'pull', 'legs', 'push', 'pull', 'legs'];
}

const INJURY_BLOCK: Record<Injury, (e: Exercise) => boolean> = {
  back: (e) =>
    [...e.primaryMuscles, ...e.secondaryMuscles].includes('lower back') ||
    /deadlift|good morning|bent over/i.test(e.name),
  shoulder: (e) => /overhead|military|behind the neck|upright row|snatch/i.test(e.name),
  knee: (e) => /jump|lunge|plyo|pistol|box squat|hack/i.test(e.name),
  wrist: (e) => /wrist|handstand|front squat|clean\b/i.test(e.name),
  ankle: (e) => /jump|plyo|calf|hop|sprint/i.test(e.name),
};

function prescription(
  goal: Goal,
  level: TrainingLevel,
  compound: boolean,
): { sets: number; repLo: number; repHi: number; restSec: number } {
  const sets = level === 'beginner' ? 3 : compound ? 4 : 3;
  const isMuscleGain = goal === 'muscle_gain';
  if (compound) {
    return {
      sets,
      repLo: isMuscleGain ? 6 : 8,
      repHi: isMuscleGain ? 10 : 12,
      restSec: 120,
    };
  }
  return {
    sets: 3,
    repLo: isMuscleGain ? 10 : 12,
    repHi: 15,
    restSec: 75,
  };
}

const ALLOWED_LEVELS: Record<TrainingLevel, ExerciseLevel[]> = {
  beginner: ['beginner'],
  intermediate: ['beginner', 'intermediate'],
  advanced: ['beginner', 'intermediate', 'expert'],
};

/**
 * Deterministically builds a weekly workout schedule filtered by equipment, level, and injuries.
 * Keeps exercises consistent across 4-week mesocycle blocks (`weekIndex`).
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

  return splitFor(trainingDays, level).map((tpl, dayIdx) => {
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
        ...prescription(profile.goal, level, slot.compound),
      });
    }

    return { name: `Day ${dayIdx + 1} — ${tpl}`, exercises };
  });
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
