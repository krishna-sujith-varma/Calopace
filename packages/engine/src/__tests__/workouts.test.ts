import { describe, it, expect } from 'vitest';
import {
  screen,
  calculateTargets,
  adaptWeekly,
  nextTarget,
  splitFor,
  buildWorkouts,
  buildPlan,
  weeklySlope,
  type WorkoutProfile,
  type Exercise,
} from '../index';

const baseProfile: WorkoutProfile = {
  ageYears: 28,
  sex: 'male',
  heightCm: 175,
  weightKg: 82,
  goal: 'fat_loss',
  activityLevel: 'light',
  trainingDaysPerWeek: 4,
  level: 'beginner',
  equipment: ['dumbbell'],
  sessionMinutes: 60,
  injuries: [],
  flags: {
    pregnancyOrNursing: false,
    eatingDisorderHistory: false,
    medicalConditions: [],
  },
};

const mk = (
  id: string,
  name: string,
  muscle: string,
  equipment: string | null,
  mechanic: Exercise['mechanic'],
  level: Exercise['level'] = 'beginner',
): Exercise => ({
  id,
  name,
  level,
  equipment,
  primaryMuscles: [muscle],
  secondaryMuscles: [],
  mechanic,
  category: 'strength',
});

const lib: Exercise[] = [
  mk('goblet_squat', 'Goblet Squat', 'quadriceps', 'dumbbell', 'compound'),
  mk('db_bench', 'Dumbbell Bench Press', 'chest', 'dumbbell', 'compound'),
  mk('db_row', 'One-Arm Dumbbell Row', 'lats', 'dumbbell', 'compound'),
  mk('db_rdl', 'Dumbbell Romanian Deadlift', 'hamstrings', 'dumbbell', 'compound'),
  mk('db_lat_raise', 'Lateral Raise', 'shoulders', 'dumbbell', 'isolation'),
  mk('crunch', 'Crunch', 'abdominals', 'body only', 'isolation'),
  mk('db_ohp', 'Dumbbell Overhead Press', 'shoulders', 'dumbbell', 'compound'),
  mk('db_curl', 'Dumbbell Curl', 'biceps', 'dumbbell', 'isolation'),
  mk('db_tri', 'Dumbbell Triceps Extension', 'triceps', 'dumbbell', 'isolation'),
  mk('cable_row', 'Seated Cable Row', 'middle back', 'cable', 'compound'),
];

describe('Ported Reference Engine Assertions (seed/original/engine.test.ts)', () => {
  it('1. Normal plan: builds cleared plan with deficit above floor and balanced macros', () => {
    const plan = buildPlan(baseProfile, lib);
    expect(plan.safety.status).toBe('cleared');
    expect(plan.targets).not.toBeNull();
    const t = plan.targets!;
    expect(t.dailyCalories).toBeGreaterThanOrEqual(1500);
    expect(t.dailyCalories).toBeLessThan(t.tdee);
    expect(
      Math.abs(t.proteinGrams * 4 + t.carbsGrams * 4 + t.fatGrams * 9 - t.dailyCalories),
    ).toBeLessThan(40);
    expect(t.calorieDelta).toBeLessThan(0);
    expect(plan.workouts).toHaveLength(4);
  });

  it('2. Safety blocks: under-18, eating disorder, underweight fat loss, medical caution, buildPlan null targets', () => {
    expect(screen({ ...baseProfile, ageYears: 16 }).status).toBe('blocked');
    expect(
      screen({
        ...baseProfile,
        flags: { ...baseProfile.flags, eatingDisorderHistory: true },
      }).allowsCalorieTargets,
    ).toBe(false);
    expect(screen({ ...baseProfile, weightKg: 50 }).status).toBe('blocked');
    expect(
      screen({
        ...baseProfile,
        flags: { ...baseProfile.flags, medicalConditions: ['hypertension'] },
      }).status,
    ).toBe('caution');

    const blockedPlan = buildPlan({ ...baseProfile, ageYears: 15 }, lib);
    expect(blockedPlan.targets).toBeNull();
    expect(blockedPlan.workouts).toEqual([]);
  });

  it('3. Calorie floor enforced for small woman (1200 kcal minimum)', () => {
    const small: WorkoutProfile = {
      ...baseProfile,
      sex: 'female',
      heightCm: 155,
      weightKg: 52,
      ageYears: 40,
      activityLevel: 'sedentary',
      goal: 'fat_loss',
    };
    const sm = calculateTargets(small);
    expect(sm.dailyCalories).toBeGreaterThanOrEqual(1200);
    expect(sm.isFloorEnforced).toBe(true);
  });

  it('4. Workouts respect equipment, day count, and splitFor boundaries', () => {
    const days = buildWorkouts(baseProfile, lib);
    expect(days).toHaveLength(4);
    expect(days.flatMap((d) => d.exercises).every((e) => e.exerciseId !== 'cable_row')).toBe(true);
    expect(splitFor(0, 'beginner')).toEqual([]);
    expect(splitFor(1, 'beginner')).toEqual(['fullA']);
    expect(splitFor(2, 'beginner')).toEqual(['fullA', 'fullB']);
    expect(splitFor(3, 'beginner')).toEqual(['fullA', 'fullB', 'fullA']);
    expect(splitFor(3, 'intermediate')).toEqual(['push', 'pull', 'legs']);
    expect(splitFor(4, 'beginner')).toEqual(['upper', 'lower', 'upper', 'lower']);
    expect(splitFor(5, 'advanced')).toEqual(['push', 'pull', 'legs', 'upper', 'lower']);
    expect(splitFor(6, 'advanced')).toEqual(['push', 'pull', 'legs', 'push', 'pull', 'legs']);
  });

  it('4b. Workouts filter out contraindicated exercises for back and shoulder injuries', () => {
    const injured = buildWorkouts({ ...baseProfile, injuries: ['back', 'shoulder'] }, lib);
    const ids = injured.flatMap((d) => d.exercises).map((e) => e.exerciseId);
    expect(ids).not.toContain('db_rdl'); // Romanian Deadlift blocked for back injury
    expect(ids).not.toContain('db_ohp'); // Overhead Press blocked for shoulder injury
  });

  it('5. weeklySlope computes least-squares kg/week slope and requires >= 3 pts over 10+ days', () => {
    const mkWeights = (start: number, perWeek: number) =>
      Array.from({ length: 15 }, (_, d) => ({
        date: new Date(Date.UTC(2026, 10, 1 + d)).toISOString().slice(0, 10),
        kg: start + (perWeek / 7) * d,
      }));

    const slope = weeklySlope(mkWeights(82, -0.4));
    expect(slope).not.toBeNull();
    expect(Math.abs(slope! + 0.4)).toBeLessThan(0.01);

    expect(weeklySlope(mkWeights(82, 0).slice(0, 2))).toBeNull();
    expect(weeklySlope(mkWeights(82, 0).slice(0, 8))).toBeNull(); // span 7 days < 10
  });

  it('5b. Weekly adaptation assertions (stalled, on-track, too-fast, low-adherence)', () => {
    const baseAdapt = {
      goal: 'fat_loss' as const,
      sex: 'male' as const,
      previousCalories: 2100,
      energyRating: 4 as const,
      hungerRating: 3 as const,
      sorenessRating: 2 as const,
      daysSinceCheckIn: 7,
    };

    const stalled = adaptWeekly({
      ...baseAdapt,
      previousWeightKg: 82,
      currentWeightKg: 82,
      adherencePercent: 90,
    });
    expect(stalled.newCalories).toBeLessThan(2100);

    const onTrack = adaptWeekly({
      ...baseAdapt,
      previousWeightKg: 82,
      currentWeightKg: 81.6,
      adherencePercent: 90,
    });
    expect(onTrack.newCalories).toBe(2100);

    const tooFast = adaptWeekly({
      ...baseAdapt,
      previousWeightKg: 82,
      currentWeightKg: 80.5,
      adherencePercent: 90,
    });
    expect(tooFast.newCalories).toBeGreaterThan(2100);

    const lowAdherence = adaptWeekly({
      ...baseAdapt,
      previousWeightKg: 82,
      currentWeightKg: 82,
      adherencePercent: 50,
    });
    expect(lowAdherence.newCalories).toBe(2100);
  });

  it('6. Progression: double progression increases weight by 2.5 kg or bumps targetReps', () => {
    expect(
      nextTarget(
        'bench',
        [
          { setNumber: 1, weightKg: 20, reps: 12 },
          { setNumber: 2, weightKg: 20, reps: 12 },
          { setNumber: 3, weightKg: 20, reps: 12 },
        ],
        { min: 8, max: 12 },
      ).suggestedWeightKg,
    ).toBe(22.5);

    expect(
      nextTarget(
        'bench',
        [
          { setNumber: 1, weightKg: 20, reps: 10 },
          { setNumber: 2, weightKg: 20, reps: 9 },
          { setNumber: 3, weightKg: 20, reps: 9 },
        ],
        { min: 8, max: 12 },
      ).suggestedReps,
    ).toBe(10);
  });
});
