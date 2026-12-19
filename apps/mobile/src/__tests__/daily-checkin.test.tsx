import React from 'react';
import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SQLite from 'expo-sqlite';
import TodayScreen from '../../app/(tabs)/today';
import { ThemeProvider } from '../theme';
import {
  closeLocalDatabase,
  getLocalDatabaseRowCounts,
  queryActiveUserRows,
  wipeLocalDatabase,
  writeLocalRowAndEnqueue,
} from '../lib/localDb';
import { resetAllUserStores } from '../lib/sessionData';
import { loadAllUserActivityFromLocalDb, submitDailyCheckinOffline } from '../lib/syncEngine';
import { getLocalDayString, shiftDayString } from '../lib/syncTypes';
import { useAuthStore } from '../stores/authStore';
import { useTodayStore } from '../stores/todayStore';

function makeTestUser(id: string, email: string) {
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

describe('Daily Check-in End-to-End Flow, Rules, Safety & Isolation', () => {
  const todayKey = getLocalDayString();

  beforeEach(async () => {
    resetAllUserStores();
    await wipeLocalDatabase();
    useAuthStore.setState({
      user: makeTestUser('user-checkin-a', 'checkin-a@calopace.test'),
      sensitiveMode: false,
      safetyStatus: 'cleared',
      allowsCalorieTargets: true,
      allowsWeightTargets: true,
      consents: { health_data: true, ai_processing: true, analytics: false },
      profile: {
        id: 'user-checkin-a',
        date_of_birth: '1993-04-10',
        sex: 'male',
        height_cm: 178,
        weight_kg: 82,
        goal: 'fat_loss',
        activity_level: 'moderate',
        training_days_per_week: 4,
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
      protein: 164,
      carbs: 220,
      fat: 73,
      water: 2800,
      steps: 10000,
    });
    useTodayStore.getState().setSelectedDateKey(todayKey);
  });

  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    await wipeLocalDatabase();
  });

  afterAll(async () => {
    await closeLocalDatabase();
    const sqliteMod = SQLite as unknown as { __destroyAllTestDatabases?: () => Promise<void> };
    await sqliteMod.__destroyAllTestDatabases?.();
  });

  it('shows skippable Daily Check-in, applies +5% deficit flex (+110 kcal = 2,310 kcal), supports Undo, and leaves baseline intact', async () => {
    await render(
      <ThemeProvider>
        <TodayScreen />
      </ThemeProvider>,
    );

    await waitFor(
      () => expect(screen.getByLabelText('Daily check-in - 10 seconds - Start')).toBeTruthy(),
      { timeout: 5000 },
    );
    await fireEvent.press(screen.getByLabelText('Daily check-in - 10 seconds - Start'));

    await fireEvent.press(screen.getByLabelText('Hunger High'));
    await fireEvent.press(screen.getByLabelText('Soreness High'));
    await fireEvent.press(screen.getByLabelText('Sleep Poor'));
    await fireEvent.press(screen.getByLabelText('Save daily check-in'));

    await waitFor(
      () =>
        expect(screen.getByText("Today's target 2,310 kcal (+110, higher hunger)")).toBeTruthy(),
      { timeout: 5000 },
    );
    expect(screen.getByText(/30% lighter/i)).toBeTruthy();
    expect(screen.getByLabelText('Edit daily check-in')).toBeTruthy();

    // Baseline target stays unchanged in the store
    expect(useTodayStore.getState().calorieTarget).toBe(2200);

    // Persisted in SQLite offline
    const saved = await queryActiveUserRows('daily_checkins', 'user-checkin-a');
    expect(saved).toHaveLength(1);
    expect(saved[0]?.calorie_delta).toBe(110);
    expect(saved[0]?.adjusted_calories).toBe(2310);
    expect(saved[0]?.training_volume_reduction_percent).toBe(30);

    // Tap Undo -> reverts calories to baseline without altering baseline target
    await fireEvent.press(screen.getByLabelText('Undo hunger calorie adjustment'));

    await waitFor(
      () =>
        expect(screen.queryByText("Today's target 2,310 kcal (+110, higher hunger)")).toBeNull(),
      { timeout: 5000 },
    );
    const afterUndo = await queryActiveUserRows('daily_checkins', 'user-checkin-a');
    expect(afterUndo[0]?.calorie_flex_undone).toBe(true);
    expect(afterUndo[0]?.calorie_delta).toBe(0);
    expect(afterUndo[0]?.adjusted_calories).toBe(2200);
    expect(useTodayStore.getState().calorieTarget).toBe(2200);
  }, 15000);

  it('persists Skip offline so card stays hidden after reload', async () => {
    await render(
      <ThemeProvider>
        <TodayScreen />
      </ThemeProvider>,
    );

    await waitFor(() =>
      expect(screen.getByLabelText('Daily check-in - 10 seconds - Start')).toBeTruthy(),
    );
    await fireEvent.press(screen.getByLabelText('Daily check-in - 10 seconds - Start'));
    await waitFor(() => expect(screen.getByLabelText('Skip daily check-in')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Skip daily check-in'));

    await waitFor(() => expect(screen.queryByText('Daily check-in')).toBeNull());
    const rows = await queryActiveUserRows('daily_checkins', 'user-checkin-a');
    expect(rows).toHaveLength(1);
    expect(rows[0]?.skipped).toBe(true);

    // Simulated reload from SQLite keeps skipped state
    await loadAllUserActivityFromLocalDb('user-checkin-a', todayKey);
    expect(useTodayStore.getState().dailyCheckins[0]?.skipped).toBe(true);
  }, 20000);

  it('enforces 3-in-7 flex cap and triggers +100..+150 kcal weekly suggestion after 3 consecutive high-hunger days', async () => {
    const dayMinus5 = shiftDayString(todayKey, -5);
    const dayMinus2 = shiftDayString(todayKey, -2);
    const dayMinus1 = shiftDayString(todayKey, -1);

    await submitDailyCheckinOffline({
      userId: 'user-checkin-a',
      localDate: dayMinus5,
      energy: 'ok',
      hunger: 'high',
      soreness: 'none',
    });
    await submitDailyCheckinOffline({
      userId: 'user-checkin-a',
      localDate: dayMinus2,
      energy: 'ok',
      hunger: 'high',
      soreness: 'none',
    });
    await submitDailyCheckinOffline({
      userId: 'user-checkin-a',
      localDate: dayMinus1,
      energy: 'ok',
      hunger: 'high',
      soreness: 'none',
    });

    // Today is 4th flex attempt in 7 days and 3rd consecutive high-hunger day (-2, -1, today)
    const todayRow = await submitDailyCheckinOffline({
      userId: 'user-checkin-a',
      localDate: todayKey,
      energy: 'ok',
      hunger: 'high',
      soreness: 'none',
    });

    expect(todayRow.calorie_delta).toBe(0);
    expect(todayRow.adjusted_calories).toBe(2200);
    expect(todayRow.calorie_adjustment_reason).toMatch(/already used 3/i);
    expect(todayRow.suggest_weekly_increase).toBe(true);
    expect(todayRow.suggested_weekly_increase_kcal).toBeGreaterThanOrEqual(100);
    expect(todayRow.suggested_weekly_increase_kcal).toBeLessThanOrEqual(150);

    await render(
      <ThemeProvider>
        <TodayScreen />
      </ThemeProvider>,
    );

    await waitFor(() => expect(screen.getByText(/High hunger 3 days in a row/i)).toBeTruthy(), {
      timeout: 5000,
    });
  }, 20000);

  it('gives ZERO hunger calorie changes and ZERO calorie wording for blocked & ED-history users, and enforces strict user isolation + sign-out wipe', async () => {
    useAuthStore.setState({
      sensitiveMode: true,
      safetyStatus: 'blocked',
      allowsCalorieTargets: false,
      allowsWeightTargets: false,
      profile: {
        ...useAuthStore.getState().profile!,
        sensitive_mode: true,
        eating_disorder_history: true,
      },
    });
    useTodayStore.getState().setTargets({
      calories: null,
      protein: null,
      carbs: null,
      fat: null,
      water: 2800,
      steps: 10000,
    });

    const rowBlocked = await submitDailyCheckinOffline({
      userId: 'user-checkin-a',
      localDate: todayKey,
      energy: 'low',
      hunger: 'high',
      soreness: 'none',
      sleep: 'poor',
    });
    expect(rowBlocked.calorie_delta).toBe(0);
    expect(rowBlocked.baseline_calories).toBeNull();
    expect(rowBlocked.adjusted_calories).toBeNull();
    expect(rowBlocked.calorie_adjustment_reason).toBeNull();
    expect(rowBlocked.suggest_weekly_increase).toBe(false);
    expect(rowBlocked.training_volume_reduction_percent).toBe(20);

    await render(
      <ThemeProvider>
        <TodayScreen />
      </ThemeProvider>,
    );

    await waitFor(() => expect(screen.getByText(/20% lighter/i)).toBeTruthy());
    expect(screen.queryByText(/kcal/i)).toBeNull();
    expect(screen.queryByText(/higher hunger/i)).toBeNull();

    // User isolation: User B cannot read User A rows in SQLite
    await writeLocalRowAndEnqueue(
      'daily_checkins',
      {
        ...rowBlocked,
        id: '11111111-1111-4111-8111-111111111111',
        user_id: 'user-checkin-b',
      },
      'upsert',
    );
    const aRows = await queryActiveUserRows('daily_checkins', 'user-checkin-a');
    const bRows = await queryActiveUserRows('daily_checkins', 'user-checkin-b');
    expect(aRows.every((r) => r.user_id === 'user-checkin-a')).toBe(true);
    expect(bRows).toHaveLength(1);

    // Wipe on sign-out clears daily_checkins
    await wipeLocalDatabase();
    const counts = await getLocalDatabaseRowCounts();
    expect(counts.daily_checkins).toBe(0);
  }, 20000);
});
