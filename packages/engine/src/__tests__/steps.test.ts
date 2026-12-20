import { describe, expect, it } from 'vitest';
import {
  buildLocalDayWindow,
  computeStepStreak,
  computeStepsOverview,
  estimateStepsCalories,
  getStepGoalForActivityLevel,
  normalizeDailyStepEntries,
  toLocalDayKey,
} from '../steps';

describe('steps tracking engine math', () => {
  it('maps activity levels to deterministic engine step goals', () => {
    expect(getStepGoalForActivityLevel('sedentary')).toBe(6000);
    expect(getStepGoalForActivityLevel('light')).toBe(8000);
    expect(getStepGoalForActivityLevel('moderate')).toBe(10000);
    expect(getStepGoalForActivityLevel('very_active')).toBe(12000);
    expect(getStepGoalForActivityLevel('athlete')).toBe(12000);
    expect(getStepGoalForActivityLevel(null)).toBe(8000);
  });

  it('keeps 23:50 and 00:10 on correct local calendar days across time zones', () => {
    // 2026-12-20 00:10 IST = 2026-12-19 18:40 UTC (UTC would wrongly say Dec 19!)
    const istEarly = new Date('2026-12-19T18:40:00.000Z');
    expect(toLocalDayKey(istEarly, 'Asia/Kolkata')).toBe('2026-12-20');
    expect(toLocalDayKey(istEarly, 'UTC')).toBe('2026-12-19');

    // 2026-12-19 23:50 IST = 2026-12-19 18:20 UTC
    const istLate = new Date('2026-12-19T18:20:00.000Z');
    expect(toLocalDayKey(istLate, 'Asia/Kolkata')).toBe('2026-12-19');

    // Travel shift: same instant is Dec 19 in Los Angeles, Dec 20 in Tokyo
    const travelInstant = new Date('2026-12-19T20:00:00.000Z');
    expect(toLocalDayKey(travelInstant, 'America/Los_Angeles')).toBe('2026-12-19');
    expect(toLocalDayKey(travelInstant, 'Asia/Tokyo')).toBe('2026-12-20');
  });

  it('builds contiguous local day windows ending on referenceDay', () => {
    const w7 = buildLocalDayWindow('2026-12-20', 7);
    expect(w7).toHaveLength(7);
    expect(w7[0]).toBe('2026-12-14');
    expect(w7[6]).toBe('2026-12-20');
  });

  it('never silently overwrites a measured entry with a manual entry on the same day', () => {
    const map = normalizeDailyStepEntries([
      { day: '2026-12-20', steps: 9200, source: 'health_connect' },
      { day: '2026-12-20', steps: 5000, source: 'manual' },
    ]);
    expect(map.get('2026-12-20')).toEqual({ steps: 9200, source: 'health_connect' });

    const map2 = normalizeDailyStepEntries([
      { day: '2026-12-20', steps: 5000, source: 'manual' },
      { day: '2026-12-20', steps: 9200, source: 'health_connect' },
    ]);
    expect(map2.get('2026-12-20')).toEqual({ steps: 9200, source: 'health_connect' });
  });

  it('computes a gentle non-shaming streak that keeps yesterday active before today finishes', () => {
    const streak = computeStepStreak({
      entries: [
        { day: '2026-12-17', steps: 8500, source: 'health_connect' },
        { day: '2026-12-18', steps: 9000, source: 'health_connect' },
        { day: '2026-12-19', steps: 8200, source: 'health_connect' },
        { day: '2026-12-20', steps: 1200, source: 'health_connect' },
      ],
      goal: 8000,
      referenceDay: '2026-12-20',
    });
    expect(streak.todayHitGoal).toBe(false);
    expect(streak.currentStreakDays).toBe(3);
    expect(streak.longestStreakDays).toBe(3);
    expect(streak.encouragement).toContain('3-day streak is still active');
  });

  it('hides separate steps calorie estimate when hideCalories is true or weight is missing', () => {
    expect(
      estimateStepsCalories({ steps: 10000, weightKg: 70, hideCalories: false }),
    ).toBe(400);
    expect(
      estimateStepsCalories({ steps: 10000, weightKg: 70, hideCalories: true }),
    ).toBeNull();
    expect(
      estimateStepsCalories({ steps: 10000, weightKg: null, hideCalories: false }),
    ).toBeNull();
    expect(
      estimateStepsCalories({ steps: 0, weightKg: 70, hideCalories: false }),
    ).toBeNull();
  });

  it('computes 7d and 30d averages, days at goal, and hides calories for blocked/sensitive users', () => {
    const summary = computeStepsOverview({
      entries: [
        { day: '2026-12-18', steps: 10000, source: 'health_connect' },
        { day: '2026-12-19', steps: 6000, source: 'manual' },
        { day: '2026-12-20', steps: 8000, source: 'health_connect' },
      ],
      goal: 8000,
      referenceDay: '2026-12-20',
      weightKg: 70,
      hideCalories: true,
    });
    expect(summary.todaySteps).toBe(8000);
    expect(summary.todayEstimatedCalories).toBeNull();
    expect(summary.last7Days.daysWithData).toBe(3);
    expect(summary.last7Days.averageSteps).toBe(8000);
    expect(summary.last7Days.daysAtGoal).toBe(2);
    expect(summary.last30Days.daysWithData).toBe(3);
    expect(summary.last30Days.daysAtGoal).toBe(2);
  });
});
