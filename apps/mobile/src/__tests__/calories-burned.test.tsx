import React from 'react';
import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SQLite from 'expo-sqlite';
import TrainScreen from '../../app/(tabs)/train';
import { ThemeProvider } from '../theme';
import { closeLocalDatabase, queryActiveUserRows, wipeLocalDatabase } from '../lib/localDb';
import { resetAllUserStores } from '../lib/sessionData';
import * as healthLib from '../lib/health';
import { useAuthStore } from '../stores/authStore';
import { useTodayStore } from '../stores/todayStore';
import { useProgressStore } from '../stores/userActivityStores';

describe('PART 1 Calories Burned UI & Method Sheet', () => {
  beforeEach(async () => {
    resetAllUserStores();
    await wipeLocalDatabase();
    useAuthStore.setState({
      user: {
        id: 'user-cal-burn-1',
        email: 'burn@calopace.test',
        aud: 'authenticated',
        role: 'authenticated',
        app_metadata: {},
        user_metadata: {},
        created_at: '2026-12-01T00:00:00.000Z',
      },
      sensitiveMode: false,
      safetyStatus: 'cleared',
      allowsCalorieTargets: true,
      consents: { health_data: true, ai_processing: true, analytics: false },
      profile: {
        id: 'user-cal-burn-1',
        date_of_birth: '1995-04-10',
        sex: 'male',
        height_cm: 175,
        weight_kg: 70,
        goal: 'fat_loss',
        activity_level: 'moderate',
        training_days_per_week: 4,
        training_experience: 'intermediate',
        session_minutes: 60,
        equipment: ['barbell', 'dumbbell'],
        selected_split: 'ppl',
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
    jest.restoreAllMocks();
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

  it('shows ACSM running range, uses current weight, opens How is this calculated?, supports cricket picker, and never adds burn to budget', async () => {
    jest.spyOn(healthLib, 'getHealthStepStatus').mockResolvedValue({
      platform: 'unavailable',
      available: false,
      stepsToday: 0,
      measuredActiveCaloriesToday: null,
    });

    await render(
      <ThemeProvider>
        <TrainScreen />
      </ThemeProvider>,
    );

    // Default 5 km in 30 min @ 70 kg = 350 kcal -> range 298-403 kcal
    expect(screen.getByText(/about 298–403 kcal/i)).toBeTruthy();
    expect(screen.getByText(/ACSM running equation/i)).toBeTruthy();

    // Uses updated weight from progress entries (60 kg -> 300 kcal -> 255-345)
    useProgressStore
      .getState()
      .setProgressSnapshot({ weightEntries: [{ day: '2026-12-18', weightKg: 60 }], checkIns: [] });
    await waitFor(() => expect(screen.getByText(/about 255–345 kcal/i)).toBeTruthy());

    // Opens "How is this calculated?" sheet
    await fireEvent.press(screen.getByLabelText('How is this calculated?'));
    await waitFor(() => expect(screen.getByText('Our 4-step priority order')).toBeTruthy());
    expect(screen.getByText(/never added to your daily eating budget/i)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Close calorie method sheet'));

    // Search and log Cricket from the full activity picker
    await fireEvent.press(screen.getByLabelText('Browse all cardio activities'));
    await fireEvent.changeText(screen.getByLabelText('Search cardio activities'), 'Cricket');
    await fireEvent.press(screen.getByLabelText('Select activity Cricket'));
    await fireEvent.changeText(screen.getByLabelText('Cardio duration minutes'), '60');
    await fireEvent.press(screen.getByLabelText('Log cardio activity'));

    await waitFor(async () => {
      const rows = await queryActiveUserRows('cardio_logs', 'user-cal-burn-1');
      expect(rows).toHaveLength(1);
      expect(rows[0]?.activity_type).toBe('cricket');
      expect(rows[0]?.estimated_calories).toBe(239); // (4.8-1)*3.5*60*60/200 = 239.4
    });

    // Food budget stays untouched
    expect(useTodayStore.getState().calorieTarget).toBe(2200);
  });

  it('uses Health Connect measured active calories ("from your phone or watch") and hides burn numbers in blocked/sensitive mode', async () => {
    jest.spyOn(healthLib, 'getHealthStepStatus').mockResolvedValue({
      platform: 'health_connect',
      available: true,
      stepsToday: 6200,
      measuredActiveCaloriesToday: 410,
    });

    await render(
      <ThemeProvider>
        <TrainScreen />
      </ThemeProvider>,
    );

    await waitFor(() => expect(screen.getByText(/from your phone or watch/i)).toBeTruthy());
    expect(screen.getByText(/about 369–451 kcal/i)).toBeTruthy();

    await cleanup();
    useAuthStore.setState({
      sensitiveMode: true,
      safetyStatus: 'blocked',
      allowsCalorieTargets: false,
    });

    await render(
      <ThemeProvider>
        <TrainScreen />
      </ThemeProvider>,
    );

    expect(screen.queryByText(/kcal/i)).toBeNull();
    expect(screen.queryByLabelText('How is this calculated?')).toBeNull();
  });
});
