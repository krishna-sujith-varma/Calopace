import { describe, it, expect } from 'vitest';
import {
  computeWeightProgressSummary,
  computeTrainingProgressSummary,
  computeStrengthProgressSummary,
  computeNutritionProgressSummary,
  computeActivityProgressSummary,
} from '../progress';

describe('Progress v2 Engine Analytics', () => {
  const refDay = '2026-12-18';

  it('computes 7-day rolling weight average, goal line, change since start, and respects range + safety hiding', () => {
    const entries = [
      { day: '2026-10-01', weightKg: 82.0 }, // outside 4w, inside 12w
      { day: '2026-11-24', weightKg: 80.0 },
      { day: '2026-12-12', weightKg: 79.4 },
      { day: '2026-12-15', weightKg: 79.0 },
      { day: '2026-12-18', weightKg: 78.6 },
    ];

    const res4w = computeWeightProgressSummary({
      entries,
      goalKg: 75,
      range: '4w',
      referenceDay: refDay,
      hidden: false,
    });
    expect(res4w.weighInCount).toBe(4);
    expect(res4w.latestKg).toBe(78.6);
    expect(res4w.average7dKg).toBe(79.0); // avg of 79.4, 79.0, 78.6
    expect(res4w.changeSinceStartKg).toBe(-1.4); // 78.6 - 80.0
    expect(res4w.goalKg).toBe(75);

    const resAll = computeWeightProgressSummary({
      entries,
      goalKg: 75,
      range: 'all',
      referenceDay: refDay,
      hidden: false,
    });
    expect(resAll.weighInCount).toBe(5);
    expect(resAll.changeSinceStartKg).toBe(-3.4);

    const hiddenRes = computeWeightProgressSummary({
      entries,
      goalKg: 75,
      range: 'all',
      referenceDay: refDay,
      hidden: true,
    });
    expect(hiddenRes.hidden).toBe(true);
    expect(hiddenRes.rawPoints).toEqual([]);
    expect(hiddenRes.latestKg).toBeNull();
    expect(hiddenRes.goalKg).toBeNull();
  });

  it('computes training weekly volume, workouts/week vs target, hard sets per muscle (excluding warmups), and strength 1RM trajectories', () => {
    const sessions = [
      {
        id: 's1',
        name: 'Push Day',
        startedAt: '2026-12-07T09:00:00Z',
        completedAt: '2026-12-07T09:50:00Z',
      },
      {
        id: 's2',
        name: 'Push Day',
        startedAt: '2026-12-14T09:00:00Z',
        completedAt: '2026-12-14T09:55:00Z',
      },
      {
        id: 's-empty',
        name: 'Cancelled',
        startedAt: '2026-12-16T09:00:00Z',
        completedAt: '2026-12-16T09:05:00Z',
      },
    ];
    const sets = [
      // Warmup MUST NOT count in hard sets or volume
      { sessionId: 's2', exerciseId: 'bench', weightKg: 40, reps: 10, isWarmup: true },
      { sessionId: 's1', exerciseId: 'bench', weightKg: 60, reps: 8, isWarmup: false },
      { sessionId: 's1', exerciseId: 'bench', weightKg: 60, reps: 8, isWarmup: false },
      { sessionId: 's2', exerciseId: 'bench', weightKg: 65, reps: 8, isWarmup: false },
      { sessionId: 's2', exerciseId: 'row', weightKg: 50, reps: 10, isWarmup: false },
    ];
    const meta = {
      bench: { name: 'Barbell Bench Press', primaryMuscle: 'Chest' },
      row: { name: 'Barbell Row', primaryMuscle: 'Back' },
    };

    const training = computeTrainingProgressSummary({
      sessions,
      sets,
      exerciseMetaById: meta,
      cardioDays: ['2026-12-15'],
      targetPerWeek: 4,
      range: '4w',
      referenceDay: refDay,
    });
    expect(training.totalWorkouts).toBe(2);
    expect(training.workoutsPerWeek).toBe(0.5);
    expect(training.weeklyVolume).toHaveLength(2);
    expect(training.weeklyVolume[0]?.volumeKg).toBe(960);
    expect(training.weeklyVolume[1]?.volumeKg).toBe(1020);
    expect(training.hardSetsPerMuscleThisWeek).toEqual([
      { muscle: 'Back', sets: 1 },
      { muscle: 'Chest', sets: 1 },
    ]);
    expect(training.consistencyDays.some((d) => d.day === '2026-12-15' && d.hasCardio)).toBe(true);

    const strength = computeStrengthProgressSummary({
      sessions,
      sets,
      exerciseMetaById: meta,
      range: '4w',
      referenceDay: refDay,
    });
    expect(strength.exercises).toHaveLength(2);
    expect(strength.exercises[0]?.exerciseId).toBe('bench');
    expect(strength.exercises[0]?.points).toHaveLength(2);
    expect(strength.exercises[0]?.latest1RmKg).toBe(82.3); // 65*(1+8/30) = 82.3
  });

  it('computes nutrition averages, adherence rate, and activity steps/calories with safety masking', () => {
    const foodLogs = [
      { day: '2026-12-17', calories: 1000, protein: 70 },
      { day: '2026-12-17', calories: 1100, protein: 80 }, // daily sum = 2100 kcal (within ±15% of 2200)
      { day: '2026-12-18', calories: 2900, protein: 120 }, // over +15% band
    ];

    const nut = computeNutritionProgressSummary({
      foodLogs,
      calorieTarget: 2200,
      proteinTargetG: 150,
      referenceDay: refDay,
      hidden: false,
    });
    expect(nut.avg7d.daysLogged).toBe(2);
    expect(nut.avg7d.avgCalories).toBe(2500);
    expect(nut.avg7d.avgProteinG).toBe(135);
    expect(nut.avg30d.adherenceRatePct).toBe(50);

    const nutHidden = computeNutritionProgressSummary({
      foodLogs,
      calorieTarget: 2200,
      proteinTargetG: 150,
      referenceDay: refDay,
      hidden: true,
    });
    expect(nutHidden.hidden).toBe(true);
    expect(nutHidden.avg7d.avgCalories).toBeNull();
    expect(nutHidden.avg30d.adherenceRatePct).toBeNull();

    const actVisible = computeActivityProgressSummary({
      stepEntries: [
        { day: '2026-12-17', steps: 7000 },
        { day: '2026-12-18', steps: 9000 },
      ],
      stepTarget: 8000,
      cardioLogs: [
        { day: '2026-12-18', estimatedCalories: 350, minCalories: 298, maxCalories: 403 },
      ],
      strengthBurns: [
        { day: '2026-12-17', estimatedCalories: 120, minCalories: 102, maxCalories: 138 },
      ],
      range: '4w',
      referenceDay: refDay,
      hideCalories: false,
    });
    expect(actVisible.averageSteps).toBe(8000);
    expect(actVisible.weeklyActiveKcal).toBe(470);
    expect(actVisible.rangeActiveMinKcal).toBe(400);

    const actHidden = computeActivityProgressSummary({
      stepEntries: [{ day: '2026-12-18', steps: 9000 }],
      stepTarget: 8000,
      cardioLogs: [{ day: '2026-12-18', estimatedCalories: 350 }],
      range: '4w',
      referenceDay: refDay,
      hideCalories: true,
    });
    expect(actHidden.averageSteps).toBe(9000);
    expect(actHidden.weeklyActiveKcal).toBeNull();
  });
});
