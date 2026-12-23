import React from 'react';
import { afterAll, afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SQLite from 'expo-sqlite';
import ProgressScreen from '../../app/(tabs)/progress';
import { ThemeProvider } from '../theme';
import { CURATED_EXERCISE_CATALOG } from '../lib/exerciseSearch';
import { closeLocalDatabase, wipeLocalDatabase } from '../lib/localDb';
import { resetAllUserStores } from '../lib/sessionData';
import {
  completeWorkoutSessionOffline,
  loadAllUserActivityFromLocalDb,
  logCardioOffline,
  logFoodOffline,
  logStepsOffline,
  logWeightOffline,
  logWorkoutSetsBatchOffline,
  saveBodyMeasurementOffline,
  savePrivatePhotoOffline,
  startWorkoutSessionOffline,
  toggleFinishedFoodDayOffline,
} from '../lib/syncEngine';
import { getLocalDayString } from '../lib/syncTypes';
import { useAuthStore } from '../stores/authStore';
import { useTodayStore } from '../stores/todayStore';
import { useProgressStore, useWorkoutStore } from '../stores/userActivityStores';

function makeUser(id: string, email: string) {
  return {
    id,
    email,
    aud: 'authenticated',
    role: 'authenticated',
    app_metadata: {},
    user_metadata: {},
    created_at: '2026-12-01T00:00:00.000Z',
  };
}

function shiftDays(dayIso: string, delta: number): string {
  const ms = Date.parse(`${dayIso}T00:00:00.000Z`) + delta * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

describe('PART 2 Progress v2 Screen, Charts, Safety & Offline Isolation', () => {
  const today = getLocalDayString();

  beforeEach(async () => {
    resetAllUserStores();
    await wipeLocalDatabase();
    useAuthStore.setState({
      user: makeUser('user-prg-a', 'prg-a@calopace.test'),
      sensitiveMode: false,
      safetyStatus: 'cleared',
      allowsCalorieTargets: true,
      allowsWeightTargets: true,
      consents: { health_data: true, ai_processing: true, analytics: false },
      profile: {
        id: 'user-prg-a',
        date_of_birth: '1993-05-10',
        sex: 'male',
        height_cm: 178,
        weight_kg: 80,
        target_weight_kg: 75,
        goal: 'fat_loss',
        activity_level: 'moderate',
        training_days_per_week: 4,
        weigh_in_frequency: 'weekly',
        sensitive_mode: false,
        eating_disorder_history: false,
        pregnancy_or_nursing: false,
        medical_conditions: [],
        injuries: [],
        is_onboarded: true,
      },
    });
    useTodayStore.getState().setTargets({
      calories: 2200,
      protein: 150,
      carbs: 240,
      fat: 70,
      water: 2500,
      steps: 8000,
    });
  });

  afterEach(async () => {
    await cleanup();
  });

  afterAll(async () => {
    await closeLocalDatabase();
    const sqliteWithCleanup = SQLite as unknown as {
      __destroyAllTestDatabases?: () => Promise<void>;
    };
    if (sqliteWithCleanup.__destroyAllTestDatabases) {
      await sqliteWithCleanup.__destroyAllTestDatabases();
    }
  });

  it('renders clear empty states with zero placeholder numbers when nothing is logged', async () => {
    await render(
      <ThemeProvider>
        <ProgressScreen />
      </ThemeProvider>,
    );

    expect(screen.getByText('1. Weight')).toBeTruthy();
    expect(screen.getByText('2. Training')).toBeTruthy();
    expect(screen.getByText('3. Strength')).toBeTruthy();
    expect(screen.getByText('4. Nutrition')).toBeTruthy();
    expect(screen.getByText('5. Activity')).toBeTruthy();
    expect(screen.getByText('6. Body Measurements & Private Photos')).toBeTruthy();
    expect(screen.getByText('7. Weekly Review')).toBeTruthy();

    expect(screen.queryByText(/74\.8/)).toBeNull();
    expect(screen.getByText(/No weigh-ins in this range yet/i)).toBeTruthy();
    expect(screen.getByText(/No completed workouts yet/i)).toBeTruthy();
    expect(screen.getByText(/No strength sets logged yet/i)).toBeTruthy();
    expect(screen.getByText(/Need at least 3 finished days/i)).toBeTruthy();
    expect(screen.getByText('Connect steps to see this')).toBeTruthy();
    expect(screen.queryByText(/Active burn \(7d estimate\)/i)).toBeNull();
    expect(screen.getByText(/No waist measurements logged yet/i)).toBeTruthy();
  });

  it('computes all 7 cards from real offline fixtures, switches ranges, and updates strength chart', async () => {
    // 1. Weights (one old entry outside 4w, recent ones inside 4w)
    await logWeightOffline({
      userId: 'user-prg-a',
      weightKg: 82.0,
      waistCm: 92,
      day: shiftDays(today, -45),
    });
    await logWeightOffline({
      userId: 'user-prg-a',
      weightKg: 80.0,
      waistCm: 90,
      day: shiftDays(today, -10),
    });
    await logWeightOffline({
      userId: 'user-prg-a',
      weightKg: 78.8,
      waistCm: 88.5,
      day: today,
    });

    // 2. Workouts + Strength sets (two real catalog exercises)
    const bench =
      CURATED_EXERCISE_CATALOG.find((e) => e.displayName.toLowerCase().includes('bench press')) ??
      CURATED_EXERCISE_CATALOG[0]!;
    const squat =
      CURATED_EXERCISE_CATALOG.find((e) => e.displayName.toLowerCase().includes('squat')) ??
      CURATED_EXERCISE_CATALOG[1]!;

    const s1 = await startWorkoutSessionOffline('user-prg-a', 'Push Day');
    await logWorkoutSetsBatchOffline({
      userId: 'user-prg-a',
      sessionId: s1.id,
      sets: [
        { exerciseId: bench.id, weightKg: 65, reps: 8 },
        { exerciseId: squat.id, weightKg: 90, reps: 6 },
      ],
    });
    await completeWorkoutSessionOffline('user-prg-a', s1.id);

    // 3. Nutrition logs across 3 FINISHED days
    for (const offset of [-2, -1, 0]) {
      const d = shiftDays(today, offset);
      await logFoodOffline({
        userId: 'user-prg-a',
        name: 'Chicken Rice Bowl',
        servingUnit: '1 bowl',
        servingGrams: 350,
        mealSlot: 'Lunch',
        calories: 2150,
        protein: 155,
        carbs: 230,
        fat: 65,
        method: 'Manual log',
        day: d,
      });
      await toggleFinishedFoodDayOffline('user-prg-a', d, true);
    }

    // 4. Steps + Cardio + Measurements + Private Photo
    await logStepsOffline({ userId: 'user-prg-a', steps: 9200, source: 'manual', day: today });
    await logCardioOffline({
      userId: 'user-prg-a',
      activityType: 'running',
      durationMinutes: 30,
      distanceKm: 5,
      weightKg: 78.8,
      day: today,
    });
    await saveBodyMeasurementOffline({ userId: 'user-prg-a', chestCm: 102, armCm: 36, day: today });
    await savePrivatePhotoOffline({
      userId: 'user-prg-a',
      angle: 'front',
      uri: 'file:///local/front-check.jpg',
      day: today,
    });

    await render(
      <ThemeProvider>
        <ProgressScreen />
      </ThemeProvider>,
    );

    // 4w sees 2 weigh-ins; switching to All sees all 3 weigh-ins
    expect(screen.getByTestId('weight-count-value').props.children).toBe(2);
    await fireEvent.press(screen.getByLabelText('Range All'));
    await waitFor(() => expect(screen.getByTestId('weight-count-value').props.children).toBe(3));

    // Switch strength chart exercise cleanly
    await fireEvent.press(screen.getByLabelText(`Strength chart ${bench.displayName}`));
    await waitFor(() =>
      expect(screen.getByLabelText(`Estimated 1RM chart for ${bench.displayName}`)).toBeTruthy(),
    );

    // Nutrition 7d/30d average & separate calorie/protein adherence visible
    expect(screen.getAllByText(/2150 kcal/i)).toHaveLength(2);
    expect(screen.getByText(/Calories within 90–110%: 100%/i)).toBeTruthy();
    expect(screen.getByText(/Protein at or above 90%: 100%/i)).toBeTruthy();

    // Activity steps & active burn range visible
    expect(screen.getByText(/9,200 avg steps/i)).toBeTruthy();
    expect(screen.getByText(/Active burn \(7d estimate\):/i)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Explain active burn estimate'));
    await waitFor(() => expect(screen.getByText('Our 4-step priority order')).toBeTruthy());

    // Measurements & Private on-device photo visible
    expect(screen.getByText(/Chest 102 cm/i)).toBeTruthy();
    expect(screen.getByText(/FRONT · .*on device/i)).toBeTruthy();
  }, 25000);

  it('hides weight, nutrition, and active calories for blocked/sensitive users and isolates offline records by user', async () => {
    await logStepsOffline({ userId: 'user-prg-a', steps: 7400, source: 'manual', day: today });
    await logWeightOffline({ userId: 'user-prg-a', weightKg: 79, day: today });
    await logCardioOffline({
      userId: 'user-prg-a',
      activityType: 'walking',
      durationMinutes: 40,
      distanceKm: 3,
      day: today,
    });

    // Offline persistence across DB restart + user isolation check
    await closeLocalDatabase();
    resetAllUserStores();
    await loadAllUserActivityFromLocalDb('user-prg-b');
    expect(useProgressStore.getState().stepEntries).toHaveLength(0);
    expect(useProgressStore.getState().weightEntries).toHaveLength(0);

    await loadAllUserActivityFromLocalDb('user-prg-a');
    expect(useProgressStore.getState().stepEntries).toHaveLength(1);
    expect(useWorkoutStore.getState().cardioLogs).toHaveLength(1);

    // Blocked / sensitive mode hides Weight, Nutrition, and Active burn kcal
    useAuthStore.setState({
      sensitiveMode: true,
      safetyStatus: 'blocked',
      allowsCalorieTargets: false,
      allowsWeightTargets: false,
    });

    await render(
      <ThemeProvider>
        <ProgressScreen />
      </ThemeProvider>,
    );

    expect(screen.getByText('Training & Habit Progress')).toBeTruthy();
    expect(screen.queryByText('1. Weight')).toBeNull();
    expect(screen.queryByText('4. Nutrition')).toBeNull();
    expect(screen.queryByText(/Active burn \(7d estimate\)/i)).toBeNull();
    expect(screen.getByText('2. Training')).toBeTruthy();
    expect(screen.getByText('5. Activity')).toBeTruthy();
  });
});
