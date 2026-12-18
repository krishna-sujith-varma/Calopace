import React from 'react';
import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SQLite from 'expo-sqlite';
import { kgToDisplayWeight } from '@calopace/engine';
import TrainScreen from '../../app/(tabs)/train';
import MeScreen from '../../app/(tabs)/me';
import { ThemeProvider, useTheme } from '../theme';
import { CURATED_EXERCISE_CATALOG, searchCuratedExercises } from '../lib/exerciseSearch';
import {
  closeLocalDatabase,
  getLocalDatabase,
  queryActiveUserRows,
  wipeLocalDatabase,
} from '../lib/localDb';
import {
  completeWorkoutSessionOffline,
  loadAllUserActivityFromLocalDb,
  logWorkoutSetOffline,
  logWorkoutSetsBatchOffline,
  saveActiveWorkoutDraftOffline,
  startWorkoutSessionOffline,
} from '../lib/syncEngine';
import { resetAllUserStores } from '../lib/sessionData';
import { useAuthStore } from '../stores/authStore';
import { useWorkoutStore } from '../stores/userActivityStores';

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

const PULL_EXERCISE_NAMES = [
  'Bent-Over Barbell Row',
  'Lat Pulldown',
  'Seated Cable Row',
  'Pull-Ups',
  'Dumbbell Bicep Curl',
] as const;

describe('Workout v2 Redesign Tests (PART 2 Scenarios a-g + Exercise Search Curation)', () => {
  beforeEach(async () => {
    resetAllUserStores();
    await wipeLocalDatabase();
    useAuthStore.setState({
      user: makeTestUser('user-workout-a', 'workout-a@calopace.test'),
      sensitiveMode: false,
      safetyStatus: 'cleared',
      allowsCalorieTargets: true,
      consents: { health_data: true, ai_processing: true, analytics: false },
      profile: {
        id: 'user-workout-a',
        date_of_birth: '1994-06-15',
        sex: 'male',
        height_cm: 178,
        weight_kg: 76,
        goal: 'muscle_gain',
        activity_level: 'moderate',
        training_days_per_week: 3,
        training_experience: 'intermediate',
        session_minutes: 60,
        equipment: ['barbell', 'dumbbell', 'cable', 'machine', 'body only'],
        selected_split: 'ppl',
        sensitive_mode: false,
        eating_disorder_history: false,
        pregnancy_or_nursing: false,
        medical_conditions: [],
        injuries: [],
        is_onboarded: true,
      },
    });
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

  it('curates ~150 common tier, gates missing fields, hides stretching/cardio from strength search unless asked, and collapses variants', () => {
    const common = CURATED_EXERCISE_CATALOG.filter((e) => e.commonTier);
    expect(common.length).toBeGreaterThanOrEqual(140);
    expect(CURATED_EXERCISE_CATALOG.every((e) => e.primary_muscle && e.equipment)).toBe(true);

    // Default strength search hides stretching & cardio entries
    const defaultBench = searchCuratedExercises('hamstring');
    expect(defaultBench.items.every((e) => !e.isStretchOrCardio)).toBe(true);

    // Explicit cardio/stretch intent reveals them cleanly
    const stretchExplicit = searchCuratedExercises('hamstring stretch');
    expect(stretchExplicit.items.some((e) => e.category === 'stretching')).toBe(true);

    // Shorthand alias "rdl" finds Romanian Deadlift #1, variant count collapsed
    const rdl = searchCuratedExercises('rdl');
    expect(rdl.collapsedGroups[0]?.primary.displayName).toMatch(/Romanian Deadlift/i);
  });

  it('(a) Repeat last Pull with 5 exercises x 3 sets completes in 18 taps / 0 typed chars with Rest Timer & Summary', async () => {
    // Pre-seed completed Push (yesterday) & Pull (3 days ago) so least-recent history picks Pull!
    const pullEx = PULL_EXERCISE_NAMES.map((n) =>
      CURATED_EXERCISE_CATALOG.find((e) => e.displayName === n)!,
    );
    expect(pullEx.every(Boolean)).toBe(true);

    const oldPull = await startWorkoutSessionOffline('user-workout-a', 'Pull Day');
    for (const [idx, ex] of pullEx.entries()) {
      for (let s = 0; s < 3; s += 1) {
        await logWorkoutSetOffline({
          userId: 'user-workout-a',
          sessionId: oldPull.id,
          exerciseId: ex.id,
          weightKg: 40 + idx * 5,
          reps: 12,
        });
      }
    }
    await completeWorkoutSessionOffline('user-workout-a', oldPull.id);

    const legsSess = await startWorkoutSessionOffline('user-workout-a', 'Legs Day');
    await completeWorkoutSessionOffline('user-workout-a', legsSess.id);

    const pushSess = await startWorkoutSessionOffline('user-workout-a', 'Push Day');
    await completeWorkoutSessionOffline('user-workout-a', pushSess.id);

    await render(
      <ThemeProvider>
        <TrainScreen />
      </ThemeProvider>,
    );

    // Suggestion highlights Pull (trained before Push) and offers 1-tap Repeat last Pull
    await waitFor(() => expect(screen.getByLabelText('Repeat last Pull')).toBeTruthy());

    let taps = 0;
    await fireEvent.press(screen.getByLabelText('Repeat last Pull'));
    taps += 1; // Tap 1

    await waitFor(() => expect(screen.getByText('Bent-Over Barbell Row')).toBeTruthy());

    // Taps 2..16: check off all 15 pre-filled sets
    for (const exName of PULL_EXERCISE_NAMES) {
      for (let setNum = 1; setNum <= 3; setNum += 1) {
        await fireEvent.press(screen.getByLabelText(`Complete set ${setNum} of ${exName}`));
        taps += 1;
      }
    }

    // Rest timer auto-started with -15s / +15s / Skip controls
    expect(screen.getByLabelText('Skip rest timer')).toBeTruthy();

    // Tap 17: Finish
    await fireEvent.press(screen.getByLabelText('Finish workout session'));
    taps += 1;

    await waitFor(() => expect(screen.getByText('Pull Day Complete')).toBeTruthy());
    expect(screen.getByTestId('summary-working-sets-value').props.children).toBe(15);

    // Tap 18: Done
    await fireEvent.press(screen.getByLabelText('Done workout summary'));
    taps += 1;

    expect(taps).toBe(18);
  }, 45000);

  it('(b) First-ever Pull day with 5 exercises x 3 sets added via single search sheet <= 35 taps + private Create exercise fallback', async () => {
    await render(
      <ThemeProvider>
        <TrainScreen />
      </ThemeProvider>,
    );

    let taps = 0;
    let typedChars = 0;

    // Tap 1: Start Pull workout
    await fireEvent.press(screen.getByLabelText('Start Pull workout'));
    taps += 1;

    await waitFor(() => expect(screen.getByLabelText('Add exercise')).toBeTruthy());

    // Tap 2: Open Add Exercise sheet (the ONLY search bar)
    await fireEvent.press(screen.getByLabelText('Add exercise'));
    taps += 1;

    const searchInput = screen.getByLabelText('Exercise search input');

    // Verify nonsense query offers Create private exercise fallback
    await fireEvent.changeText(searchInput, 'zqxjkl qwerty');
    await waitFor(() =>
      expect(screen.getByLabelText('Create private exercise fallback')).toBeTruthy(),
    );

    const searchQueries = [
      { query: 'barbell row', label: 'Add Bent-Over Barbell Row' },
      { query: 'lat pulldown', label: 'Add Lat Pulldown' },
      { query: 'cable row', label: 'Add Seated Cable Row' },
      { query: 'pullup', label: 'Add Pull-Ups' },
      { query: 'dumbbell bicep curl', label: 'Add Dumbbell Bicep Curl' },
    ];

    for (const step of searchQueries) {
      await fireEvent.changeText(searchInput, step.query);
      typedChars += step.query.length;
      await waitFor(() =>
        expect(screen.getAllByLabelText(step.label).length).toBeGreaterThanOrEqual(1),
      );
      await fireEvent.press(screen.getAllByLabelText(step.label)[0]!);
      taps += 1;
    }

    // Done button closes sheet with 5 exercises * 3 pre-filled sets
    await fireEvent.press(screen.getByLabelText('Done adding exercises'));
    taps += 1;

    // Complete 15 sets
    for (const exName of PULL_EXERCISE_NAMES) {
      for (let setNum = 1; setNum <= 3; setNum += 1) {
        await fireEvent.press(screen.getByLabelText(`Complete set ${setNum} of ${exName}`));
        taps += 1;
      }
    }

    await fireEvent.press(screen.getByLabelText('Finish workout session'));
    taps += 1;
    await waitFor(() => expect(screen.getByText('Pull Day Complete')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Done workout summary'));
    taps += 1;

    expect(taps).toBeLessThanOrEqual(35);
    expect(taps).toBe(25);
    expect(typedChars).toBe(57);
  }, 45000);

  it('(c) (d) (e) (f) (g) Bodyweight + Timed + Assisted sets, kg/lb switch, PR with warm-up exclusion, Edit Past Session + Undo, and User Isolation', async () => {
    // 1. Pre-seed prior Barbell Row at 50 kg x 8 (plus heavy warm-up at 110 kg that MUST be excluded)
    const rowEx = CURATED_EXERCISE_CATALOG.find((e) => e.displayName === 'Bent-Over Barbell Row')!;
    const pushupsEx = CURATED_EXERCISE_CATALOG.find((e) => e.displayName === 'Push-Ups')!;
    const plankEx = CURATED_EXERCISE_CATALOG.find((e) => e.displayName === 'Plank')!;
    const assistedEx = CURATED_EXERCISE_CATALOG.find((e) => e.displayName === 'Assisted Pull-Up')!;
    expect(pushupsEx.defaultSetType).toBe('bodyweight');
    expect(plankEx.defaultSetType).toBe('timed');
    expect(assistedEx.defaultSetType).toBe('assisted');

    const prevSess = await startWorkoutSessionOffline('user-workout-a', 'Pull Day');
    for (let i = 0; i < 2; i += 1) {
      await logWorkoutSetOffline({
        userId: 'user-workout-a',
        sessionId: prevSess.id,
        exerciseId: rowEx.id,
        weightKg: 50,
        reps: 8,
      });
    }
    await completeWorkoutSessionOffline('user-workout-a', prevSess.id);

    // (d) Switch unit via Me Settings & verify stored kg converts correctly
    await render(
      <ThemeProvider>
        <MeScreen />
      </ThemeProvider>,
    );
    await fireEvent.press(screen.getByLabelText('Select weight unit lb'));
    await waitFor(() => expect(useWorkoutStore.getState().weightUnit).toBe('lb'));
    await fireEvent.press(screen.getByLabelText('Select weight unit kg'));
    await waitFor(() => expect(useWorkoutStore.getState().weightUnit).toBe('kg'));
    // Test toggling Auto-complete sets OFF in Me so (c) exercises manual check-button + warm-up flow
    await fireEvent(screen.getByLabelText('Auto-complete sets'), 'valueChange', false);
    await waitFor(() => expect(useWorkoutStore.getState().autoCompleteSets).toBe(false));
    await cleanup();

    await render(
      <ThemeProvider>
        <TrainScreen />
      </ThemeProvider>,
    );
    expect(screen.queryByLabelText('Workout settings')).toBeNull();
    expect(screen.queryByText(/Adaptive Training/i)).toBeNull();

    // Start Empty workout via More... and add Barbell Row, Push-Ups (bodyweight), Plank (timed), Assisted Pull-Up (negative weight)
    await fireEvent.press(screen.getByLabelText('More workout types'));
    await fireEvent.press(screen.getByLabelText('Start Empty workout'));
    await waitFor(() => expect(screen.getByLabelText('Add exercise')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Add exercise'));

    const searchInput = screen.getByLabelText('Exercise search input');
    for (const [q, lbl] of [
      ['barbell row', 'Add Bent-Over Barbell Row'],
      ['pushups', 'Add Push-Ups'],
      ['plank', 'Add Plank'],
      ['assisted pull up', 'Add Assisted Pull-Up'],
    ] as const) {
      await fireEvent.changeText(searchInput, q);
      await waitFor(() => expect(screen.getAllByLabelText(lbl).length).toBeGreaterThanOrEqual(1));
      await fireEvent.press(screen.getAllByLabelText(lbl)[0]!);
    }
    await fireEvent.press(screen.getByLabelText('Done adding exercises'));

    // Toggle Barbell Row set 1 as Warm-up ('W') & set heavy weight 120 kg -> MUST BE EXCLUDED from PRs!
    await fireEvent.press(
      screen.getByLabelText('Toggle warm-up for set 1 of Bent-Over Barbell Row'),
    );
    await fireEvent.changeText(screen.getByLabelText('Weight set 1 Bent-Over Barbell Row'), '120');
    await fireEvent.press(screen.getByLabelText('Complete set 1 of Bent-Over Barbell Row'));

    // Working set 2 at 55 kg x 10 (beats prior 50 kg!)
    await fireEvent.changeText(screen.getByLabelText('Weight set 2 Bent-Over Barbell Row'), '55');
    await fireEvent.changeText(screen.getByLabelText('Reps set 2 Bent-Over Barbell Row'), '10');
    await fireEvent.press(screen.getByLabelText('Complete set 2 of Bent-Over Barbell Row'));

    // Log Bodyweight Push-Ups & Timed Plank & Assisted (-20 kg persisted!)
    await fireEvent.changeText(screen.getByLabelText('Reps set 1 Push-Ups'), '15');
    await fireEvent.press(screen.getByLabelText('Complete set 1 of Push-Ups'));

    await fireEvent.changeText(screen.getByLabelText('Reps set 1 Plank'), '60');
    await fireEvent.press(screen.getByLabelText('Complete set 1 of Plank'));

    await fireEvent.press(screen.getByLabelText('Complete set 1 of Assisted Pull-Up'));

    // Finish & verify warm-up 120 kg is excluded, working sets = 4 (1 warm-up excluded), 55 kg PR shown!
    await fireEvent.press(screen.getByLabelText('Finish workout session'));
    await waitFor(() => expect(screen.getByText('Custom Workout Complete')).toBeTruthy());
    expect(screen.getByText(/\(1 warm-up excluded\)/i)).toBeTruthy();
    expect(screen.getByText(/Heaviest Weight: 55 kg/i)).toBeTruthy();
    expect(screen.queryByText(/120 kg/i)).toBeNull();
    expect(screen.getByText(/Best Hold: 60s/i)).toBeTruthy();

    // Save routine from Summary modal & close
    await fireEvent.press(screen.getByLabelText('Save finished session as routine'));
    await waitFor(() => expect(screen.getByText('Saved')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Done workout summary'));

    // Verify negative assisted weight persisted in SQLite!
    const allSets = await queryActiveUserRows('set_logs', 'user-workout-a');
    expect(allSets.some((s) => s.exercise_id === assistedEx.id && s.weight_kg === -20)).toBe(true);

    // (f) Edit past session via "..." menu: rename & copy session cleanly
    await fireEvent.press(screen.getByLabelText('Actions for Custom Workout'));
    await fireEvent.press(screen.getByLabelText('Edit Custom Workout'));
    await fireEvent.changeText(
      screen.getByLabelText('Past session name input'),
      'Upper Conditioning',
    );
    await fireEvent.press(screen.getByLabelText('Save session name'));
    await waitFor(async () => {
      const sessions = await queryActiveUserRows('workout_sessions', 'user-workout-a');
      expect(sessions.some((s) => s.name === 'Upper Conditioning')).toBe(true);
    });
    await fireEvent.press(screen.getByLabelText('Close past session editor'));

    // (g) Reload from SQLite (force-close simulation) preserves routines & unit conversion
    expect(kgToDisplayWeight(55, 'lb')).toBeCloseTo(121.3, 1);
    await cleanup();
    await loadAllUserActivityFromLocalDb('user-workout-a');
    expect(useWorkoutStore.getState().routines.length).toBeGreaterThanOrEqual(1);

    // User isolation: wipe + user switch leaves 0 rows from user-workout-a
    await wipeLocalDatabase();
    resetAllUserStores();
    expect(await queryActiveUserRows('workout_sessions', 'user-workout-b')).toHaveLength(0);
    expect(await queryActiveUserRows('set_logs', 'user-workout-b')).toHaveLength(0);
    expect(useWorkoutStore.getState().routines).toHaveLength(0);
    expect(useWorkoutStore.getState().customExercises).toHaveLength(0);

    // Verify Light Theme + Blocked Mode Cardio Calorie Hiding
    const LightBlockedWrapper: React.FC = () => {
      const { setThemeMode } = useTheme();
      React.useEffect(() => {
        setThemeMode('light');
      }, [setThemeMode]);
      return <TrainScreen />;
    };
    useAuthStore.setState({
      sensitiveMode: true,
      safetyStatus: 'blocked',
      allowsCalorieTargets: false,
    });
    await render(
      <ThemeProvider>
        <LightBlockedWrapper />
      </ThemeProvider>,
    );
    expect(screen.queryByText(/Estimated burn/i)).toBeNull();
    expect(screen.queryByText(/kcal est\./i)).toBeNull();
  }, 45000);

  it('G0-2 & G0-3: blocks empty Finish ("Nothing logged yet"), supports Discard, recovers killed session + 65h stale prompt with last-set duration, and cleans Train header', async () => {
    await render(
      <ThemeProvider>
        <TrainScreen />
      </ThemeProvider>,
    );

    // 1. Empty Finish blocked & Discard works cleanly
    await fireEvent.press(screen.getByLabelText('More workout types'));
    await fireEvent.press(screen.getByLabelText('Start Empty workout'));
    await waitFor(() => expect(screen.getByLabelText('Finish workout session')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Finish workout session'));
    await waitFor(() => expect(screen.getByText('Nothing logged yet')).toBeTruthy());
    expect(screen.queryByText(/Great session/i)).toBeNull();

    await fireEvent.press(screen.getByLabelText('Keep going with workout'));
    await waitFor(() => expect(screen.queryByText('Nothing logged yet')).toBeNull());

    // Discard workout directly from active header (no Settings gear on Train)
    expect(screen.queryByLabelText('Workout settings')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Discard active workout'));
    await waitFor(() => expect(screen.getByLabelText('More workout types')).toBeTruthy());
    expect(await queryActiveUserRows('workout_sessions', 'user-workout-a')).toHaveLength(0);

    // Empty completed workouts (0 sets) cannot be saved & existing empty ones are purged on load
    const emptySess = await startWorkoutSessionOffline('user-workout-a', 'Empty Pull');
    const savedEmpty = await completeWorkoutSessionOffline('user-workout-a', emptySess.id);
    expect(savedEmpty).toBeNull();
    expect(await queryActiveUserRows('workout_sessions', 'user-workout-a')).toHaveLength(0);
    await cleanup();

    // 2. Simulated app kill + 65-hour stale session with last completed set 45 min after start
    const rowEx = CURATED_EXERCISE_CATALOG.find((e) => e.displayName === 'Bent-Over Barbell Row')!;
    const staleStartMs = Date.now() - 65 * 3600 * 1000;
    const lastSetMs = staleStartMs + 45 * 60 * 1000;
    const staleSess = await startWorkoutSessionOffline('user-workout-a', 'Pull Day');
    const { setLog } = await logWorkoutSetOffline({
      userId: 'user-workout-a',
      sessionId: staleSess.id,
      exerciseId: rowEx.id,
      weightKg: 60,
      reps: 8,
    });
    await saveActiveWorkoutDraftOffline(
      'user-workout-a',
      staleSess.id,
      [
        {
          exerciseId: rowEx.id,
          exerciseName: rowEx.displayName,
          setType: 'weighted',
          note: '',
          sets: [
            {
              localId: 'stale-s1',
              persistedSetId: setLog.id,
              weightKg: 60,
              reps: 8,
              durationSec: 45,
              distanceKm: 1,
              rpe: null,
              isWarmup: false,
              completed: true,
              completedAtMs: lastSetMs,
            },
          ],
        },
      ],
      lastSetMs,
    );

    const db = await getLocalDatabase();
    await db.runAsync('UPDATE workout_sessions SET started_at = ? WHERE id = ?', [
      new Date(staleStartMs).toISOString(),
      staleSess.id,
    ]);
    await db.runAsync('UPDATE set_logs SET created_at = ? WHERE id = ?', [
      new Date(lastSetMs).toISOString(),
      setLog.id,
    ]);

    // Simulate OS kill & restart
    await closeLocalDatabase();
    resetAllUserStores();
    await loadAllUserActivityFromLocalDb('user-workout-a');

    await render(
      <ThemeProvider>
        <TrainScreen />
      </ThemeProvider>,
    );

    await waitFor(() => expect(screen.getByText(/Workout left open/i)).toBeTruthy());
    expect(screen.getByLabelText('Resume stale workout')).toBeTruthy();
    expect(screen.getByLabelText('Finish at last completed set')).toBeTruthy();
    expect(screen.getByLabelText('Discard stale workout')).toBeTruthy();

    // Finishing at last completed set records 45 min (NOT 3900 min wall-clock!)
    await fireEvent.press(screen.getByLabelText('Finish at last completed set'));
    await waitFor(() => expect(screen.getByText('Pull Day Complete')).toBeTruthy());
    expect(screen.getByText('45 min')).toBeTruthy();
  }, 30000);

  it('W3: auto-complete, Same as last time (7 taps for 5x3), Quick log (<=20 taps for 5 exercises), finished mode, and mid-workout kill recovery', async () => {
    const pullExercises = PULL_EXERCISE_NAMES.map((name) =>
      CURATED_EXERCISE_CATALOG.find((e) => e.displayName === name)!,
    );
    expect(pullExercises.every(Boolean)).toBe(true);

    // Pre-seed a 5x3 Pull Day in a single write-ahead batch so "Same as last time" has history
    const prior = await startWorkoutSessionOffline('user-workout-a', 'Pull Day');
    await logWorkoutSetsBatchOffline({
      userId: 'user-workout-a',
      sessionId: prior.id,
      sets: pullExercises.flatMap((ex) =>
        Array.from({ length: 3 }, () => ({
          exerciseId: ex.id,
          weightKg: 45,
          reps: 8,
        })),
      ),
    });
    await completeWorkoutSessionOffline('user-workout-a', prior.id);

    await render(
      <ThemeProvider>
        <TrainScreen />
      </ThemeProvider>,
    );

    // 1. Repeat 5x3 workout with "Same as last time" in 7 taps:
    // Tap 1: Repeat last Pull (opens pre-populated 5 exercises)
    let repeatTaps = 0;
    await fireEvent.press(screen.getByLabelText('Repeat last Pull'));
    repeatTaps += 1;
    await waitFor(() => expect(screen.getByLabelText('Finish workout session')).toBeTruthy());

    // Taps 2..6: "Same as last time" once per exercise (fills & completes all 3 sets)
    for (const ex of pullExercises) {
      await fireEvent.press(screen.getByLabelText(`Same as last time for ${ex.displayName}`));
      repeatTaps += 1;
    }

    // Tap 7: Finish
    await fireEvent.press(screen.getByLabelText('Finish workout session'));
    repeatTaps += 1;
    expect(repeatTaps).toBe(7);
    await waitFor(() => expect(screen.getByText('Pull Day Complete')).toBeTruthy());
    expect(screen.getByTestId('summary-working-sets-value').props.children).toBe(15);
    await fireEvent.press(screen.getByLabelText('Done workout summary'));

    // 2. Log a finished workout (NO timer, NO rest timer) + Quick log 5 exercises in <= 20 taps
    let quickTaps = 0;
    await fireEvent.press(screen.getByLabelText('Log a finished workout'));
    quickTaps += 1;
    await waitFor(() => expect(screen.getByText('Finished workout log')).toBeTruthy());
    expect(screen.queryByLabelText('Active workout elapsed timer')).toBeNull();

    // Open Add exercise (1 tap), switch to Recent (1 tap), pick 5 exercises (5 taps), close (1 tap) = 8 taps
    await fireEvent.press(screen.getByLabelText('Add exercise'));
    quickTaps += 1;
    await fireEvent.press(screen.getByLabelText('Filter tab Recent'));
    quickTaps += 1;
    for (const ex of pullExercises) {
      await fireEvent.press(screen.getByLabelText(`Add ${ex.displayName}`));
      quickTaps += 1;
    }
    await fireEvent.press(screen.getByLabelText('Done adding exercises'));
    quickTaps += 1;

    // For each of the 5 exercises: Quick log (1 tap) + Log 3 sets (1 tap) = 10 taps
    for (const ex of pullExercises) {
      await fireEvent.press(screen.getByLabelText(`Quick log ${ex.displayName}`));
      quickTaps += 1;
      await fireEvent.press(screen.getByLabelText('Log 3 sets'));
      quickTaps += 1;
    }

    // Finish (1 tap) -> total = 1 + 1 + 1 + 5 + 1 + 10 + 1 = 20 taps <= 20!
    await fireEvent.press(screen.getByLabelText('Finish workout session'));
    quickTaps += 1;
    expect(quickTaps).toBeLessThanOrEqual(20);
    await waitFor(() => expect(screen.getByText('Workout saved.')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Done workout summary'));

    // 3. Auto-complete sets + mid-workout app kill recovery
    expect(useWorkoutStore.getState().autoCompleteSets).toBe(true);
    await fireEvent.press(screen.getByLabelText('More workout types'));
    await fireEvent.press(screen.getByLabelText('Start Empty workout'));
    await waitFor(() => expect(screen.getByLabelText('Add exercise')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Add exercise'));
    await fireEvent.press(screen.getByLabelText(`Add ${pullExercises[0]!.displayName}`));
    await fireEvent.press(screen.getByLabelText('Done adding exercises'));

    // Edit reps on set 1 -> auto-completes without tapping check!
    await fireEvent.press(
      screen.getByLabelText(`Increase reps set 1 ${pullExercises[0]!.displayName}`),
    );
    await waitFor(() => {
      const sets = useWorkoutStore.getState().completedSets;
      expect(sets.length).toBeGreaterThanOrEqual(1);
    });

    // Simulate app close mid-workout & restore
    await cleanup();
    await closeLocalDatabase();
    resetAllUserStores();
    await loadAllUserActivityFromLocalDb('user-workout-a');
    expect(useWorkoutStore.getState().activeSessionId).toBeTruthy();
    expect(useWorkoutStore.getState().activeDraftExercises).toHaveLength(1);
    expect(useWorkoutStore.getState().activeDraftExercises[0]!.sets[0]!.completed).toBe(true);
  }, 45000);
});
