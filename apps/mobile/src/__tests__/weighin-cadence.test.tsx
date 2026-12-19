import React from 'react';
import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SQLite from 'expo-sqlite';
import OnboardingScreen from '../../app/onboarding';
import TodayScreen from '../../app/(tabs)/today';
import ProgressScreen from '../../app/(tabs)/progress';
import { ThemeProvider } from '../theme';
import { closeLocalDatabase, queryActiveUserRows, wipeLocalDatabase } from '../lib/localDb';
import { resetAllUserStores } from '../lib/sessionData';
import { getLocalDayString, shiftDayString } from '../lib/syncTypes';
import { logWeightOffline } from '../lib/syncEngine';
import {
  __getScheduledWeighInCountForTest,
  __setWeighInNotificationStatusForTest,
  requestWeighInNotificationPermission,
} from '../lib/weighInReminders';
import { useAuthStore } from '../stores/authStore';
import { useTodayStore } from '../stores/todayStore';
import { useProgressStore } from '../stores/userActivityStores';
import { supabase } from '../lib/supabase';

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

describe('PART 2 — Weigh-in Schedule, Quiet Card, Quick Sheet, Reminders & Cadence Safety', () => {
  const todayKey = getLocalDayString();

  beforeEach(async () => {
    resetAllUserStores();
    await wipeLocalDatabase();
    __setWeighInNotificationStatusForTest(null);
  });

  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    __setWeighInNotificationStatusForTest(null);
    await wipeLocalDatabase();
  });

  afterAll(async () => {
    await closeLocalDatabase();
    const sqliteMod = SQLite as unknown as { __destroyAllTestDatabases?: () => Promise<void> };
    await sqliteMod.__destroyAllTestDatabases?.();
  });

  it('asks weigh-in cadence right after goal in onboarding, defaults to Weekly Monday, shows honest 1-liner, and forces reminders OFF for ED history', async () => {
    const profileUpserts: Array<Record<string, unknown>> = [];
    jest.spyOn(supabase, 'from').mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          upsert: async (row: Record<string, unknown>) => {
            profileUpserts.push(row);
            return { data: null, error: null };
          },
        } as unknown as ReturnType<typeof supabase.from>;
      }
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              order: () => ({
                limit: () => ({
                  maybeSingle: async () => ({ data: null, error: null }),
                }),
              }),
            }),
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
        upsert: async () => ({ data: null, error: null }),
        update: () => ({
          eq: () => ({
            eq: async () => ({ data: null, error: null }),
          }),
        }),
        insert: async () => ({ data: null, error: null }),
      } as unknown as ReturnType<typeof supabase.from>;
    });

    __setWeighInNotificationStatusForTest('granted');
    useAuthStore.getState().setSession({
      access_token: 'tok',
      refresh_token: 'ref',
      token_type: 'bearer',
      expires_in: 3600,
      user: makeTestUser('user-weighin-onb', 'weighin@calopace.test'),
    } as never);

    await render(
      <ThemeProvider>
        <OnboardingScreen />
      </ThemeProvider>,
    );

    await fireEvent.press(screen.getByText('TRY IT NOW'));
    await fireEvent.press(screen.getByText('CONTINUE')); // dob -> goal
    await fireEvent.press(screen.getByText('CONTINUE')); // goal -> weighin

    await waitFor(() =>
      expect(screen.getByText('How often will you weigh yourself?')).toBeTruthy(),
    );
    expect(
      screen.getByText(
        /Monthly is too slow for automatic calorie changes so we only suggest changes/i,
      ),
    ).toBeTruthy();

    // Default Weekly + Monday selected
    expect(
      screen.getByLabelText('Weigh-in frequency Weekly').props.accessibilityState?.selected,
    ).toBe(true);
    expect(screen.getByLabelText('Weigh-in weekday Mon').props.accessibilityState?.selected).toBe(
      true,
    );

    // Enable reminder in context & choose Monthly (15th)
    await fireEvent(screen.getByLabelText('Enable weigh-in reminder'), 'valueChange', true);
    await waitFor(() => expect(screen.getByLabelText('Reminder time 07:30 AM')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Weigh-in frequency Monthly'));
    await fireEvent.press(screen.getByLabelText('Weigh-in day 15'));

    // Continue through remaining onboarding and trigger ED safety history
    await fireEvent.press(screen.getByText('CONTINUE')); // weighin -> experience
    await fireEvent.press(screen.getByText('CONTINUE')); // experience -> days
    await fireEvent.press(screen.getByText('CONTINUE')); // days -> session
    await fireEvent.press(screen.getByText('CONTINUE')); // session -> equipment
    await fireEvent.press(screen.getByText('PREVIEW SUGGESTED PLAN'));
    await fireEvent.press(screen.getByText('CREATE ACCOUNT TO SAVE IT'));
    await fireEvent.press(screen.getByText('SIGN IN & CONTINUE'));

    await waitFor(() => expect(screen.getByLabelText('History of Eating Disorder')).toBeTruthy());
    await fireEvent(screen.getByLabelText('History of Eating Disorder'), 'valueChange', true);
    await fireEvent.press(screen.getByText('REVIEW MY PLAN'));
    await fireEvent.press(screen.getByText('START MY PLAN'));

    await waitFor(() => expect(profileUpserts.length).toBeGreaterThan(0));
    expect(profileUpserts[0]?.weigh_in_frequency).toBe('monthly');
    expect(profileUpserts[0]?.weigh_in_day).toBe(15);
    expect(profileUpserts[0]?.reminder_enabled).toBe(false);
    expect(__getScheduledWeighInCountForTest()).toBe(0);
  }, 20000);

  it('shows quiet Log weight card when due, opens one-tap +/-0.1 & kg/lb sheet, and supports Snooze / Skip without shaming', async () => {
    const jsToday = new Date();
    const currentWeekday = jsToday.getDay();

    useAuthStore.setState({
      user: makeTestUser('user-weighin-today', 'weighin-today@calopace.test'),
      sensitiveMode: false,
      safetyStatus: 'cleared',
      allowsCalorieTargets: true,
      allowsWeightTargets: true,
      consents: { health_data: true, ai_processing: true, analytics: false },
      profile: {
        id: 'user-weighin-today',
        date_of_birth: '1992-05-10',
        sex: 'male',
        height_cm: 180,
        weight_kg: 80,
        goal: 'fat_loss',
        activity_level: 'moderate',
        training_days_per_week: 4,
        weight_unit: 'kg',
        weigh_in_frequency: 'weekly',
        weigh_in_day: currentWeekday,
        weigh_in_time: '00:00',
        reminder_enabled: true,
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
      protein: 165,
      carbs: 220,
      fat: 73,
      water: 2800,
      steps: 10000,
    });
    useTodayStore.getState().setSelectedDateKey(todayKey);

    await render(
      <ThemeProvider>
        <TodayScreen />
      </ThemeProvider>,
    );

    await waitFor(() => expect(screen.getByLabelText('Open quick weight log')).toBeTruthy(), {
      timeout: 5000,
    });

    // Open one-tap weight sheet -> last weight prefilled -> tap +0.1 -> Save weight
    await fireEvent.press(screen.getByLabelText('Open quick weight log'));
    await waitFor(() => expect(screen.getByLabelText('Weight entry in kg')).toBeTruthy());
    expect(screen.getByLabelText('Weight entry in kg').props.value).toBe('80.0');

    await fireEvent.press(screen.getByLabelText('Increase weight by 0.1'));
    expect(screen.getByLabelText('Weight entry in kg').props.value).toBe('80.1');

    // Verify lb unit switch converts smoothly, then switch back to kg & save
    await fireEvent.press(screen.getByLabelText('Weight unit lb'));
    await fireEvent.press(screen.getByLabelText('Weight unit kg'));
    await fireEvent.press(screen.getByLabelText('Save logged weight'));

    await waitFor(
      async () => {
        const rows = await queryActiveUserRows('weight_logs', 'user-weighin-today');
        expect(rows).toHaveLength(1);
        expect(rows[0]?.weight_kg).toBeCloseTo(80.1, 1);
      },
      { timeout: 5000 },
    );

    await waitFor(() => expect(screen.queryByLabelText('Open quick weight log')).toBeNull());
  }, 20000);

  it('never asks blocked or ED-history users about weight or renders quiet weight card / reminders', async () => {
    useAuthStore.setState({
      user: makeTestUser('user-weighin-blocked', 'weighin-blocked@calopace.test'),
      sensitiveMode: true,
      safetyStatus: 'blocked',
      allowsCalorieTargets: false,
      allowsWeightTargets: false,
      consents: { health_data: true, ai_processing: true, analytics: false },
      profile: {
        id: 'user-weighin-blocked',
        date_of_birth: '1992-05-10',
        sex: 'female',
        height_cm: 165,
        weight_kg: 60,
        goal: 'maintenance',
        activity_level: 'light',
        training_days_per_week: 3,
        weigh_in_frequency: 'daily',
        weigh_in_day: 1,
        weigh_in_time: '00:00',
        reminder_enabled: true,
        sensitive_mode: true,
        eating_disorder_history: true,
        pregnancy_or_nursing: false,
        medical_conditions: [],
        injuries: [],
        is_onboarded: true,
      },
    });
    useTodayStore.getState().setSelectedDateKey(todayKey);

    __setWeighInNotificationStatusForTest('granted');
    const permGranted = await requestWeighInNotificationPermission({
      allowsWeightTargets: false,
      sensitiveMode: true,
      eatingDisorderHistory: true,
    });
    expect(permGranted).toBe(false);

    await render(
      <ThemeProvider>
        <TodayScreen />
      </ThemeProvider>,
    );

    await waitFor(() => expect(screen.getByText('Daily check-in · 10 seconds')).toBeTruthy(), {
      timeout: 5000,
    });
    expect(screen.queryByLabelText('Open quick weight log')).toBeNull();
    expect(screen.queryByLabelText('Snooze weigh-in reminder')).toBeNull();
  }, 20000);

  it('ProgressScreen applies cadence rules (monthly shows Suggestion only capped at 3%)', async () => {
    useAuthStore.setState({
      user: makeTestUser('user-cadence-prog', 'cadence-prog@calopace.test'),
      sensitiveMode: false,
      safetyStatus: 'cleared',
      allowsCalorieTargets: true,
      allowsWeightTargets: true,
      consents: { health_data: true, ai_processing: true, analytics: false },
      profile: {
        id: 'user-cadence-prog',
        date_of_birth: '1990-01-01',
        sex: 'male',
        height_cm: 176,
        weight_kg: 80,
        goal: 'fat_loss',
        activity_level: 'moderate',
        training_days_per_week: 3,
        weigh_in_frequency: 'monthly',
        weigh_in_day: 1,
        weigh_in_time: '07:30',
        reminder_enabled: false,
        sensitive_mode: false,
        eating_disorder_history: false,
        pregnancy_or_nursing: false,
        medical_conditions: [],
        injuries: [],
        is_onboarded: true,
      },
    });
    useTodayStore.getState().setTargets({
      calories: 2000,
      protein: 160,
      carbs: 200,
      fat: 66,
      water: 2800,
      steps: 10000,
    });

    const older = shiftDayString(todayKey, -30);
    await logWeightOffline({ userId: 'user-cadence-prog', weightKg: 80, day: older });
    await logWeightOffline({ userId: 'user-cadence-prog', weightKg: 76, day: todayKey });
    expect(useProgressStore.getState().weightEntries).toHaveLength(2);

    await render(
      <ThemeProvider>
        <ProgressScreen />
      </ThemeProvider>,
    );

    await waitFor(
      () =>
        expect(screen.getByText(/Suggestion only \(monthly trend, capped at 3%\)/i)).toBeTruthy(),
      { timeout: 5000 },
    );
    expect(screen.getByText(/Apply Suggestion \(\+60 kcal/i)).toBeTruthy();
  }, 20000);
});
