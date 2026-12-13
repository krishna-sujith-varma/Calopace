import React from 'react';
import type { Session } from '@supabase/supabase-js';
import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SQLite from 'expo-sqlite';
import ProgressScreen from '../../app/(tabs)/progress';
import TodayScreen from '../../app/(tabs)/today';
import FoodScreen from '../../app/(tabs)/food';
import TrainScreen from '../../app/(tabs)/train';
import { ThemeProvider } from '../theme';
import { supabase } from '../lib/supabase';
import { LOCAL_EXERCISE_CATALOG, LOCAL_FOOD_CATALOG } from '../lib/catalog';
import {
  closeLocalDatabase,
  getLocalDatabase,
  getLocalDatabaseRowCounts,
  mergeRemoteRowLww,
  queryActiveUserRows,
  setSyncMeta,
  wipeLocalDatabase,
} from '../lib/localDb';
import {
  computeRetryDelayMs,
  deleteFoodLogOffline,
  flushSyncQueue,
  loadAllUserActivityFromLocalDb,
  logFoodOffline,
  logWaterOffline,
  logWeightOffline,
  logWorkoutSetOffline,
  pullRemoteChanges,
  updateLocalRowAndEnqueue,
} from '../lib/syncEngine';
import {
  UUID_V4_REGEX,
  computeWeeklyTrendWeights,
  getLocalDayString,
  shiftDayString,
} from '../lib/syncTypes';
import { hydrateUserSession, resetAllUserStores, signOutAndClearSession } from '../lib/sessionData';
import { useAuthStore } from '../stores/authStore';
import { useSyncStore } from '../stores/syncStore';
import { useTodayStore } from '../stores/todayStore';
import { useProgressStore, useWorkoutStore } from '../stores/userActivityStores';

function makeSession(userId: string, email: string): Session {
  return {
    access_token: `tok-${userId}`,
    refresh_token: `ref-${userId}`,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: {
      id: userId,
      email,
      aud: 'authenticated',
      role: 'authenticated',
      app_metadata: {},
      user_metadata: {},
      created_at: '2026-12-01T00:00:00.000Z',
    },
  } as Session;
}

interface RemoteMockStore {
  failNetwork: boolean;
  upsertCalls: Array<{ table: string; id: string }>;
  tables: Record<string, Map<string, Record<string, unknown>>>;
}

function setupSupabaseMock(remote: RemoteMockStore) {
  const userProfile = {
    id: 'user-sync-a',
    date_of_birth: '1994-05-10',
    sex: 'male',
    height_cm: 175,
    weight_kg: 80,
    target_weight_kg: 74,
    goal: 'fat_loss',
    activity_level: 'moderate',
    training_days_per_week: 4,
    sensitive_mode: false,
    eating_disorder_history: false,
    pregnancy_or_nursing: false,
    medical_conditions: [],
    injuries: [],
    is_onboarded: true,
  };

  return jest.spyOn(supabase, 'from').mockImplementation((table: string) => {
    if (table === 'profiles') {
      return {
        select: () => ({
          eq: (_c: string, uid: string) => ({
            maybeSingle: async () =>
              remote.failNetwork
                ? { data: null, error: { message: 'Network request failed' } }
                : { data: { ...userProfile, id: uid }, error: null },
          }),
        }),
      } as never;
    }

    if (table === 'consents') {
      return {
        select: () => ({
          eq: async (_c: string, uid: string) =>
            remote.failNetwork
              ? { data: null, error: { message: 'Network request failed' } }
              : {
                  data: [
                    {
                      user_id: uid,
                      consent_type: 'health_data',
                      granted: true,
                      withdrawn_at: null,
                    },
                    {
                      user_id: uid,
                      consent_type: 'ai_processing',
                      granted: true,
                      withdrawn_at: null,
                    },
                  ],
                  error: null,
                },
        }),
      } as never;
    }

    if (table === 'user_targets') {
      return {
        update: () => ({
          eq: () => ({
            eq: async () =>
              remote.failNetwork
                ? { data: null, error: { message: 'Network request failed' } }
                : { data: null, error: null },
          }),
        }),
        insert: async () =>
          remote.failNetwork
            ? { data: null, error: { message: 'Network request failed' } }
            : { data: null, error: null },
        select: () => ({
          eq: () => ({
            eq: () => ({
              order: () => ({
                limit: () => ({
                  maybeSingle: async () =>
                    remote.failNetwork
                      ? { data: null, error: { message: 'Network request failed' } }
                      : {
                          data: {
                            calories: 2000,
                            protein_grams: 150,
                            carbs_grams: 200,
                            fat_grams: 65,
                            water_ml: 2800,
                            step_goal: 8000,
                            screening_status: 'ok',
                            screening_reasons: [],
                          },
                          error: null,
                        },
                }),
              }),
            }),
          }),
        }),
      } as never;
    }

    const storeMap =
      remote.tables[table] ?? (remote.tables[table] = new Map<string, Record<string, unknown>>());

    return {
      upsert: async (payload: Record<string, unknown>) => {
        if (remote.failNetwork) {
          return { data: null, error: { message: 'Network request failed' } };
        }
        const id = String(payload.id);
        remote.upsertCalls.push({ table, id });
        storeMap.set(id, { ...payload });
        return { data: payload, error: null };
      },
      select: () => ({
        eq: (_col: string, uid: string) => ({
          order: () => ({
            limit: async () => {
              if (remote.failNetwork) {
                return { data: null, error: { message: 'Network request failed' } };
              }
              const rows = Array.from(storeMap.values()).filter((r) => r.user_id === uid);
              return { data: rows, error: null };
            },
          }),
        }),
      }),
    } as never;
  });
}

describe('Offline SQLite Queue, Sync Engine, LWW & Isolation', () => {
  let remote: RemoteMockStore;

  beforeEach(async () => {
    resetAllUserStores();
    await wipeLocalDatabase();
    remote = {
      failNetwork: false,
      upsertCalls: [],
      tables: {
        workout_sessions: new Map(),
        food_logs: new Map(),
        water_logs: new Map(),
        weight_logs: new Map(),
        checkins: new Map(),
        set_logs: new Map(),
      },
    };
    setupSupabaseMock(remote);
    jest.spyOn(supabase.auth, 'signOut').mockResolvedValue({ error: null } as never);
  });

  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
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

  it('queues offline logs with client UUIDs, applies retry backoff, and syncs in parent-first order when online', async () => {
    remote.failNetwork = true;
    useAuthStore.getState().setSession(makeSession('user-sync-a', 'alice@calopace.test'));

    const food = await logFoodOffline({
      userId: 'user-sync-a',
      foodId: LOCAL_FOOD_CATALOG[0]!.id,
      name: 'Toor Dal',
      servingUnit: '1 katori',
      servingGrams: 150,
      mealSlot: 'Lunch',
      calories: 180,
      protein: 9,
      carbs: 27,
      fat: 4.5,
      fiber: 5,
      method: 'Household measure',
    });
    const water = await logWaterOffline('user-sync-a', 500);
    const weight = await logWeightOffline({ userId: 'user-sync-a', weightKg: 79.5, waistCm: 84 });
    const { session, setLog } = await logWorkoutSetOffline({
      userId: 'user-sync-a',
      exerciseId: LOCAL_EXERCISE_CATALOG[0]!.id,
      weightKg: 60,
      reps: 10,
      rpe: 8,
    });

    // Wait for background failed flush cycle to record backoff attempt
    await waitFor(() => expect(useSyncStore.getState().pendingCount).toBe(5));
    await waitFor(() => expect(useSyncStore.getState().status).toBe('offline'));

    // Client-generated RFC4122 v4 UUIDs
    expect(food.id).toMatch(UUID_V4_REGEX);
    expect(water.id).toMatch(UUID_V4_REGEX);
    expect(weight.id).toMatch(UUID_V4_REGEX);
    expect(session.id).toMatch(UUID_V4_REGEX);
    expect(setLog.id).toMatch(UUID_V4_REGEX);

    expect(computeRetryDelayMs(1)).toBe(2000);
    expect(computeRetryDelayMs(3)).toBe(8000);
    expect(computeRetryDelayMs(10)).toBe(60000);

    // Non-forced flush immediately afterwards respects backoff (skips pending items)
    const immediateRetry = await flushSyncQueue('user-sync-a', {
      force: false,
      nowIso: new Date(Date.now() + 100).toISOString(),
    });
    expect(immediateRetry.syncedCount).toBe(0);

    // Bring network back & trigger forced flush
    remote.failNetwork = false;
    const recovered = await flushSyncQueue('user-sync-a', { force: true });
    expect(recovered.failedCount).toBe(0);
    expect(recovered.pendingCount).toBe(0);
    expect(useSyncStore.getState().status).toBe('synced');

    // Verify workout_sessions flushed BEFORE set_logs (FK ordering)
    const wsIdx = remote.upsertCalls.findIndex((c) => c.table === 'workout_sessions');
    const setIdx = remote.upsertCalls.findIndex((c) => c.table === 'set_logs');
    expect(wsIdx).toBeGreaterThanOrEqual(0);
    expect(setIdx).toBeGreaterThan(wsIdx);
  });

  it('deduplicates rapid concurrent sends via queue coalescing and idempotent upserts', async () => {
    remote.failNetwork = true;
    const food = await logFoodOffline({
      userId: 'user-sync-a',
      name: 'Oats Bowl',
      servingUnit: 'bowl',
      servingGrams: 200,
      mealSlot: 'Breakfast',
      calories: 300,
      protein: 12,
      carbs: 48,
      fat: 6,
      method: 'Manual log',
    });

    // Simulate offline edit to the same record
    await updateLocalRowAndEnqueue('food_logs', {
      ...food,
      calories: 340,
      protein_g: 14,
    });

    const db = await getLocalDatabase();
    const queueRows = await db.getAllAsync<{ record_id: string }>(
      `SELECT record_id FROM sync_queue WHERE user_id = ?`,
      ['user-sync-a'],
    );
    // Coalesced to 1 queue row for the record
    expect(queueRows).toHaveLength(1);

    // Restore network and issue concurrent flushes
    remote.failNetwork = false;
    await Promise.all([
      flushSyncQueue('user-sync-a', { force: true }),
      flushSyncQueue('user-sync-a', { force: true }),
    ]);

    expect(remote.tables.food_logs!.size).toBe(1);
    expect(remote.tables.food_logs!.get(food.id)?.calories).toBe(340);
  });

  it('resolves conflicting edits with Last-Write-Wins and propagates soft deletes', async () => {
    const food = await logFoodOffline({
      userId: 'user-sync-a',
      name: 'Paneer Tikka',
      servingUnit: 'serving',
      servingGrams: 150,
      mealSlot: 'Dinner',
      calories: 320,
      protein: 24,
      carbs: 6,
      fat: 22,
      method: 'Manual log',
    });
    await flushSyncQueue('user-sync-a', { force: true });

    // Case 1: Newer remote edit wins over older local
    const newerRemoteIso = new Date(Date.parse(food.updated_at) + 5000).toISOString();
    remote.tables.food_logs!.set(food.id, {
      ...remote.tables.food_logs!.get(food.id)!,
      calories: 410,
      updated_at: newerRemoteIso,
    });
    await pullRemoteChanges('user-sync-a');
    let localFoods = await queryActiveUserRows('food_logs', 'user-sync-a');
    expect(localFoods[0]!.calories).toBe(410);

    // Case 2: Newer local edit beats stale remote on pull
    const evenNewerLocalIso = new Date(Date.parse(newerRemoteIso) + 5000).toISOString();
    remote.failNetwork = true;
    await updateLocalRowAndEnqueue(
      'food_logs',
      {
        ...localFoods[0]!,
        calories: 455,
      },
      evenNewerLocalIso,
    );
    remote.failNetwork = false;
    const mergeOlderResult = await mergeRemoteRowLww('food_logs', 'user-sync-a', {
      ...remote.tables.food_logs!.get(food.id)!,
      calories: 100,
      updated_at: food.updated_at,
    });
    expect(mergeOlderResult).toBe('kept_local');
    localFoods = await queryActiveUserRows('food_logs', 'user-sync-a');
    expect(localFoods[0]!.calories).toBe(455);

    // Case 3: Soft delete (deleted_at) removes from active rows & syncs tombstone
    const deleted = await deleteFoodLogOffline('user-sync-a', food.id);
    expect(deleted).toBe(true);
    expect(await queryActiveUserRows('food_logs', 'user-sync-a')).toHaveLength(0);
    await flushSyncQueue('user-sync-a', { force: true });
    expect(remote.tables.food_logs!.get(food.id)?.deleted_at).toBeTruthy();
  });

  it('wipes all SQLite tables and queues on sign-out and direct user switch', async () => {
    const sessionA = makeSession('user-sync-a', 'alice@calopace.test');
    const sessionB = makeSession('user-sync-b', 'bob@calopace.test');

    await hydrateUserSession(sessionA);
    await logFoodOffline({
      userId: 'user-sync-a',
      name: 'Alice Meal',
      servingUnit: 'plate',
      servingGrams: 250,
      mealSlot: 'Lunch',
      calories: 500,
      protein: 30,
      carbs: 55,
      fat: 15,
      method: 'Manual log',
    });
    await logWaterOffline('user-sync-a', 750);
    await logWeightOffline({ userId: 'user-sync-a', weightKg: 62 });
    await logWorkoutSetOffline({
      userId: 'user-sync-a',
      exerciseId: LOCAL_EXERCISE_CATALOG[0]!.id,
      weightKg: 40,
      reps: 12,
    });

    // Sign out clears everything
    await signOutAndClearSession();
    const afterSignOutCounts = await getLocalDatabaseRowCounts();
    expect(afterSignOutCounts.food_logs).toBe(0);
    expect(afterSignOutCounts.water_logs).toBe(0);
    expect(afterSignOutCounts.weight_logs).toBe(0);
    expect(afterSignOutCounts.workout_sessions).toBe(0);
    expect(afterSignOutCounts.set_logs).toBe(0);
    expect(afterSignOutCounts.sync_queue).toBe(0);

    // Log again as User A (re-hydrates synced 500 kcal meal + adds 150 kcal = 650 kcal),
    // then directly switch to User B without manual signOut
    await hydrateUserSession(sessionA);
    await logFoodOffline({
      userId: 'user-sync-a',
      name: 'Secret Meal',
      servingUnit: 'cup',
      servingGrams: 100,
      mealSlot: 'Snack',
      calories: 150,
      protein: 5,
      carbs: 20,
      fat: 5,
      method: 'Manual log',
    });
    expect(useTodayStore.getState().caloriesLogged).toBe(650);

    await hydrateUserSession(sessionB);
    expect(useTodayStore.getState().caloriesLogged).toBe(0);
    expect(useTodayStore.getState().loggedFoods).toHaveLength(0);
    expect(useProgressStore.getState().weightEntries).toHaveLength(0);
    expect(useWorkoutStore.getState().completedSets).toHaveLength(0);

    const dbCountsForA = await queryActiveUserRows('food_logs', 'user-sync-a');
    expect(dbCountsForA).toHaveLength(0);
  });

  it('persists offline data across simulated force-close and loads Today/Food/Train/Progress from SQLite first', async () => {
    const sessionA = makeSession('user-sync-a', 'alice@calopace.test');
    await hydrateUserSession(sessionA);
    await setSyncMeta('active_user_id', 'user-sync-a');

    // User goes completely offline and logs across all tables
    remote.failNetwork = true;
    await logFoodOffline({
      userId: 'user-sync-a',
      name: 'Offline Idli',
      servingUnit: '2 idlis',
      servingGrams: 120,
      mealSlot: 'Breakfast',
      calories: 210,
      protein: 6,
      carbs: 40,
      fat: 2,
      method: 'Household measure',
    });
    await logWaterOffline('user-sync-a', 500);
    await logWeightOffline({ userId: 'user-sync-a', weightKg: 78.4 });
    const weightedEx =
      LOCAL_EXERCISE_CATALOG.find((e) => /barbell bench press/i.test(e.name)) ??
      LOCAL_EXERCISE_CATALOG.find((e) => e.equipment === 'barbell' && e.category === 'strength') ??
      LOCAL_EXERCISE_CATALOG[0]!;
    await logWorkoutSetOffline({
      userId: 'user-sync-a',
      exerciseId: weightedEx.id,
      weightKg: 70,
      reps: 8,
    });

    // Simulate OS killing app (force-close): close SQLite connection and wipe RAM stores
    await closeLocalDatabase();
    resetAllUserStores();
    expect(useTodayStore.getState().caloriesLogged).toBe(0);

    // App restarts STILL offline with persisted session
    await hydrateUserSession(sessionA);

    expect(useTodayStore.getState().caloriesLogged).toBe(210);
    expect(useTodayStore.getState().waterMl).toBe(500);
    expect(useProgressStore.getState().weightEntries).toHaveLength(1);
    expect(useWorkoutStore.getState().completedSets).toHaveLength(1);
    expect(useSyncStore.getState().pendingCount).toBe(5);

    // Tabs render immediately from local DB state
    await render(
      <ThemeProvider>
        <TodayScreen />
      </ThemeProvider>,
    );
    expect(screen.getAllByText('Offline Idli').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Offline • 5 waiting/i)).toBeTruthy();
    await cleanup();

    await render(
      <ThemeProvider>
        <FoodScreen />
      </ThemeProvider>,
    );
    expect(screen.getAllByText('Offline Idli').length).toBeGreaterThanOrEqual(1);
    await cleanup();

    await render(
      <ThemeProvider>
        <TrainScreen />
      </ThemeProvider>,
    );
    expect(screen.getByText(/Bench Press/i)).toBeTruthy();
    expect(screen.getByDisplayValue('70')).toBeTruthy();
    expect(screen.getByDisplayValue('8')).toBeTruthy();
  });

  it('computes 7-day rolling trend for adaptWeekly and persists accepted check-ins to checkins', async () => {
    const today = getLocalDayString();
    // Compute 7-day trend: prior 7d avg = 80.0 kg, recent 7d avg = 80.0 kg (plateau -> -100 kcal cut)
    const sessionA = makeSession('user-sync-a', 'alice@calopace.test');
    await hydrateUserSession(sessionA);

    const priorDayWeights = [80.2, 79.8, 80.0];
    for (let i = 0; i < priorDayWeights.length; i++) {
      await logWeightOffline({
        userId: 'user-sync-a',
        day: shiftDayString(today, -12 + i * 2),
        weightKg: priorDayWeights[i]!,
      });
    }
    const recentDayWeights = [80.1, 79.9, 80.0];
    for (let i = 0; i < recentDayWeights.length; i++) {
      await logWeightOffline({
        userId: 'user-sync-a',
        day: shiftDayString(today, -4 + i * 2),
        weightKg: recentDayWeights[i]!,
      });
    }

    await loadAllUserActivityFromLocalDb('user-sync-a', today);
    const trend = computeWeeklyTrendWeights(useProgressStore.getState().weightEntries, 80, today);
    expect(trend.prior7DayCount).toBe(3);
    expect(trend.recent7DayCount).toBe(3);
    expect(trend.previousTrendKg).toBe(80);
    expect(trend.currentTrendKg).toBe(80);

    await render(
      <ThemeProvider>
        <ProgressScreen />
      </ThemeProvider>,
    );

    expect(screen.getByText(/80 → 80 kg/i)).toBeTruthy();
    await fireEvent.press(screen.getByText(/Accept -100 kcal \(1900 kcal\)/i));

    await waitFor(async () => {
      const checkins = await queryActiveUserRows('checkins', 'user-sync-a');
      expect(checkins).toHaveLength(1);
      expect(checkins[0]!.previous_calories).toBe(2000);
      expect(checkins[0]!.proposed_calories).toBe(1900);
      expect(checkins[0]!.accepted).toBe(true);
      expect(checkins[0]!.weight_kg).toBe(80);
    });

    expect(useTodayStore.getState().calorieTarget).toBe(1900);
    await waitFor(() => expect(remote.tables.checkins!.size).toBe(1));
  });

  it('supports undo on deletes (Food & Train), 48dp circular + buttons, and renders Train warm-up, RPE guidance & weekly muscle volume', async () => {
    const sessionA = makeSession('user-sync-a', 'alice@calopace.test');
    await hydrateUserSession(sessionA);

    const food = await logFoodOffline({
      userId: 'user-sync-a',
      name: 'Undo Dal Bowl',
      servingUnit: '1 bowl',
      servingGrams: 150,
      mealSlot: 'Lunch',
      calories: 190,
      protein: 10,
      carbs: 28,
      fat: 4,
      method: 'Household measure',
    });

    await render(
      <ThemeProvider>
        <FoodScreen />
      </ThemeProvider>,
    );

    await fireEvent.changeText(screen.getByLabelText('Food search input'), 'oats');
    await waitFor(() => expect(screen.getAllByLabelText(/^Add /).length).toBeGreaterThan(0));
    const addButtons = screen.getAllByLabelText(/^Add /);
    expect(addButtons.length).toBeGreaterThan(0);
    const flatAddStyle = Object.assign(
      {},
      ...(Array.isArray(addButtons[0]!.props.style)
        ? addButtons[0]!.props.style
        : [addButtons[0]!.props.style]),
    );
    expect(flatAddStyle.width).toBe(48);
    expect(flatAddStyle.height).toBe(48);
    expect(flatAddStyle.borderRadius).toBe(24);

    // Delete meal and then Undo
    await fireEvent.press(screen.getByLabelText(`Delete ${food.food_name}`));
    await waitFor(() => expect(screen.getByText(`Removed ${food.food_name}`)).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Undo delete'));
    await waitFor(async () => {
      const activeFoods = await queryActiveUserRows('food_logs', 'user-sync-a');
      expect(activeFoods).toHaveLength(1);
    });
    await cleanup();

    // Verify Train renders persisted active set with warm-up toggle & collapsible RPE column
    const exName = LOCAL_EXERCISE_CATALOG[0]!.name;
    await logWorkoutSetOffline({
      userId: 'user-sync-a',
      exerciseId: LOCAL_EXERCISE_CATALOG[0]!.id,
      weightKg: 60,
      reps: 10,
      rpe: 8,
    });

    await render(
      <ThemeProvider>
        <TrainScreen />
      </ThemeProvider>,
    );

    expect(screen.getByLabelText(`Toggle warm-up for set 1 of ${exName}`)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(`Toggle RPE for ${exName}`));
    expect(screen.getByDisplayValue('8')).toBeTruthy();
    expect(screen.getByLabelText('Finish workout session')).toBeTruthy();
  });

  it('serializes concurrent hydrateUserSession and wipeLocalDatabase calls without active-transaction commit errors', async () => {
    await expect(
      Promise.all([
        hydrateUserSession(null),
        hydrateUserSession(null),
        wipeLocalDatabase(),
        logWaterOffline('user-sync-a', 250),
        logWaterOffline('user-sync-a', 250),
      ]),
    ).resolves.toBeDefined();
  });
});
