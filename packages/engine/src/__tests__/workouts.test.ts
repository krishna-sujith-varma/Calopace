import { describe, it, expect } from 'vitest';
import {
  screen,
  calculateTargets,
  adaptWeekly,
  nextTarget,
  splitFor,
  splitTemplatesFor,
  recommendSplit,
  buildWorkouts,
  buildPlan,
  buildWarmupSets,
  check48HourRecovery,
  computePersonalRecords,
  computeRestTimerRemainingSec,
  computeWeeklyMuscleVolume,
  displayWeightToKg,
  estimateActivityCaloriesBurned,
  estimateCardioCaloriesBurned,
  ACTIVITY_COMPENDIUM_TABLE,
  CARDIO_PICKER_ACTIVITIES,
  dbCategoryForCardioActivity,
  kgToDisplayWeight,
  rescheduleMissedDay,
  restTimeForExercise,
  stepWeightKg,
  suggestDeload,
  suggestExerciseSwaps,
  suggestNextWorkoutType,
  summarizeWorkoutSessionAndPrs,
  computeEpley1RmKg,
  weeklySlope,
  WEEKLY_SET_TARGETS,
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

describe('Batch 3B Split Engine & Training Logic', () => {
  const expandedLib: Exercise[] = [
    ...lib,
    mk('bb_bench', 'Barbell Bench Press', 'chest', 'barbell', 'compound'),
    mk('push_up', 'Push-Up', 'chest', 'body only', 'compound'),
    mk('bb_squat', 'Barbell Back Squat', 'quadriceps', 'barbell', 'compound'),
    mk('glute_bridge', 'Glute Bridge', 'glutes', 'body only', 'compound'),
    mk('calf_raise', 'Standing Calf Raise', 'calves', 'body only', 'isolation'),
    mk('face_pull', 'Cable Face Pull', 'shoulders', 'cable', 'isolation'),
  ];

  it('recommendSplit tests every rule combination (days, <40 min, beginner vs intermediate/advanced, bro trade-offs)', () => {
    const experiences = ['beginner', 'intermediate', 'advanced'] as const;
    const goals = ['fat_loss', 'maintenance', 'muscle_gain'] as const;

    for (const exp of experiences) {
      for (const goal of goals) {
        // 2 days = always full_body
        expect(recommendSplit(2, 60, exp, goal).recommended).toBe('full_body');

        // Under 40 min = always full_body or upper_lower
        for (const d of [2, 3, 4, 5, 6]) {
          const shortRes = recommendSplit(d, 35, exp, goal);
          expect(['full_body', 'upper_lower']).toContain(shortRes.recommended);
        }

        // Beginner never recommended bro
        for (const d of [2, 3, 4, 5, 6]) {
          const rec = recommendSplit(d, 60, 'beginner', goal);
          expect(rec.recommended).not.toBe('bro');
        }
      }
    }

    // 3 days: beginner = full_body, intermediate+ = ppl
    expect(recommendSplit(3, 60, 'beginner', 'muscle_gain').recommended).toBe('full_body');
    expect(recommendSplit(3, 60, 'intermediate', 'muscle_gain').recommended).toBe('ppl');
    expect(recommendSplit(3, 60, 'advanced', 'fat_loss').recommended).toBe('ppl');

    // 4 days: upper_lower
    expect(recommendSplit(4, 60, 'beginner', 'fat_loss').recommended).toBe('upper_lower');
    expect(recommendSplit(4, 60, 'intermediate', 'muscle_gain').recommended).toBe('upper_lower');

    // 5 days: intermediate+ = ppl_ul with bro in alternatives
    const fiveInt = recommendSplit(5, 60, 'intermediate', 'muscle_gain');
    expect(fiveInt.recommended).toBe('ppl_ul');
    expect(fiveInt.alternatives).toContain('bro');

    // 6 days: intermediate+ = ppl (PPL x2)
    const sixAdv = recommendSplit(6, 60, 'advanced', 'muscle_gain');
    expect(sixAdv.recommended).toBe('ppl');
    expect(splitTemplatesFor('ppl', 6)).toEqual(['push', 'pull', 'legs', 'push', 'pull', 'legs']);

    // Bro option always exposes explicit trade-offs & 5-day body-part schedule
    const broOpt = fiveInt.options.find((o) => o.id === 'bro');
    expect(broOpt?.tradeOff).toMatch(/once a week/i);
    expect(broOpt?.tradeOff).toMatch(/60\+ minutes/i);
    expect(splitTemplatesFor('bro', 5)).toEqual([
      'bro_chest',
      'bro_back',
      'bro_shoulders',
      'bro_arms',
      'bro_legs',
    ]);

    const broBuilt = buildWorkouts(
      { ...baseProfile, trainingDaysPerWeek: 5, selectedSplit: 'bro', level: 'intermediate' },
      expandedLib,
    );
    expect(broBuilt).toHaveLength(5);
  });

  it('weekly muscle sets follow beginner 6-10, intermediate 10-16, advanced 12-20 landmarks', () => {
    expect(WEEKLY_SET_TARGETS.beginner).toEqual({ min: 6, max: 10 });
    expect(WEEKLY_SET_TARGETS.intermediate).toEqual({ min: 10, max: 16 });
    expect(WEEKLY_SET_TARGETS.advanced).toEqual({ min: 12, max: 20 });

    const sets = Array.from({ length: 8 }, () => ({ exerciseId: 'db_bench' }));
    const begVol = computeWeeklyMuscleVolume(sets, expandedLib, 'beginner');
    const intVol = computeWeeklyMuscleVolume(sets, expandedLib, 'intermediate');

    expect(begVol[0]).toMatchObject({ muscle: 'chest', sets: 8, status: 'optimal' });
    expect(intVol[0]).toMatchObject({ muscle: 'chest', sets: 8, status: 'below' });
  });

  it('caps double progression when set RPE exceeds the RPE cap', () => {
    const highRpe = nextTarget(
      'bb_bench',
      [
        { setNumber: 1, weightKg: 60, reps: 12, rpe: 9.5 },
        { setNumber: 2, weightKg: 60, reps: 12, rpe: 10 },
      ],
      { min: 8, max: 12 },
      9.0,
    );
    expect(highRpe.rpeCapped).toBe(true);
    expect(highRpe.suggestedWeightKg).toBe(60);

    const controlled = nextTarget(
      'bb_bench',
      [
        { setNumber: 1, weightKg: 60, reps: 12, rpe: 8 },
        { setNumber: 2, weightKg: 60, reps: 12, rpe: 8.5 },
      ],
      { min: 8, max: 12 },
      9.0,
    );
    expect(controlled.rpeCapped).toBe(false);
    expect(controlled.suggestedWeightKg).toBe(62.5);
  });

  it('generates warm-ups, rest durations, 48h recovery blocks, rescheduling, deloads, swaps & PRs', () => {
    // Warm-up for first compound only
    const warmups = buildWarmupSets(80, true);
    expect(warmups).toHaveLength(3);
    expect(warmups[0]!.weightKg).toBe(40);
    expect(buildWarmupSets(80, false)).toEqual([]);

    // Rest times by exercise type
    expect(restTimeForExercise(expandedLib.find((e) => e.id === 'bb_squat')!)).toBe(150);
    expect(restTimeForExercise(expandedLib.find((e) => e.id === 'db_bench')!)).toBe(120);
    expect(restTimeForExercise(expandedLib.find((e) => e.id === 'db_curl')!)).toBe(75);
    expect(restTimeForExercise(expandedLib.find((e) => e.id === 'calf_raise')!)).toBe(60);

    // 48h same-muscle block
    const nowIso = '2026-12-02T12:00:00.000Z';
    const recBlocked = check48HourRecovery(
      ['chest'],
      [{ muscle: 'chest', trainedAtIso: '2026-12-01T18:00:00.000Z' }],
      nowIso,
    );
    expect(recBlocked.canTrainWithoutWarning).toBe(false);
    const recOk = check48HourRecovery(
      ['chest'],
      [{ muscle: 'chest', trainedAtIso: '2026-11-30T10:00:00.000Z' }],
      nowIso,
    );
    expect(recOk.canTrainWithoutWarning).toBe(true);

    // Reschedule missed day safely avoiding <48h muscle overlap
    const days = buildWorkouts(
      {
        ...baseProfile,
        trainingDaysPerWeek: 3,
        level: 'intermediate',
        equipment: ['dumbbell', 'barbell', 'cable'],
      },
      expandedLib,
    );
    const resched = rescheduleMissedDay(days, [], ['chest', 'shoulders'], 1);
    expect(resched?.recommendedDayIndex).toBe(1); // skips push (day 0) because chest was within 48h -> recommends pull

    // Deload triggers on 4-6 weeks OR 2 regression sessions
    expect(
      suggestDeload({ weeksSinceDeload: 4, consecutiveRegressionSessions: 0 }).shouldDeload,
    ).toBe(true);
    expect(
      suggestDeload({ weeksSinceDeload: 1, consecutiveRegressionSessions: 2 }).shouldDeload,
    ).toBe(true);
    expect(
      suggestDeload({ weeksSinceDeload: 2, consecutiveRegressionSessions: 0 }).shouldDeload,
    ).toBe(false);

    // Exercise swap: same muscle, allowed equipment, injury-safe
    const chestSwap = suggestExerciseSwaps(
      expandedLib.find((e) => e.id === 'db_bench')!,
      expandedLib,
      { equipment: ['dumbbell'], experience: 'beginner', injuries: [] },
    );
    expect(chestSwap.map((e) => e.id)).toContain('push_up');
    expect(chestSwap.map((e) => e.id)).not.toContain('bb_bench'); // barbell not allowed

    // Shoulder injury blocks overhead press swap
    const shoulderSwap = suggestExerciseSwaps(
      expandedLib.find((e) => e.id === 'db_lat_raise')!,
      expandedLib,
      { equipment: ['dumbbell', 'cable'], experience: 'beginner', injuries: ['shoulder'] },
    );
    expect(shoulderSwap.map((e) => e.id)).not.toContain('db_ohp');

    // Personal records
    const prs = computePersonalRecords([
      { weightKg: 60, reps: 10 },
      { weightKg: 70, reps: 5 },
    ]);
    expect(prs).toEqual({
      bestWeightKg: 70,
      bestRepsAtBestWeight: 5,
      bestVolumeSetKg: 600,
      estimated1RmKg: 81.7,
    });

    // Cardio burn estimates NEVER add to eating budget
    const runBurn = estimateCardioCaloriesBurned({
      activityType: 'running',
      durationMinutes: 30,
      weightKg: 70,
      distanceKm: 5,
    });
    expect(runBurn.isEstimate).toBe(true);
    expect(runBurn.addToFoodBudget).toBe(false);
    expect(runBurn.estimatedCalories).toBeGreaterThan(250);
  });

  it('converts kg/lb cleanly with plate stepping, suggests least-recently-trained workout, tracks timestamp rest timer, and excludes warm-ups from PRs', () => {
    // 1. Unit conversion & plate stepping
    expect(kgToDisplayWeight(100, 'lb')).toBeCloseTo(220.5, 1);
    expect(displayWeightToKg(220.462, 'lb')).toBeCloseTo(100, 1);
    expect(stepWeightKg(40, 'kg', 1)).toBe(42.5);
    expect(stepWeightKg(40, 'kg', -1)).toBe(37.5);
    const bumpedLbKg = stepWeightKg(45.36, 'lb', 1); // 100 lb -> 105 lb -> ~47.63 kg
    expect(kgToDisplayWeight(bumpedLbKg, 'lb')).toBeCloseTo(105, 0);
    // Assisted negative weight
    expect(stepWeightKg(-20, 'kg', -1, 'assisted')).toBe(-22.5);
    expect(stepWeightKg(-2.5, 'kg', 1, 'assisted')).toBe(0);

    // 2. History-driven split suggestion (ignores weekday)
    const suggested = suggestNextWorkoutType('ppl', [
      { name: 'Push Day', completedAt: '2026-12-02T10:00:00Z', startedAt: '2026-12-02T09:15:00Z' },
      { name: 'Pull Day', completedAt: '2026-11-28T10:00:00Z', startedAt: '2026-11-28T09:15:00Z' },
      { name: 'Legs Day', completedAt: '2026-12-01T10:00:00Z', startedAt: '2026-12-01T09:15:00Z' },
    ]);
    expect(suggested.suggestedType).toBe('Pull');

    // 3. Rest timer surviving app background / screen-off
    expect(computeRestTimerRemainingSec(100_000, 55_000)).toBe(45);
    expect(computeRestTimerRemainingSec(100_000, 105_000)).toBe(0);

    // 4. PR detection excludes warm-up sets even if heavy!
    const summary = summarizeWorkoutSessionAndPrs({
      durationSec: 1800,
      unit: 'kg',
      priorHistoricalSets: [
        { exerciseId: 'row', weightKg: 60, reps: 8, isWarmup: false },
        { exerciseId: 'row', weightKg: 100, reps: 1, isWarmup: true }, // prior warm-up excluded!
      ],
      sessionSets: [
        // Huge warm-up MUST NOT trigger PR or volume
        { exerciseId: 'row', exerciseName: 'Barbell Row', weightKg: 90, reps: 5, isWarmup: true },
        // Working set beats 60kg x 8 (e1RM = 62.5*(1+10/30)=83.3 vs prior 76.0)
        {
          exerciseId: 'row',
          exerciseName: 'Barbell Row',
          weightKg: 62.5,
          reps: 10,
          isWarmup: false,
        },
        {
          exerciseId: 'plank',
          exerciseName: 'Plank',
          setType: 'timed',
          weightKg: 0,
          reps: 65,
          durationSec: 65,
          isWarmup: false,
        },
      ],
    });
    expect(summary.workingSetsCount).toBe(2);
    expect(summary.warmupSetsCount).toBe(1);
    expect(summary.totalVolumeKg).toBe(625);
    expect(summary.prs.some((p) => p.kind === 'heaviest_weight' && p.value === 62.5)).toBe(true);
    expect(summary.prs.some((p) => p.kind === 'estimated_1rm')).toBe(true);
    expect(summary.prs.some((p) => p.kind === 'best_duration' && p.value === 65)).toBe(true);
    expect(summary.prs.some((p) => p.value === 90)).toBe(false);
  });

  it('PART 1 CALORIES BURNED: verifies 4-tier hierarchy, ACSM sanity vectors, Compendium codes, strength working time, and property invariants', () => {
    // 1. Sanity vector: running 5 km in 30 min -> 5.0 kcal/kg above resting (ACSM Running)
    const run60 = estimateActivityCaloriesBurned({
      activityType: 'running',
      durationMinutes: 30,
      weightKg: 60,
      distanceKm: 5,
    });
    const run70 = estimateActivityCaloriesBurned({
      activityType: 'running',
      durationMinutes: 30,
      weightKg: 70,
      distanceKm: 5,
    });
    expect(run60.method).toBe('acsm_running');
    expect(run60.estimatedCalories).toBe(300);
    expect(run70.estimatedCalories).toBe(350);
    expect(run70.minCalories).toBe(298);
    expect(run70.maxCalories).toBe(403);
    expect(run70.rangeLabel).toContain('298');
    expect(run70.rangeLabel).toContain('403');
    expect(run70.sourceLabel).toMatch(/ACSM running/i);
    expect(run70.addToFoodBudget).toBe(false);

    // 2. Sanity vector: walking 5 km/h for 60 min at 70 kg -> 175 kcal above resting (ACSM Walking)
    const walk70 = estimateActivityCaloriesBurned({
      activityType: 'walking',
      durationMinutes: 60,
      weightKg: 70,
      distanceKm: 5,
    });
    expect(walk70.method).toBe('acsm_walking');
    expect(walk70.estimatedCalories).toBe(175);
    expect(walk70.sourceLabel).toMatch(/ACSM walking/i);

    // 3. Sanity vector: cycling 16-19 km/h for 30 min at 70 kg -> Compendium 01020 (6.8 METs -> 213 kcal net)
    const cycle70 = estimateActivityCaloriesBurned({
      activityType: 'cycling',
      durationMinutes: 30,
      weightKg: 70,
      distanceKm: 9,
    });
    expect(cycle70.method).toBe('cycling_speed_band');
    expect(cycle70.compendiumCode).toBe('01020');
    expect(cycle70.estimatedCalories).toBe(213);

    // 4. Hierarchy #1: measured active calories from Health Connect / watch overrides formula
    const measured = estimateActivityCaloriesBurned({
      activityType: 'running',
      durationMinutes: 30,
      weightKg: 70,
      distanceKm: 5,
      measuredActiveCalories: 312,
    });
    expect(measured.method).toBe('measured');
    expect(measured.isEstimate).toBe(false);
    expect(measured.estimatedCalories).toBe(312);
    expect(measured.sourceLabel).toBe('from your phone or watch');
    expect(measured.addToFoodBudget).toBe(false);

    // 5. Compendium METs for Cricket (15150), Badminton (15020), Football (15610)
    const cricket = estimateActivityCaloriesBurned({
      activityType: 'cricket',
      durationMinutes: 60,
      weightKg: 70,
      intensity: 'moderate',
    });
    expect(cricket.compendiumCode).toBe('15150');
    expect(cricket.estimatedCalories).toBe(279);
    const badminton = estimateActivityCaloriesBurned({
      activityType: 'badminton',
      durationMinutes: 45,
      weightKg: 70,
      intensity: 'moderate',
    });
    expect(badminton.compendiumCode).toBe('15020');
    expect(badminton.estimatedCalories).toBe(331);
    const football = estimateActivityCaloriesBurned({
      activityType: 'football',
      durationMinutes: 60,
      weightKg: 70,
      intensity: 'moderate',
    });
    expect(football.compendiumCode).toBe('15610');
    expect(football.estimatedCalories).toBe(441);

    // DB mapping compatibility for Postgres CHECK constraint
    expect(dbCategoryForCardioActivity('cricket')).toBe('sports');
    expect(dbCategoryForCardioActivity('badminton')).toBe('sports');
    expect(dbCategoryForCardioActivity('football')).toBe('sports');
    expect(dbCategoryForCardioActivity('treadmill')).toBe('running');
    expect(dbCategoryForCardioActivity('pilates')).toBe('yoga');
    expect(CARDIO_PICKER_ACTIVITIES.length).toBeGreaterThanOrEqual(21);

    // 6. Hierarchy #4: Strength MET applied to working time only (NOT bloated wall-clock stay)
    const strengthWorking = estimateActivityCaloriesBurned({
      activityType: 'strength',
      durationMinutes: 90,
      weightKg: 70,
      workingSetsCount: 10,
      intensity: 'moderate',
    });
    expect(strengthWorking.method).toBe('strength_working_time');
    expect(strengthWorking.compendiumCode).toBe('02052');
    expect(strengthWorking.workingMinutesUsed).toBeCloseTo(22, 1);
    expect(strengthWorking.estimatedCalories).toBe(108);

    // 7. Property invariants across all activities, intensities, weights, and durations
    const weights = [45, 50, 60, 70, 90, 120];
    const durations = [10, 20, 30, 45, 60, 90];
    const intensities = ['easy', 'moderate', 'vigorous'] as const;
    for (const act of Object.keys(ACTIVITY_COMPENDIUM_TABLE) as Array<
      keyof typeof ACTIVITY_COMPENDIUM_TABLE
    >) {
      for (const intensity of intensities) {
        // Monotonic in weight
        for (const dur of durations) {
          let prevKcal = -1;
          for (const w of weights) {
            const res = estimateActivityCaloriesBurned({
              activityType: act,
              durationMinutes: dur,
              weightKg: w,
              intensity,
            });
            expect(Number.isFinite(res.estimatedCalories)).toBe(true);
            expect(res.estimatedCalories).toBeGreaterThanOrEqual(0);
            expect(res.minCalories).toBeGreaterThanOrEqual(0);
            expect(res.maxCalories).toBeGreaterThanOrEqual(res.minCalories);
            expect(res.estimatedCalories).toBeGreaterThanOrEqual(prevKcal);
            expect(res.addToFoodBudget).toBe(false);
            prevKcal = res.estimatedCalories;
          }
        }
        // Monotonic in duration
        let prevDurKcal = -1;
        for (const dur of durations) {
          const res = estimateActivityCaloriesBurned({
            activityType: act,
            durationMinutes: dur,
            weightKg: 70,
            intensity,
          });
          expect(res.estimatedCalories).toBeGreaterThanOrEqual(prevDurKcal);
          prevDurKcal = res.estimatedCalories;
        }
      }
    }

    // Never negative, never NaN for invalid inputs
    const invalidCases = [
      { activityType: 'running' as const, durationMinutes: 0, weightKg: 70 },
      { activityType: 'walking' as const, durationMinutes: -20, weightKg: -50 },
      { activityType: 'cycling' as const, durationMinutes: Number.NaN, weightKg: Number.NaN },
      {
        activityType: 'cricket' as const,
        durationMinutes: Number.POSITIVE_INFINITY,
        weightKg: Number.NaN,
      },
    ];
    for (const c of invalidCases) {
      const res = estimateActivityCaloriesBurned(c);
      expect(Number.isNaN(res.estimatedCalories)).toBe(false);
      expect(res.estimatedCalories).toBeGreaterThanOrEqual(0);
      expect(res.minCalories).toBeGreaterThanOrEqual(0);
      expect(res.maxCalories).toBeGreaterThanOrEqual(res.minCalories);
    }
  });
});

describe('Epley 1RM strict 1-10 rep rule (Project Document 5.5)', () => {
  it('computeEpley1RmKg matches Epley for 1-10 reps and returns 0 above 10', () => {
    expect(computeEpley1RmKg(60, 1)).toBe(60); // single rep = the load itself
    expect(computeEpley1RmKg(60, 5)).toBe(70); // 60 * (1 + 5/30)
    expect(computeEpley1RmKg(60, 10)).toBe(80); // 60 * (1 + 10/30)
    expect(computeEpley1RmKg(60, 11)).toBe(0);
    expect(computeEpley1RmKg(60, 12)).toBe(0);
    expect(computeEpley1RmKg(60, 20)).toBe(0);
    expect(computeEpley1RmKg(0, 5)).toBe(0);
    expect(computeEpley1RmKg(60, 0)).toBe(0);
  });

  it('computePersonalRecords keeps weight and volume records from high-rep sets but no 1RM', () => {
    const prs = computePersonalRecords([
      { weightKg: 40, reps: 12 },
      { weightKg: 50, reps: 3 },
    ]);
    expect(prs).toEqual({
      bestWeightKg: 50,
      bestRepsAtBestWeight: 3,
      bestVolumeSetKg: 480, // 40 kg x 12 still counts as volume
      estimated1RmKg: 55, // only 50 * (1 + 3/30); the 12-rep set is excluded
    });
  });

  it('computePersonalRecords reports 0 estimated 1RM when every set is above 10 reps', () => {
    const prs = computePersonalRecords([{ weightKg: 40, reps: 15 }]);
    expect(prs).not.toBeNull();
    expect(prs!.estimated1RmKg).toBe(0);
    expect(prs!.bestVolumeSetKg).toBe(600);
  });

  it('session summary never claims an estimated-1RM PR from a set above 10 reps', () => {
    const onlyHighRep = summarizeWorkoutSessionAndPrs({
      sessionSets: [{ exerciseId: 'ex_row', exerciseName: 'Row', weightKg: 40, reps: 12 }],
      priorHistoricalSets: [],
      durationSec: 600,
    });
    expect(onlyHighRep.prs.map((p) => p.kind)).not.toContain('estimated_1rm');
    expect(onlyHighRep.prs.map((p) => p.kind)).toContain('heaviest_weight');

    // A prior 12-rep set no longer sets an inflated 1RM baseline to beat
    const mixed = summarizeWorkoutSessionAndPrs({
      sessionSets: [{ exerciseId: 'ex_row', exerciseName: 'Row', weightKg: 50, reps: 5 }],
      priorHistoricalSets: [{ exerciseId: 'ex_row', weightKg: 40, reps: 12 }],
      durationSec: 600,
    });
    const e1rmPr = mixed.prs.find((p) => p.kind === 'estimated_1rm');
    expect(e1rmPr).toBeDefined();
    expect(e1rmPr!.previousBest).toBeNull();
  });
});
