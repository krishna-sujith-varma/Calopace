import React from 'react';
import { Linking, PixelRatio, StyleSheet } from 'react-native';
import * as RN from 'react-native';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as Haptics from 'expo-haptics';
import * as SQLite from 'expo-sqlite';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { scaleNutrition } from '@calopace/engine';
import { ThemeProvider, useTheme } from '../theme';
import { ActiveExerciseCard } from '../components/workout/ActiveExerciseCard';
import { FoodTrayPanel, type ComputedTrayItem } from '../components/food/FoodTrayPanel';
import TodayScreen from '../../app/(tabs)/today';
import MeScreen, { buildProblemReportMailtoUrl } from '../../app/(tabs)/me';
import TrainScreen from '../../app/(tabs)/train';
import { CURATED_EXERCISE_CATALOG } from '../lib/exerciseSearch';
import {
  __setRestNotificationStatusForTest,
  playForegroundRestEndAlert,
} from '../lib/restNotifications';
import { closeLocalDatabase, wipeLocalDatabase } from '../lib/localDb';
import { resetAllUserStores } from '../lib/sessionData';
import { logFoodOffline, startWorkoutSessionOffline } from '../lib/syncEngine';
import { useAuthStore } from '../stores/authStore';
import { useTodayStore } from '../stores/todayStore';
import { useWorkoutStore } from '../stores/userActivityStores';
import { LOCAL_FOOD_CATALOG } from '../lib/catalog';

function ThemeSetterWrapper({
  mode,
  children,
}: {
  mode: 'dark' | 'light';
  children: React.ReactNode;
}) {
  const { setThemeMode } = useTheme();
  React.useEffect(() => {
    setThemeMode(mode);
  }, [mode, setThemeMode]);
  return <>{children}</>;
}

describe('Polish Pass Tests (Rest Opt-in, 360/411/840 x 1.3/2.0 Responsive Matrix, Report a Problem)', () => {
  beforeEach(async () => {
    await wipeLocalDatabase();
    resetAllUserStores();
    __setRestNotificationStatusForTest(null);
    jest.clearAllMocks();
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await cleanup();
    await closeLocalDatabase();
    const sqliteMod = SQLite as unknown as { __destroyAllTestDatabases?: () => Promise<void> };
    await sqliteMod.__destroyAllTestDatabases?.();
  });

  it('shows non-blocking "Get an alert when rest ends?" once on first rest start and preserves foreground haptic/sound', async () => {
    __setRestNotificationStatusForTest('undetermined');

    useAuthStore.setState({
      user: {
        id: 'user-rest-prompt',
        email: 'rest@calopace.test',
        aud: 'authenticated',
        role: 'authenticated',
        app_metadata: {},
        user_metadata: {},
        created_at: '2026-12-01T00:00:00.000Z',
      } as never,
      allowsCalorieTargets: true,
      sensitiveMode: false,
      safetyStatus: 'cleared',
    });

    const bench = CURATED_EXERCISE_CATALOG.find((e) => e.displayName === 'Barbell Bench Press')!;
    const sess = await startWorkoutSessionOffline('user-rest-prompt', 'Push Day');
    useWorkoutStore.getState().setActiveDraft(sess.id, [
      {
        exerciseId: bench.id,
        exerciseName: bench.displayName,
        setType: 'weighted',
        note: '',
        sets: [
          {
            localId: 's1',
            weightKg: 60,
            reps: 8,
            durationSec: 45,
            distanceKm: 1,
            rpe: null,
            isWarmup: false,
            completed: false,
          },
          {
            localId: 's2',
            weightKg: 60,
            reps: 8,
            durationSec: 45,
            distanceKm: 1,
            rpe: null,
            isWarmup: false,
            completed: false,
          },
        ],
      },
    ]);

    await render(
      <ThemeProvider>
        <TrainScreen />
      </ThemeProvider>,
    );

    // Completing set 1 starts rest timer and surfaces optional non-blocking prompt
    await fireEvent.press(screen.getByLabelText(`Complete set 1 of ${bench.displayName}`));
    await waitFor(() => expect(screen.getByText('Get an alert when rest ends?')).toBeTruthy());

    // Dismissing prompt persists decision; completing set 2 never blocks or re-prompts
    await fireEvent.press(screen.getByLabelText('Dismiss rest end alert prompt'));
    await waitFor(() => expect(screen.queryByText('Get an alert when rest ends?')).toBeNull());

    await fireEvent.press(screen.getByLabelText(`Complete set 2 of ${bench.displayName}`));
    expect(screen.queryByText('Get an alert when rest ends?')).toBeNull();

    // Foreground alert always fires haptic cleanly
    await playForegroundRestEndAlert(false);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(
      Haptics.NotificationFeedbackType.Success,
    );
  }, 20000);

  it('renders ActiveExerciseCard (+6-col RPE), FoodTrayPanel, and TodayScreen cleanly across 360/411/840 dp x 1.3/2.0 font scales in Dark & Light', async () => {
    const sampleFood = LOCAL_FOOD_CATALOG[0]!;
    const scaled = scaleNutrition(
      {
        calories: sampleFood.calories,
        protein_g: sampleFood.protein_g,
        carbs_g: sampleFood.carbs_g,
        fat_g: sampleFood.fat_g,
        fiber_g: sampleFood.fiber_g ?? 0,
      },
      100,
    );
    const trayItems: ComputedTrayItem[] = [
      {
        entry: { key: 't1', food: sampleFood, quantity: 100, unit: 'g', grams: 100 },
        nutrition: scaled,
        grams: 100,
      },
    ];

    useAuthStore.setState({
      user: { id: 'user-matrix', email: 'matrix@calopace.test' } as never,
      allowsCalorieTargets: true,
      sensitiveMode: false,
      streakDays: 5,
    });
    useTodayStore.setState({
      caloriesLogged: 1450,
      calorieTarget: 2200,
      proteinLogged: 110,
      proteinTarget: 160,
      carbsLogged: 150,
      carbsTarget: 240,
      fatLogged: 45,
      fatTarget: 70,
      waterMl: 1500,
      waterTargetMl: 2500,
      stepCount: 7200,
      stepTarget: 10000,
    });

    const widths = [360, 411, 840] as const;
    const scales = [1.3, 2.0] as const;
    const themes = ['dark', 'light'] as const;

    for (const width of widths) {
      for (const fontScale of scales) {
        for (const mode of themes) {
          jest.spyOn(RN.Dimensions, 'get').mockReturnValue({
            width,
            height: 800,
            scale: 2,
            fontScale,
          });
          jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({
            width,
            height: 800,
            scale: 2,
            fontScale,
          });
          jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(fontScale);

          // 1. Active Workout Card + 6-col Set Row
          await render(
            <ThemeProvider>
              <ThemeSetterWrapper mode={mode}>
                <ActiveExerciseCard
                  card={{
                    exerciseId: 'barbell_bench_press',
                    exerciseName: 'Barbell Bench Press',
                    setType: 'weighted',
                    note: '',
                    sets: [
                      {
                        localId: 'r1',
                        weightKg: 80,
                        reps: 8,
                        durationSec: 45,
                        distanceKm: 1,
                        rpe: 8,
                        isWarmup: false,
                        completed: false,
                      },
                    ],
                  }}
                  weightUnit="kg"
                  previousSets={[{ weightKg: 77.5, reps: 8, setType: 'weighted' }]}
                  progressionHintKg={82.5}
                  progressionReason="Hit top of rep range"
                  onChangeSetType={jest.fn()}
                  onChangeNote={jest.fn()}
                  onApplyProgression={jest.fn()}
                  onUpdateSetRow={jest.fn()}
                  onToggleCompleteSet={jest.fn()}
                  onAddSet={jest.fn()}
                  onDeleteSet={jest.fn()}
                  onRemoveExercise={jest.fn()}
                />
              </ThemeSetterWrapper>
            </ThemeProvider>,
          );

          await fireEvent.press(screen.getByLabelText('Toggle RPE for Barbell Bench Press'));
          expect(screen.getByLabelText('Weight set 1 Barbell Bench Press')).toBeTruthy();
          expect(screen.getByLabelText('Reps set 1 Barbell Bench Press')).toBeTruthy();
          expect(screen.getByLabelText('RPE set 1 Barbell Bench Press')).toBeTruthy();
          expect(screen.getByLabelText('Complete set 1 of Barbell Bench Press')).toBeTruthy();

          if (fontScale === 1.3) {
            // Standard 6-column row remains inline and usable at 360dp x 1.3x
            expect(screen.queryByTestId('set-row-accessible-wrap')).toBeNull();
          } else {
            // Accessible 2.0x wraps cleanly to prevent digit/button clipping
            expect(screen.getByTestId('set-row-accessible-wrap')).toBeTruthy();
          }
          await cleanup();

          // 2. Food Tray Panel (verify zero fixed-height clipping on qty input)
          await render(
            <ThemeProvider>
              <ThemeSetterWrapper mode={mode}>
                <FoodTrayPanel
                  selectedSlot="Lunch"
                  items={trayItems}
                  totals={scaled}
                  totalGrams={100}
                  hideCalorieMetrics={false}
                  onUpdateEntry={jest.fn()}
                  onSwapFoodVariant={jest.fn()}
                  onRemoveEntry={jest.fn()}
                  onLogTray={jest.fn()}
                />
              </ThemeSetterWrapper>
            </ThemeProvider>,
          );
          await fireEvent.press(screen.getByLabelText(/^Edit /));
          const qtyInput = screen.getByLabelText(/^Quantity number for /);
          const flatQtyStyle = StyleSheet.flatten(qtyInput.props.style);
          expect(flatQtyStyle.height).toBeUndefined();
          expect(flatQtyStyle.minHeight).toBeGreaterThanOrEqual(48);
          await cleanup();

          // 3. Today Screen
          await render(
            <ThemeProvider>
              <ThemeSetterWrapper mode={mode}>
                <TodayScreen />
              </ThemeSetterWrapper>
            </ThemeProvider>,
          );
          if (width < 480 && fontScale >= 1.6) {
            expect(screen.getByTestId('calorie-arc-stacked')).toBeTruthy();
          } else {
            expect(screen.queryByTestId('calorie-arc-stacked')).toBeNull();
          }
          expect(screen.getByText('Strength Training')).toBeTruthy();
          await cleanup();
        }
      }
    }
  }, 45000);

  it('opens privacy-safe Report a problem email composer in Me with version & device model and ZERO health data', async () => {
    await logFoodOffline({
      userId: 'user-report-safe',
      name: 'Secret Health Meal 999',
      servingUnit: '1 bowl',
      servingGrams: 300,
      mealSlot: 'Dinner',
      calories: 1850,
      protein: 90,
      carbs: 150,
      fat: 70,
      method: 'Manual log',
    });

    const canOpenSpy = jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
    const openSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);

    await render(
      <ThemeProvider>
        <MeScreen />
      </ThemeProvider>,
    );

    await act(async () => {
      await fireEvent.press(screen.getByLabelText('Report a problem'));
    });

    expect(canOpenSpy).toHaveBeenCalled();
    expect(openSpy).toHaveBeenCalledTimes(1);
    const sentUrl = openSpy.mock.calls[0]![0];
    expect(sentUrl).toBe(buildProblemReportMailtoUrl());
    const decoded = decodeURIComponent(sentUrl);
    expect(decoded).toMatch(/^mailto:support@calopace\.com\?/);
    expect(decoded).toContain('App Version: 0.1.0');
    expect(decoded).toContain('Device:');
    expect(decoded).not.toMatch(/Secret Health Meal|1850|weightKg|calorie/i);
  });
});
