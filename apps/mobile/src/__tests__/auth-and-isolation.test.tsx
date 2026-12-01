import React from 'react';
import * as SecureStore from 'expo-secure-store';
import type { Session } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import OnboardingScreen from '../../app/onboarding';
import MeScreen from '../../app/(tabs)/me';
import CoachScreen from '../../app/coach';
import FoodScreen from '../../app/(tabs)/food';
import { ThemeProvider } from '../theme';
import {
  createChunkedSecureStoreAdapter,
  SECURE_STORE_CHUNK_SIZE,
  secureStoreAdapter,
} from '../lib/secureStorage';
import { supabase } from '../lib/supabase';
import { hydrateUserSession, resetAllUserStores, signOutAndClearSession } from '../lib/sessionData';
import { useAuthStore } from '../stores/authStore';
import { useTodayStore } from '../stores/todayStore';
import { useCoachStore, useProgressStore, useWorkoutStore } from '../stores/userActivityStores';

interface MockDbTables {
  profiles: Record<string, Record<string, unknown>>;
  consents: Record<string, Array<Record<string, unknown>>>;
  user_targets: Record<string, Array<Record<string, unknown>>>;
}

function createFakeSession(userId: string, email: string): Session {
  return {
    access_token: `access-${userId}-${'x'.repeat(2100)}`,
    refresh_token: `refresh-${userId}`,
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
      created_at: new Date().toISOString(),
    },
  } as Session;
}

describe('Chunked SecureStore Token Adapter', () => {
  it('chunks large payloads >1800 chars, reads back intact, cleans stale chunks, and deletes completely', async () => {
    const backingMap = new Map<string, string>();
    const adapter = createChunkedSecureStoreAdapter(
      {
        getItemAsync: async (k) => backingMap.get(k) ?? null,
        setItemAsync: async (k, v) => {
          backingMap.set(k, v);
        },
        deleteItemAsync: async (k) => {
          backingMap.delete(k);
        },
      },
      SECURE_STORE_CHUNK_SIZE,
    );

    const largeSession = JSON.stringify({
      access_token: 'jwt.' + 'a'.repeat(4200),
      refresh_token: 'ref_' + 'b'.repeat(400),
    });

    await adapter.setItem('sb-test-auth-token', largeSession);
    expect(backingMap.get('sb-test-auth-token.__chunks')).toBe('3');
    expect(backingMap.has('sb-test-auth-token.__chunk_0')).toBe(true);
    expect(backingMap.has('sb-test-auth-token.__chunk_2')).toBe(true);
    expect(backingMap.has('sb-test-auth-token')).toBe(false);

    const readBack = await adapter.getItem('sb-test-auth-token');
    expect(readBack).toBe(largeSession);

    // Overwrite with small value should clear all old chunks
    await adapter.setItem('sb-test-auth-token', 'short-value');
    expect(backingMap.get('sb-test-auth-token')).toBe('short-value');
    expect(backingMap.has('sb-test-auth-token.__chunks')).toBe(false);
    expect(backingMap.has('sb-test-auth-token.__chunk_0')).toBe(false);

    // Write large again then removeItem
    await adapter.setItem('sb-test-auth-token', largeSession);
    await adapter.removeItem('sb-test-auth-token');
    expect(backingMap.size).toBe(0);
  });

  it('stores and removes tokens via expo-secure-store native backend', async () => {
    const mockStore = (SecureStore as unknown as { __mockStore: Map<string, string> }).__mockStore;
    mockStore.clear();

    const largeJwtPayload = JSON.stringify({ token: 't'.repeat(2500) });
    await secureStoreAdapter.setItem('sb-calopace-auth-token', largeJwtPayload);

    expect(SecureStore.setItemAsync).toHaveBeenCalled();
    expect(mockStore.get('sb-calopace-auth-token.__chunks')).toBe('2');
    expect(await secureStoreAdapter.getItem('sb-calopace-auth-token')).toBe(largeJwtPayload);

    await secureStoreAdapter.removeItem('sb-calopace-auth-token');
    expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
    expect(mockStore.size).toBe(0);
  });
});

describe('Real Auth, Onboarding Persistence, Consent Withdrawal & User Isolation', () => {
  let db: MockDbTables;
  let activeSession: Session | null = null;
  let storedTokenKey = 'sb-auth-token';

  beforeEach(() => {
    resetAllUserStores();
    activeSession = null;
    db = {
      profiles: {},
      consents: {},
      user_targets: {},
    };

    const mockStore = (SecureStore as unknown as { __mockStore: Map<string, string> }).__mockStore;
    mockStore.clear();

    jest.spyOn(supabase.auth, 'signUp').mockImplementation(async (creds) => {
      const email = 'email' in creds ? creds.email : '';
      const session = createFakeSession(`user-${email}`, String(email));
      activeSession = session;
      await secureStoreAdapter.setItem(storedTokenKey, JSON.stringify(session));
      return { data: { user: session.user, session }, error: null } as never;
    });

    jest.spyOn(supabase.auth, 'signInWithPassword').mockImplementation(async (creds) => {
      const email = 'email' in creds ? creds.email : '';
      const normalized = String(email).toLowerCase();
      const userId = normalized.includes('bob') ? 'user-bob' : 'user-alice';
      const session = createFakeSession(userId, normalized);
      activeSession = session;
      await secureStoreAdapter.setItem(storedTokenKey, JSON.stringify(session));
      return { data: { user: session.user, session }, error: null } as never;
    });

    jest.spyOn(supabase.auth, 'signOut').mockImplementation(async () => {
      activeSession = null;
      await secureStoreAdapter.removeItem(storedTokenKey);
      return { error: null } as never;
    });

    jest.spyOn(supabase, 'from').mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          upsert: async (row: Record<string, unknown>) => {
            db.profiles[String(row.id)] = row;
            return { data: row, error: null };
          },
          select: () => ({
            eq: (_col: string, userId: string) => ({
              maybeSingle: async () => ({ data: db.profiles[userId] ?? null, error: null }),
            }),
          }),
        } as never;
      }

      if (table === 'consents') {
        return {
          upsert: async (rows: Record<string, unknown> | Array<Record<string, unknown>>) => {
            const list = Array.isArray(rows) ? rows : [rows];
            for (const row of list) {
              const uid = String(row.user_id);
              const existing = db.consents[uid] ?? [];
              const filtered = existing.filter((c) => c.consent_type !== row.consent_type);
              filtered.push(row);
              db.consents[uid] = filtered;
            }
            return { data: list, error: null };
          },
          select: () => ({
            eq: async (_col: string, userId: string) => ({
              data: db.consents[userId] ?? [],
              error: null,
            }),
          }),
        } as never;
      }

      if (table === 'user_targets') {
        return {
          update: () => ({
            eq: (_c1: string, userId: string) => ({
              eq: async () => {
                db.user_targets[userId] = (db.user_targets[userId] ?? []).map((t) => ({
                  ...t,
                  is_active: false,
                }));
                return { data: null, error: null };
              },
            }),
          }),
          insert: async (row: Record<string, unknown>) => {
            const uid = String(row.user_id);
            db.user_targets[uid] = [...(db.user_targets[uid] ?? []), row];
            return { data: row, error: null };
          },
          select: () => ({
            eq: (_c1: string, userId: string) => ({
              eq: () => ({
                order: () => ({
                  limit: () => ({
                    maybeSingle: async () => {
                      const active = (db.user_targets[userId] ?? []).find((t) => t.is_active);
                      return { data: active ?? null, error: null };
                    },
                  }),
                }),
              }),
            }),
          }),
        } as never;
      }

      return {} as never;
    });
  });

  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('signs up with email+password, stores token in SecureStore, and persists profiles, consents, and user_targets without demo fallback', async () => {
    await render(
      <ThemeProvider>
        <OnboardingScreen />
      </ThemeProvider>,
    );

    expect(screen.queryByText(/Demo Guest Access/i)).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Email'), 'alice@calopace.test');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'Password123!');
    await fireEvent.press(screen.getByText('SIGN IN & CONTINUE'));

    await waitFor(() => expect(screen.getByText('REVIEW MY PLAN')).toBeTruthy());

    // Large token chunked into SecureStore
    const storedToken = await secureStoreAdapter.getItem(storedTokenKey);
    expect(storedToken).toContain('alice@calopace.test');
    expect(activeSession?.user.email).toBe('alice@calopace.test');

    await fireEvent.press(screen.getByText('REVIEW MY PLAN'));
    await waitFor(() => expect(screen.getByText('START MY PLAN')).toBeTruthy());
    await fireEvent.press(screen.getByText('START MY PLAN'));

    const uid = 'user-alice@calopace.test';
    await waitFor(() => expect(db.profiles[uid]).toBeTruthy());

    expect(db.profiles[uid]?.id).toBe(uid);
    expect(db.profiles[uid]?.id).not.toBe('demo-user-1');
    expect(db.profiles[uid]?.is_onboarded).toBe(true);
    expect(db.consents[uid]?.length).toBe(3);
    expect(db.user_targets[uid]?.length).toBe(1);
    expect(db.user_targets[uid]?.[0]?.is_active).toBe(true);
  });

  it('withdraws ai_processing consent in Settings, updates consents table, and disables AI Coach & Photo Scan', async () => {
    const aliceSession = createFakeSession('user-alice', 'alice@calopace.test');
    db.profiles['user-alice'] = {
      id: 'user-alice',
      date_of_birth: '1995-05-10',
      sex: 'female',
      height_cm: 165,
      weight_kg: 62,
      target_weight_kg: 58,
      goal: 'fat_loss',
      activity_level: 'moderate',
      training_days_per_week: 4,
      sensitive_mode: false,
      is_onboarded: true,
    };
    db.consents['user-alice'] = [
      { consent_type: 'health_data', granted: true, withdrawn_at: null },
      { consent_type: 'ai_processing', granted: true, withdrawn_at: null },
      { consent_type: 'analytics', granted: false, withdrawn_at: null },
    ];
    db.user_targets['user-alice'] = [
      {
        calories: 1700,
        protein_grams: 124,
        carbs_grams: 180,
        fat_grams: 54,
        water_ml: 2170,
        step_goal: 10000,
        is_active: true,
      },
    ];

    await hydrateUserSession(aliceSession);
    expect(useAuthStore.getState().consents.ai_processing).toBe(true);

    await render(
      <ThemeProvider>
        <MeScreen />
      </ThemeProvider>,
    );

    const aiSwitch = screen.getByLabelText('Consent ai_processing');
    await fireEvent(aiSwitch, 'valueChange', false);

    await waitFor(() => expect(useAuthStore.getState().consents.ai_processing).toBe(false));
    const storedAiConsent = db.consents['user-alice']?.find(
      (c) => c.consent_type === 'ai_processing',
    );
    expect(storedAiConsent?.granted).toBe(false);
    expect(storedAiConsent?.withdrawn_at).toBeTruthy();

    await cleanup();

    // AI Coach disabled
    await render(
      <ThemeProvider>
        <CoachScreen />
      </ThemeProvider>,
    );
    expect(screen.getByText(/AI Processing consent is withdrawn/i)).toBeTruthy();
    expect(screen.getByPlaceholderText(/Enable AI Processing consent/i).props.editable).toBe(false);

    await cleanup();

    // Photo Scan disabled
    await render(
      <ThemeProvider>
        <FoodScreen />
      </ThemeProvider>,
    );
    await fireEvent.press(screen.getByText('Photo Scan'));
    expect(screen.getByText('AI Photo Scan Disabled')).toBeTruthy();
  });

  it('starts with zero hard-coded demo data, clears all stores on sign out, and isolates users when switching accounts', async () => {
    // 1. Fresh store has zero starter demo data
    const initialToday = useTodayStore.getState();
    expect(initialToday.caloriesLogged).toBe(0);
    expect(initialToday.stepCount).toBe(0);
    expect(initialToday.loggedFoods).toHaveLength(0);
    expect(useAuthStore.getState().streakDays).toBe(0);

    // 2. Sign in as Alice and create activity across all stores
    const signInA = await supabase.auth.signInWithPassword({
      email: 'alice@calopace.test',
      password: 'Password123!',
    });
    db.profiles['user-alice'] = {
      id: 'user-alice',
      date_of_birth: '1995-05-10',
      sex: 'female',
      height_cm: 165,
      weight_kg: 62,
      target_weight_kg: 58,
      goal: 'fat_loss',
      activity_level: 'moderate',
      training_days_per_week: 4,
      sensitive_mode: false,
      is_onboarded: true,
    };
    db.user_targets['user-alice'] = [
      {
        calories: 1750,
        protein_grams: 120,
        carbs_grams: 190,
        fat_grams: 55,
        water_ml: 2170,
        step_goal: 10000,
        is_active: true,
      },
    ];
    await hydrateUserSession(signInA.data.session);

    useTodayStore.getState().addFoodLog({
      name: 'Alice Oat Bowl',
      serving: '1 bowl',
      mealSlot: 'Breakfast',
      calories: 380,
      protein: 24,
      carbs: 48,
      fat: 9,
      method: 'Manual log',
    });
    useTodayStore.getState().logWater(500);
    useTodayStore.getState().setStepCount(4200);
    useWorkoutStore.getState().addCompletedSet({ setNumber: 1, weightKg: 40, reps: 10, rpe: 8 });
    useProgressStore.getState().addWeightEntry({ day: '2026-12-01', weightKg: 62 });
    useCoachStore.getState().appendMessages([{ id: 'm1', role: 'user', text: 'Alice question' }]);

    expect(useTodayStore.getState().loggedFoods).toHaveLength(1);
    expect(useWorkoutStore.getState().completedSets).toHaveLength(1);

    // 3. Sign out clears SecureStore + every store
    await signOutAndClearSession();
    expect(await secureStoreAdapter.getItem(storedTokenKey)).toBeNull();
    expect(useAuthStore.getState().session).toBeNull();
    expect(useTodayStore.getState().loggedFoods).toHaveLength(0);
    expect(useTodayStore.getState().caloriesLogged).toBe(0);
    expect(useTodayStore.getState().waterMl).toBe(0);
    expect(useTodayStore.getState().stepCount).toBe(0);
    expect(useWorkoutStore.getState().completedSets).toHaveLength(0);
    expect(useProgressStore.getState().weightEntries).toHaveLength(0);
    expect(useCoachStore.getState().messages).toHaveLength(0);

    // 4. Sign in as Bob -> sees zero Alice data and only Bob's targets
    const signInB = await supabase.auth.signInWithPassword({
      email: 'bob@calopace.test',
      password: 'Password123!',
    });
    db.profiles['user-bob'] = {
      id: 'user-bob',
      date_of_birth: '1990-01-15',
      sex: 'male',
      height_cm: 180,
      weight_kg: 84,
      target_weight_kg: 78,
      goal: 'muscle_gain',
      activity_level: 'very_active',
      training_days_per_week: 5,
      sensitive_mode: false,
      is_onboarded: true,
    };
    db.user_targets['user-bob'] = [
      {
        calories: 2800,
        protein_grams: 165,
        carbs_grams: 340,
        fat_grams: 80,
        water_ml: 2940,
        step_goal: 12000,
        is_active: true,
      },
    ];
    await hydrateUserSession(signInB.data.session);

    expect(useAuthStore.getState().user?.email).toBe('bob@calopace.test');
    expect(useTodayStore.getState().calorieTarget).toBe(2800);
    expect(useTodayStore.getState().caloriesLogged).toBe(0);
    expect(useTodayStore.getState().loggedFoods).toHaveLength(0);
    expect(useWorkoutStore.getState().completedSets).toHaveLength(0);
    expect(useProgressStore.getState().weightEntries).toHaveLength(0);
    expect(useCoachStore.getState().messages).toHaveLength(0);
  });
});
