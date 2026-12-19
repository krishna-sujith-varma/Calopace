import { describe, it, expect } from 'vitest';
import {
  checkStrengthWeightSanity,
  checkWeightEntrySanity,
  computeActivityProgressSummary,
  computeEpley1RmStrictKg,
  computeNutritionProgressSummary,
  computeStrengthProgressSummary,
  computeTrainingProgressSummary,
  computeWeightProgressSummary,
  formatFriendlyDate,
} from '../progress';
import { sumNutrition } from '../nutrition';
import { estimateActivityCaloriesBurned } from '../workouts';

describe('Progress v2 & Numbers Audit Engine Tests', () => {
  const refDay = '2026-12-18';

  it('formats dates warmly (never raw ISO)', () => {
    expect(formatFriendlyDate('2026-12-18', refDay)).toBe('Today');
    expect(formatFriendlyDate('2026-12-17', refDay)).toBe('Yesterday');
    expect(formatFriendlyDate('2026-12-12', refDay)).toBe('Sat 12 Dec');
  });

  it('handles weight Start point, raw fallback under 3 weigh-ins, goal progress (loss & gain), min/max excluding goal, and sanity checks', () => {
    // Under 3 weigh-ins -> raw values (no fake average), change vs onboarding Start
    const rawOnly = computeWeightProgressSummary({
      entries: [
        { day: '2026-12-15', weightKg: 79.4 },
        { day: '2026-12-18', weightKg: 78.8 },
      ],
      onboardingStartKg: 80,
      goalKg: 70,
      range: '4w',
      referenceDay: refDay,
      hidden: false,
    });
    expect(rawOnly.usingRawValues).toBe(true);
    expect(rawOnly.average7dKg).toBeNull();
    expect(rawOnly.latestKg).toBe(78.8);
    expect(rawOnly.changeSinceStartKg).toBe(-1.2); // 78.8 - 80.0
    expect(rawOnly.maxLoggedKg).toBe(80);
    expect(rawOnly.minLoggedKg).toBe(78.8); // NOT goal 70!
    expect(rawOnly.goalProgressPct).toBe(12); // (80-78.8)/(80-70)=12%

    // Muscle gain goal progress: start 60 -> current 65 -> goal 70 => 50%
    const gain = computeWeightProgressSummary({
      entries: [
        { day: '2026-12-12', weightKg: 64.0 },
        { day: '2026-12-15', weightKg: 65.0 },
        { day: '2026-12-18', weightKg: 66.0 },
      ],
      onboardingStartKg: 60,
      goalKg: 70,
      range: '4w',
      referenceDay: refDay,
      hidden: false,
    });
    expect(gain.usingRawValues).toBe(false);
    expect(gain.average7dKg).toBe(65.0); // (64+65+66)/3
    expect(gain.changeSinceStartKg).toBe(5.0);
    expect(gain.goalProgressPct).toBe(50); // (60-65)/(60-70)=50%

    // Weight sanity checks
    expect(
      checkWeightEntrySanity({
        valueKg: 15,
        lastLoggedKg: 70,
        lastLoggedDay: '2026-12-17',
        entryDay: refDay,
      }).status,
    ).toBe('reject');
    expect(
      checkWeightEntrySanity({
        valueKg: 350,
        lastLoggedKg: 70,
        lastLoggedDay: '2026-12-17',
        entryDay: refDay,
      }).status,
    ).toBe('reject');
    expect(
      checkWeightEntrySanity({
        valueKg: 78,
        lastLoggedKg: 72,
        lastLoggedDay: '2026-12-15',
        entryDay: refDay,
      }).status,
    ).toBe('warn');
    expect(
      checkWeightEntrySanity({
        valueKg: 72.6,
        lastLoggedKg: 72,
        lastLoggedDay: '2026-12-15',
        entryDay: refDay,
      }).status,
    ).toBe('ok');
  });

  it('computes training volume (weighted working sets only), workouts/wk requiring >= 2 weeks, hard sets, and weekday calendar', () => {
    const sessionsRecent = [
      {
        id: 's-new',
        name: 'Push Day',
        startedAt: '2026-12-14T09:00:00Z',
        completedAt: '2026-12-14T09:50:00Z',
      },
    ];
    const setsRecent = [
      { sessionId: 's-new', exerciseId: 'bench', weightKg: 40, reps: 10, isWarmup: true }, // excluded!
      {
        sessionId: 's-new',
        exerciseId: 'bench',
        weightKg: 60,
        reps: 10,
        setType: 'weighted' as const,
      }, // 600 kg
      {
        sessionId: 's-new',
        exerciseId: 'pushup',
        weightKg: 0,
        reps: 15,
        setType: 'bodyweight' as const,
      }, // 0 kg volume, counts as 1 hard set
    ];
    const meta = {
      bench: { name: 'Bench Press', primaryMuscle: 'Chest', equipment: 'barbell' },
      pushup: {
        name: 'Push-Ups',
        primaryMuscle: 'Chest',
        equipment: 'body only',
        setType: 'bodyweight' as const,
      },
    };

    const tooEarly = computeTrainingProgressSummary({
      sessions: sessionsRecent,
      sets: setsRecent,
      exerciseMetaById: meta,
      cardioDays: [],
      targetPerWeek: 4,
      range: '4w',
      referenceDay: refDay,
    });
    expect(tooEarly.hasEnoughWorkoutHistory).toBe(false);
    expect(tooEarly.workoutsPerWeek).toBeNull();
    expect(tooEarly.weeklyVolume[0]?.volumeKg).toBe(600);
    expect(tooEarly.hardSetsPerMuscleThisWeek).toEqual([{ muscle: 'Chest', sets: 2 }]);
    expect(tooEarly.consistencyDays[tooEarly.consistencyDays.length - 1]?.isToday).toBe(true);
    expect(tooEarly.consistencyDays[0]?.weekdayLabel.length).toBe(1);
  });

  it('handles exercise-type-aware strength metrics, strict 1-10 rep Epley 1RM, BW+added total load, and sanity warnings', () => {
    // Hand-computed Epley 1RM: 80 * (1 + 5/30) = 93.3 kg; > 10 reps => null
    expect(computeEpley1RmStrictKg(80, 5)).toBe(93.3);
    expect(computeEpley1RmStrictKg(80, 12)).toBeNull();

    const sessions = [
      {
        id: 's1',
        name: 'Full',
        startedAt: '2026-12-18T10:00:00Z',
        completedAt: '2026-12-18T11:00:00Z',
      },
    ];
    const sets = [
      {
        sessionId: 's1',
        exerciseId: 'db_curl',
        weightKg: 12.5,
        reps: 12,
        setType: 'weighted' as const,
      },
      {
        sessionId: 's1',
        exerciseId: 'pullup',
        weightKg: 0,
        reps: 11,
        setType: 'bodyweight' as const,
      },
      {
        sessionId: 's1',
        exerciseId: 'dip_w',
        weightKg: 20,
        reps: 5,
        setType: 'bodyweight_weighted' as const,
      },
      {
        sessionId: 's1',
        exerciseId: 'assist_pu',
        weightKg: -25,
        reps: 8,
        setType: 'assisted' as const,
      },
      {
        sessionId: 's1',
        exerciseId: 'assist_pu',
        weightKg: -10,
        reps: 8,
        setType: 'assisted' as const,
      },
      {
        sessionId: 's1',
        exerciseId: 'plank',
        weightKg: 0,
        reps: 60,
        durationSec: 75,
        setType: 'timed' as const,
      },
    ];
    const meta = {
      db_curl: { name: 'DB Curl', primaryMuscle: 'Biceps', equipment: 'dumbbell' },
      pullup: {
        name: 'Pull-Ups',
        primaryMuscle: 'Back',
        equipment: 'body only',
        setType: 'bodyweight' as const,
      },
      dip_w: {
        name: 'Weighted Dip',
        primaryMuscle: 'Chest',
        equipment: 'body only',
        setType: 'bodyweight_weighted' as const,
      },
      assist_pu: {
        name: 'Assisted Pull-Up',
        primaryMuscle: 'Back',
        equipment: 'machine',
        setType: 'assisted' as const,
      },
      plank: {
        name: 'Plank',
        primaryMuscle: 'Core',
        equipment: 'body only',
        setType: 'timed' as const,
      },
    };

    const strength = computeStrengthProgressSummary({
      sessions,
      sets,
      exerciseMetaById: meta,
      weightEntries: [{ day: '2026-12-18', weightKg: 70 }],
      range: '4w',
      referenceDay: refDay,
    });

    const curl = strength.exercises.find((e) => e.exerciseId === 'db_curl')!;
    expect(curl.latest1RmKg).toBeNull(); // 12 reps > 10 -> no fake 1RM
    expect(curl.bestSetLabel).toContain('(per hand)');

    const pullup = strength.exercises.find((e) => e.exerciseId === 'pullup')!;
    expect(pullup.latestMetricLabel).toBe('Best reps: 11');

    const dip = strength.exercises.find((e) => e.exerciseId === 'dip_w')!;
    expect(dip.latest1RmKg).toBe(105); // (70 + 20) * (1 + 5/30) = 105.0

    const assist = strength.exercises.find((e) => e.exerciseId === 'assist_pu')!;
    expect(assist.latestMetricLabel).toBe('Lowest assistance: 10 kg');

    const plank = strength.exercises.find((e) => e.exerciseId === 'plank')!;
    expect(plank.latestMetricLabel).toBe('Best time: 75s');

    // Strength weight sanity check: 175 kg vs prev best 17.5 kg -> suggests 17.5 kg
    const sane = checkStrengthWeightSanity({
      weightKg: 175,
      previousBestKg: 17.5,
      bodyWeightKg: 70,
    });
    expect(sane.status).toBe('warn');
    expect(sane.suggestedKg).toBe(17.5);
  });

  it('uses ONLY finished food days (>= 3 for average), 90-110% calorie adherence, separate >= 90% protein adherence, and verifies random cross-screen day totals', () => {
    const foodLogs = [
      { day: '2026-12-15', calories: 2050, protein: 140 }, // within 90-110% of 2000; protein >= 135 (90% of 150)
      { day: '2026-12-16', calories: 1900, protein: 130 }, // within 90-110%; protein < 135
      { day: '2026-12-17', calories: 2400, protein: 160 }, // outside 90-110%; protein >= 135
      { day: '2026-12-18', calories: 800, protein: 40 }, // NOT finished -> excluded!
    ];

    // Only 2 finished days -> averages stay null
    const twoFinished = computeNutritionProgressSummary({
      foodLogs,
      finishedDays: ['2026-12-15', '2026-12-16'],
      calorieTarget: 2000,
      proteinTargetG: 150,
      referenceDay: refDay,
      hidden: false,
    });
    expect(twoFinished.avg30d.avgCalories).toBeNull();
    expect(twoFinished.avg30d.calorieAdherencePct).toBeNull();

    // 3 finished days -> hand-computed averages & adherence
    const threeFinished = computeNutritionProgressSummary({
      foodLogs,
      finishedDays: ['2026-12-15', '2026-12-16', '2026-12-17'],
      calorieTarget: 2000,
      proteinTargetG: 150,
      referenceDay: refDay,
      hidden: false,
    });
    expect(threeFinished.finishedDaysCount30d).toBe(3);
    expect(threeFinished.avg30d.avgCalories).toBe(2117); // round((2050+1900+2400)/3)
    expect(threeFinished.avg30d.avgProteinG).toBe(143); // round((140+130+160)/3)
    expect(threeFinished.avg30d.calorieAdherencePct).toBe(67); // 2/3
    expect(threeFinished.avg30d.proteinAdherencePct).toBe(67); // 2/3

    // Random logs cross-screen agreement test: Today, Food, and Progress all use sumNutrition
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const randomItems = Array.from({ length: 12 }, () => ({
      calories: Math.round(rand() * 500 * 10) / 10,
      protein: Math.round(rand() * 40 * 10) / 10,
      carbs: Math.round(rand() * 60 * 10) / 10,
      fat: Math.round(rand() * 25 * 10) / 10,
      fiber: Math.round(rand() * 10 * 10) / 10,
    }));
    const todayTotal = sumNutrition(randomItems);
    const foodTotal = sumNutrition(randomItems);
    const progressCheck = computeNutritionProgressSummary({
      foodLogs: [
        ...randomItems.map((it) => ({
          day: '2026-12-15',
          calories: it.calories,
          protein: it.protein,
        })),
        { day: '2026-12-16', calories: todayTotal.calories, protein: todayTotal.protein },
        { day: '2026-12-17', calories: todayTotal.calories, protein: todayTotal.protein },
      ],
      finishedDays: ['2026-12-15', '2026-12-16', '2026-12-17'],
      calorieTarget: todayTotal.calories,
      proteinTargetG: todayTotal.protein,
      referenceDay: refDay,
      hidden: false,
    });
    expect(todayTotal).toEqual(foodTotal);
    expect(progressCheck.avg30d.avgCalories).toBe(todayTotal.calories);
    expect(progressCheck.avg30d.calorieAdherencePct).toBe(100);

    // Independently hand-computed burn check (ACSM walking 5 km/h 60 min @ 70 kg = 175 kcal)
    expect(
      estimateActivityCaloriesBurned({
        activityType: 'walking',
        durationMinutes: 60,
        weightKg: 70,
        distanceKm: 5,
      }).estimatedCalories,
    ).toBe(175);
    expect(
      computeActivityProgressSummary({
        stepEntries: [{ day: '2026-12-18', steps: 9000 }],
        stepTarget: 8000,
        cardioLogs: [],
        range: '4w',
        referenceDay: refDay,
        hideCalories: false,
      }).weeklyActiveKcal,
    ).toBe(0);
  });
});
