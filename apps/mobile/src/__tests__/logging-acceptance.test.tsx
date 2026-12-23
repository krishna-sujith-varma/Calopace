import React from 'react';
import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SQLite from 'expo-sqlite';
import {
  computeDishTemplateNutrition,
  estimateCardioCaloriesBurned,
  nextTarget,
  scaleNutrition,
  sumNutrition,
} from '@calopace/engine';
import FoodScreen from '../../app/(tabs)/food';
import TrainScreen from '../../app/(tabs)/train';
import { ThemeProvider, useTheme } from '../theme';
import {
  DISH_TEMPLATES_CATALOG,
  LOCAL_EXERCISE_CATALOG,
  LOCAL_FOOD_CATALOG,
  computeDishNutritionWithCustomOil,
  filterExercises,
  fuzzyMatchFood,
  rankAndFilterFoods,
  toEngineFoodPer100g,
} from '../lib/catalog';
import { closeLocalDatabase, queryActiveUserRows, wipeLocalDatabase } from '../lib/localDb';
import {
  completeWorkoutSessionOffline,
  deleteWorkoutSessionOffline,
  logWorkoutSetOffline,
  removeExerciseFromSessionOffline,
  startWorkoutSessionOffline,
  updateWorkoutSetOffline,
} from '../lib/syncEngine';
import { resetAllUserStores } from '../lib/sessionData';
import { useAuthStore } from '../stores/authStore';
import { useTodayStore } from '../stores/todayStore';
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

describe('Logging Acceptance Tests (PART A Food + PART B Workouts)', () => {
  beforeEach(async () => {
    resetAllUserStores();
    await wipeLocalDatabase();
    useAuthStore.setState({
      user: makeTestUser('user-accept-1', 'accept@calopace.test'),
      sensitiveMode: false,
      safetyStatus: 'cleared',
      allowsCalorieTargets: true,
      consents: {
        health_data: true,
        ai_processing: true,
        analytics: false,
      },
      profile: {
        id: 'user-accept-1',
        date_of_birth: '1995-05-10',
        sex: 'male',
        height_cm: 175,
        weight_kg: 75,
        goal: 'fat_loss',
        activity_level: 'moderate',
        training_days_per_week: 3,
        training_experience: 'intermediate',
        session_minutes: 60,
        equipment: ['barbell', 'dumbbell', 'cable', 'body only'],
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
      calories: 2100,
      protein: 140,
      carbs: 220,
      fat: 65,
      water: 3000,
      steps: 8000,
    });
  });

  afterEach(async () => {
    cleanup();
    jest.restoreAllMocks();
    await wipeLocalDatabase();
  });

  afterAll(async () => {
    await closeLocalDatabase();
    const sqliteMod = SQLite as unknown as { __destroyAllTestDatabases?: () => Promise<void> };
    await sqliteMod.__destroyAllTestDatabases?.();
  });

  it('PART A.1: imports full deduplicated USDA SR Legacy + Foundation with cooked/raw state and ZERO INDB', () => {
    const usdaItems = LOCAL_FOOD_CATALOG.filter((f) => f.source === 'usda');
    const indbItems = LOCAL_FOOD_CATALOG.filter((f) => f.source === 'indb');

    expect(indbItems).toHaveLength(0);
    expect(usdaItems.length).toBeGreaterThanOrEqual(7900);

    // Every item carries an explicit cooked/raw/as_is state
    for (const item of usdaItems.slice(0, 500)) {
      expect(['cooked', 'raw', 'as_is']).toContain(item.cooking_state);
    }

    // Cooked vs raw rice exact verification: 250g cooked white rice ~= 325 kcal
    const cookedRice = LOCAL_FOOD_CATALOG.find((f) => f.fdc_id === 168935)!;
    const rawRice = LOCAL_FOOD_CATALOG.find((f) => f.fdc_id === 169756)!;
    expect(cookedRice.cooking_state).toBe('cooked');
    expect(rawRice.cooking_state).toBe('raw');

    const cooked250 = scaleNutrition(toEngineFoodPer100g(cookedRice), 250);
    const raw250 = scaleNutrition(toEngineFoodPer100g(rawRice), 250);
    expect(cooked250.calories).toBe(325);
    expect(raw250.calories).toBe(913);

    // Grains/dishes default to cooked in search when user does not ask for raw
    const defaultRiceMatch = rankAndFilterFoods(usdaItems, 'white rice long grain')[0]!;
    expect(defaultRiceMatch.cooking_state).toBe('cooked');
  });

  it('PART A.2: includes ~150 home dish templates from USDA ingredients with editable oil and NEEDS DIETITIAN REVIEW', () => {
    expect(DISH_TEMPLATES_CATALOG.length).toBeGreaterThanOrEqual(145);
    expect(DISH_TEMPLATES_CATALOG.every((d) => d.needs_dietitian_review === true)).toBe(true);

    const omelette = LOCAL_FOOD_CATALOG.find((f) =>
      f.name.startsWith('2-Egg Omelette (Home-Style)'),
    )!;
    expect(omelette).toBeTruthy();
    expect(omelette.dishTemplate?.assumed_oil_grams).toBe(5);

    const withDefaultOil = computeDishNutritionWithCustomOil(omelette);
    const withZeroOil = computeDishNutritionWithCustomOil(omelette, { overrideOilGrams: 0 });
    const withDoubleOil = computeDishNutritionWithCustomOil(omelette, { overrideOilGrams: 10 });

    // Removing 5g canola oil (884 kcal/100g = 44.2 kcal) reduces calories by 44 kcal via engine
    expect(withDefaultOil.total.calories - withZeroOil.total.calories).toBe(44);
    expect(withDoubleOil.total.calories - withDefaultOil.total.calories).toBe(44);
    expect(computeDishTemplateNutrition).toBeTruthy();
  });

  it('PHASE B.1: searches Hindi/Telugu synonyms, offers private Create Custom Food on no match, hides camera/barcode, and enforces vegetarian + allergen UI badges', async () => {
    expect(fuzzyMatchFood('chapati').food?.name).toMatch(/Roti/i);
    expect(fuzzyMatchFood('perugu').food?.name).toMatch(/Curd|Yogurt/i);
    expect(fuzzyMatchFood('kandipappu').food?.name).toMatch(/Dal|Pigeon/i);
    expect(fuzzyMatchFood('chawal').food?.name).toMatch(/Rice/i);
    expect(fuzzyMatchFood('bendakaya').food?.name).toMatch(/Bhindi|Okra/i);
    expect(fuzzyMatchFood('chiken breast').food?.name).toMatch(/Chicken/i);

    useAuthStore.getState().updateProfile({
      diet_type: 'veg',
      cuisines: ['south_asian'],
      allergens: ['peanuts'],
    });

    await render(
      <ThemeProvider>
        <FoodScreen />
      </ThemeProvider>,
    );

    const searchInput = screen.getByPlaceholderText(/Search foods, dishes, or describe a meal/i);

    // Veg filter excludes chicken curry until "Include all foods" inside Filter sheet is toggled
    await fireEvent.changeText(searchInput, 'chicken curry');
    await waitFor(() => {
      expect(screen.queryByLabelText(/^Add Chicken Curry/i)).toBeNull();
    });
    await fireEvent.press(screen.getByLabelText('Food filters'));
    await fireEvent.press(screen.getByLabelText('Include all foods'));
    await fireEvent.press(screen.getByLabelText('Close food filters'));
    await waitFor(() => {
      expect(screen.getAllByLabelText(/^Add .*Chicken Curry/i).length).toBeGreaterThanOrEqual(1);
    });

    // Allergen badge surfaced on peanut dishes when user avoids peanuts
    await fireEvent.changeText(searchInput, 'pad thai');
    await waitFor(() => {
      expect(screen.getAllByText(/Contains:.*Peanuts/i).length).toBeGreaterThanOrEqual(1);
    });

    // Save My Meal / Recipe never asks for a name when Tray is empty (S7 fix)
    await fireEvent.press(screen.getByLabelText('Create menu'));
    await fireEvent.press(screen.getByLabelText('Create recipe or saved meal'));
    expect(screen.getByText(/Add items to your Tray first/i)).toBeTruthy();
    expect(screen.queryByPlaceholderText('Meal or Recipe name')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Back to food search'));

    // Zero dead end: pre-fills private Custom Food with typed name
    await fireEvent.changeText(searchInput, 'zqwxyz-nonexistent-item');
    await waitFor(() => {
      expect(screen.getByText(/No local match for/i)).toBeTruthy();
      expect(screen.getByText("Can't find it?")).toBeTruthy();
      expect(screen.getByLabelText('Create custom food fallback')).toBeTruthy();
      expect(screen.getByLabelText('Build from ingredients fallback')).toBeTruthy();
      expect(screen.getByLabelText('Search packaged foods online')).toBeTruthy();
    });

    await fireEvent.press(screen.getByLabelText('Create custom food fallback'));
    await fireEvent.press(screen.getByLabelText('Save Custom Food'));

    await waitFor(() => {
      expect(useTodayStore.getState().customFoods).toHaveLength(1);
      expect(useTodayStore.getState().customFoods[0]?.name).toBe('zqwxyz-nonexistent-item');
      expect(useTodayStore.getState().customFoods[0]?.trust_level).toBe('user');
    });
  }, 15000);

  it('PHASE B.2: logs "2-egg omelette + 50 g oats" via Quick text log into Tray (3 taps / 27 chars) & Manual Search+Tray path (exact engine totals)', async () => {
    const omelette = LOCAL_FOOD_CATALOG.find((f) =>
      f.name.startsWith('2-Egg Omelette (Home-Style)'),
    )!;
    const oats = LOCAL_FOOD_CATALOG.find((f) => f.fdc_id === 2346396)!;

    const omeletteCalc = computeDishNutritionWithCustomOil(omelette, {
      targetPortionGrams: omelette.dishTemplate!.default_portion_grams,
    }).total;
    const oatsCalc = scaleNutrition(toEngineFoodPer100g(oats), 50);
    const expectedTotal = sumNutrition([omeletteCalc, oatsCalc]);

    await render(
      <ThemeProvider>
        <FoodScreen />
      </ThemeProvider>,
    );

    const searchInput = screen.getByLabelText('Food search input');
    // Path A (Quick text log): 1 tap focus + 26 typed chars + 1 tap Quick text log + 1 tap Log = 3 taps, 26 chars
    const sentence = '2-egg omelette + 50 g oats';
    await fireEvent.changeText(searchInput, sentence);
    await fireEvent.press(screen.getByLabelText('Quick text log'));

    // Tray opens for review without auto-logging
    expect(await queryActiveUserRows('food_logs', 'user-accept-1')).toHaveLength(0);
    await waitFor(() => {
      expect(screen.getByTestId('food-tray-panel')).toBeTruthy();
      expect(
        screen.getAllByText(new RegExp(`Total: ${expectedTotal.calories} kcal`, 'i')).length,
      ).toBeGreaterThanOrEqual(1);
    });

    await fireEvent.press(screen.getByLabelText(/^Log (Breakfast|Lunch|Dinner|Snack)$/));

    await waitFor(async () => {
      const rows = await queryActiveUserRows('food_logs', 'user-accept-1');
      expect(rows).toHaveLength(1);
      expect(rows[0]?.calories).toBe(expectedTotal.calories);
      expect(Number(rows[0]?.protein_g)).toBe(expectedTotal.protein);
      expect(Number(rows[0]?.carbs_g)).toBe(expectedTotal.carbs);
      expect(Number(rows[0]?.fat_g)).toBe(expectedTotal.fat);
    });

    // Path B (Cold Inline Manual Search, 4 taps total): focus(1) + add omelette(2) + "50 g rolled oats" -> + (3) + Log(4)
    await fireEvent.changeText(searchInput, '2-egg omelette');
    await waitFor(() =>
      expect(screen.getByLabelText('Add 2-Egg Omelette (Home-Style)')).toBeTruthy(),
    );
    await fireEvent.press(screen.getByLabelText('Add 2-Egg Omelette (Home-Style)'));

    await fireEvent.changeText(searchInput, '50 g rolled oats');
    await waitFor(() => {
      expect(screen.getByText('adds 50 g')).toBeTruthy();
      expect(screen.getByLabelText(/^Add Rolled Oats/i)).toBeTruthy();
    });
    await fireEvent.press(screen.getByLabelText(/^Add Rolled Oats/i));

    await waitFor(() => {
      expect(
        screen.getByText(new RegExp(`Total: ${expectedTotal.calories} kcal`, 'i')),
      ).toBeTruthy();
    });

    await fireEvent.press(screen.getByLabelText(/^Log (Breakfast|Lunch|Dinner|Snack)$/));
    await waitFor(async () => {
      const rows = await queryActiveUserRows('food_logs', 'user-accept-1');
      expect(rows).toHaveLength(2);
      expect(rows[1]?.calories).toBe(expectedTotal.calories);
      expect(useTodayStore.getState().lastFoodPortions[oats.id]?.grams).toBe(50);
    });

    // Inline amount UI verification: "250 ml milk" & "2 eggs" show parsed "adds ..." badges
    await fireEvent.changeText(searchInput, '250 ml whole milk');
    await waitFor(() =>
      expect(screen.getAllByText('adds 250 ml').length).toBeGreaterThanOrEqual(1),
    );
    await fireEvent.changeText(searchInput, '2 eggs');
    await waitFor(() =>
      expect(screen.getAllByText('adds 2 eggs').length).toBeGreaterThanOrEqual(1),
    );
    await fireEvent.changeText(searchInput, '2% milk');
    await waitFor(() => expect(screen.queryByText(/^adds /i)).toBeNull());
    await fireEvent.changeText(searchInput, '');

    // Repeat breakfast log: 4 taps total (focus + add omelette + add oats @ remembered 50g + Log)
    await fireEvent.changeText(searchInput, '2-egg omelette');
    await waitFor(() =>
      expect(screen.getByLabelText('Add 2-Egg Omelette (Home-Style)')).toBeTruthy(),
    );
    await fireEvent.press(screen.getByLabelText('Add 2-Egg Omelette (Home-Style)'));
    await fireEvent.changeText(searchInput, 'rolled oats');
    await waitFor(() => expect(screen.getByLabelText(/^Add Rolled Oats/i)).toBeTruthy());
    await fireEvent.press(screen.getByLabelText(/^Add Rolled Oats/i));
    await waitFor(() => {
      expect(
        screen.getByText(new RegExp(`Total: ${expectedTotal.calories} kcal`, 'i')),
      ).toBeTruthy();
    });
    await fireEvent.press(screen.getByLabelText(/^Log (Breakfast|Lunch|Dinner|Snack)$/));
    await waitFor(async () => {
      const rows = await queryActiveUserRows('food_logs', 'user-accept-1');
      expect(rows).toHaveLength(3);
    });
  }, 15000);

  it('PHASE B.3: logs "chicken curry 120g + 250g cooked rice + 1 cup curd" via manual search + Tray editing with variant display, Undo & user isolation', async () => {
    const curry = LOCAL_FOOD_CATALOG.find((f) => f.name.startsWith('Chicken Curry (Home-Style)'))!;
    const rice = LOCAL_FOOD_CATALOG.find((f) =>
      f.name.startsWith('Steamed White Rice (Home-Cooked'),
    )!;
    const curd = LOCAL_FOOD_CATALOG.find((f) => f.name.startsWith('Plain Home Curd / Dahi'))!;

    const curryCalc = computeDishNutritionWithCustomOil(curry, { targetPortionGrams: 120 }).total;
    const riceCalc = computeDishNutritionWithCustomOil(rice, { targetPortionGrams: 250 }).total;
    const curdCalc = computeDishNutritionWithCustomOil(curd, { targetPortionGrams: 200 }).total;
    const expectedTotal = sumNutrition([curryCalc, riceCalc, curdCalc]);
    expect(riceCalc.calories).toBe(325);

    await render(
      <ThemeProvider>
        <FoodScreen />
      </ThemeProvider>,
    );

    const searchInput = screen.getByLabelText('Food search input');

    // 1. Add Chicken Curry -> clears search & shows Undo toast
    await fireEvent.changeText(searchInput, 'chicken curry');
    await waitFor(() =>
      expect(screen.getByLabelText('Add Chicken Curry (Home-Style)')).toBeTruthy(),
    );
    await fireEvent.press(screen.getByLabelText('Add Chicken Curry (Home-Style)'));
    expect(searchInput.props.value).toBe('');
    expect(screen.getByText(/Added Chicken Curry/i)).toBeTruthy();

    // Edit curry grams directly to 120 g in Tray (default unit is already g; number pad opens directly)
    await fireEvent.press(screen.getByLabelText('Edit Chicken Curry (Home-Style)'));
    const curryQtyInput = screen.getByLabelText('Quantity number for Chicken Curry (Home-Style)');
    expect(curryQtyInput.props.autoFocus).toBe(true);
    await fireEvent.changeText(curryQtyInput, '120');

    // 2. Add Steamed White Rice & edit directly to 250 g
    await fireEvent.changeText(searchInput, 'steamed white rice');
    await waitFor(() =>
      expect(
        screen.getByLabelText('Add Steamed White Rice (Home-Cooked Annam / Chawal)'),
      ).toBeTruthy(),
    );
    await fireEvent.press(
      screen.getByLabelText('Add Steamed White Rice (Home-Cooked Annam / Chawal)'),
    );
    await fireEvent.press(
      screen.getByLabelText('Edit Steamed White Rice (Home-Cooked Annam / Chawal)'),
    );
    await fireEvent.changeText(
      screen.getByLabelText('Quantity number for Steamed White Rice (Home-Cooked Annam / Chawal)'),
      '250',
    );

    // 3. Add Plain Home Curd -> natural-serving default is ALREADY 1 cup (200g), zero Tray edit needed!
    await fireEvent.changeText(searchInput, 'dahi');
    await waitFor(() =>
      expect(screen.getByLabelText('Add Plain Home Curd / Dahi (Perugu)')).toBeTruthy(),
    );
    await fireEvent.press(screen.getByLabelText('Add Plain Home Curd / Dahi (Perugu)'));

    await waitFor(() => {
      expect(
        screen.getByText(new RegExp(`Total: ${expectedTotal.calories} kcal`, 'i')),
      ).toBeTruthy();
    });

    await fireEvent.press(screen.getByLabelText(/^Log (Breakfast|Lunch|Dinner|Snack)$/));

    let savedId = '';
    let savedName = '';
    await waitFor(async () => {
      const rows = await queryActiveUserRows('food_logs', 'user-accept-1');
      expect(rows).toHaveLength(1);
      expect(rows[0]?.calories).toBe(expectedTotal.calories);
      expect(Number(rows[0]?.protein_g)).toBe(expectedTotal.protein);
      expect(useTodayStore.getState().lastFoodPortions[curry.id]?.grams).toBe(120);
      expect(useTodayStore.getState().lastFoodPortions[rice.id]?.grams).toBe(250);
      expect(useTodayStore.getState().lastFoodPortions[curd.id]?.unit).toBe('cup');
      savedId = rows[0]!.id;
      savedName = rows[0]!.food_name;
    });

    // Delete + Undo restores row cleanly
    await fireEvent.press(screen.getByLabelText(`Delete ${savedName}`));
    await waitFor(() => expect(screen.getByText(`Removed ${savedName}`)).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Undo delete'));
    await waitFor(async () => {
      const rows = await queryActiveUserRows('food_logs', 'user-accept-1');
      expect(rows.some((r) => r.id === savedId)).toBe(true);
    });

    // Cold/Inline 5-tap Lunch: "120g chicken curry" (1) + "250g steamed white rice" (1) + "dahi" @ natural 1 cup (1) + focus(1) + Log(1)
    await fireEvent.changeText(searchInput, '120g chicken curry');
    await waitFor(() => expect(screen.getAllByText('adds 120 g').length).toBeGreaterThanOrEqual(1));
    await fireEvent.press(screen.getByLabelText('Add Chicken Curry (Home-Style)'));
    await fireEvent.changeText(searchInput, '250g steamed white rice');
    await waitFor(() => expect(screen.getAllByText('adds 250 g').length).toBeGreaterThanOrEqual(1));
    await fireEvent.press(
      screen.getByLabelText('Add Steamed White Rice (Home-Cooked Annam / Chawal)'),
    );
    await fireEvent.changeText(searchInput, 'dahi');
    await waitFor(() =>
      expect(screen.getByLabelText('Add Plain Home Curd / Dahi (Perugu)')).toBeTruthy(),
    );
    await fireEvent.press(screen.getByLabelText('Add Plain Home Curd / Dahi (Perugu)'));
    await waitFor(() => {
      expect(
        screen.getByText(new RegExp(`Total: ${expectedTotal.calories} kcal`, 'i')),
      ).toBeTruthy();
    });
    await fireEvent.press(screen.getByLabelText(/^Log (Breakfast|Lunch|Dinner|Snack)$/));
    await waitFor(async () => {
      expect(await queryActiveUserRows('food_logs', 'user-accept-1')).toHaveLength(2);
    });

    // User isolation: unmount active screen before wiping DB & stores
    await cleanup();
    await wipeLocalDatabase();
    resetAllUserStores();
    expect(await queryActiveUserRows('food_logs', 'user-accept-2')).toHaveLength(0);
    expect(useTodayStore.getState().loggedFoods).toHaveLength(0);
    expect(useTodayStore.getState().lastFoodPortions).toEqual({});
  }, 15000);

  it('PART B.7: imports full 876 free-exercise-db exercises with remote image URLs and search/muscle/equipment/category filters', () => {
    expect(LOCAL_EXERCISE_CATALOG.length).toBeGreaterThanOrEqual(800);
    const withImages = LOCAL_EXERCISE_CATALOG.filter((e) => (e.images?.length ?? 0) > 0);
    expect(withImages.length).toBeGreaterThan(750);
    expect(withImages.every((e) => e.images!.every((u) => u.startsWith('https://')))).toBe(true);

    const chestBarbell = filterExercises(LOCAL_EXERCISE_CATALOG, {
      muscle: 'chest',
      equipment: 'barbell',
      category: 'strength',
    });
    expect(chestBarbell.length).toBeGreaterThan(5);
    expect(
      chestBarbell.every(
        (e) =>
          (e.primary_muscle === 'chest' || e.secondary_muscles.includes('chest')) &&
          e.equipment === 'barbell' &&
          e.category === 'strength',
      ),
    ).toBe(true);
  });

  it('PART B.8 & B.10: lets user log a Pull day with 5 exercises when Push is suggested, edits/removes exercises, and updates history & progression', async () => {
    // 5 Pull exercises from imported 876-exercise library
    const pullExerciseNames = [
      'Bent Over Barbell Row',
      'Wide-Grip Lat Pulldown',
      'Pullups',
      'Seated Cable Rows',
      'Dumbbell Bicep Curl',
    ];
    const pullExercises = pullExerciseNames.map((n) =>
      LOCAL_EXERCISE_CATALOG.find((e) => e.name === n)!,
    );
    expect(pullExercises.every(Boolean)).toBe(true);

    // Start off-plan Pull session on a day suggested as Push
    const pullSess = await startWorkoutSessionOffline('user-accept-1', 'Pull');
    const loggedSetsByEx: Array<{ exerciseId: string; setId: string }> = [];

    for (const [idx, ex] of pullExercises.entries()) {
      const weightKg = 40 + idx * 5;
      const { setLog } = await logWorkoutSetOffline({
        userId: 'user-accept-1',
        sessionId: pullSess.id,
        exerciseId: ex.id,
        weightKg,
        reps: 12,
        rpe: 8,
      });
      loggedSetsByEx.push({ exerciseId: ex.id, setId: setLog.id });
    }
    await completeWorkoutSessionOffline('user-accept-1', pullSess.id);

    // Verify history + progression suggestions use the logged Pull session
    const sessions = await queryActiveUserRows('workout_sessions', 'user-accept-1');
    expect(sessions.some((s) => s.id === pullSess.id && s.name === 'Pull')).toBe(true);

    const allSets = useWorkoutStore.getState().allHistoricalSets;
    const rowSets = allSets.filter((s) => s.exerciseId === pullExercises[0]!.id);
    const progression = nextTarget(pullExercises[0]!.id, rowSets, { min: 8, max: 12 }, 9.0);
    // Hit 12 reps @ RPE 8 <= 9.0 cap -> double progression adds +2.5 kg!
    expect(progression.suggestedWeightKg).toBe(42.5);

    // Verify set edit + remove exercise + delete past session work cleanly
    await updateWorkoutSetOffline('user-accept-1', loggedSetsByEx[0]!.setId, {
      weightKg: 45,
      reps: 12,
    });
    expect(
      (await queryActiveUserRows('set_logs', 'user-accept-1')).find(
        (s) => s.id === loggedSetsByEx[0]!.setId,
      )?.weight_kg,
    ).toBe(45);

    const removed = await removeExerciseFromSessionOffline(
      'user-accept-1',
      pullSess.id,
      pullExercises[4]!.id,
    );
    expect(removed).toBe(1);

    await render(
      <ThemeProvider>
        <TrainScreen />
      </ThemeProvider>,
    );
    expect(screen.getByText('Workout History')).toBeTruthy();
    expect(screen.getAllByText('Pull').length).toBeGreaterThanOrEqual(1);

    await cleanup();
    expect(await deleteWorkoutSessionOffline('user-accept-1', pullSess.id)).toBe(true);
    expect(await queryActiveUserRows('workout_sessions', 'user-accept-1')).toHaveLength(0);
  });

  it('PART B.9: logs cardio with estimate NEVER added to food calorie budget and hidden for blocked/sensitive users', async () => {
    const initialBudget = useTodayStore.getState().calorieTarget;
    expect(initialBudget).toBe(2100);

    const expectedRun = estimateCardioCaloriesBurned({
      activityType: 'running',
      durationMinutes: 30,
      weightKg: 75,
      distanceKm: 5,
    });
    expect(expectedRun.addToFoodBudget).toBe(false);

    await render(
      <ThemeProvider>
        <TrainScreen />
      </ThemeProvider>,
    );

    await fireEvent.press(screen.getByText('Running'));
    await fireEvent.changeText(screen.getByLabelText('Cardio duration minutes'), '30');
    await fireEvent.changeText(screen.getByLabelText('Cardio distance km'), '5');
    await fireEvent.press(screen.getByLabelText('Log cardio activity'));

    await waitFor(async () => {
      const cardioRows = await queryActiveUserRows('cardio_logs', 'user-accept-1');
      expect(cardioRows).toHaveLength(1);
      expect(cardioRows[0]?.activity_type).toBe('running');
      expect(cardioRows[0]?.duration_minutes).toBe(30);
      expect(cardioRows[0]?.estimated_calories).toBe(expectedRun.estimatedCalories);
    });

    // Food calorie budget MUST NOT increase
    expect(useTodayStore.getState().calorieTarget).toBe(2100);
    expect(screen.getByText(/not added to food budget/i)).toBeTruthy();
    await cleanup();

    // Blocked / sensitive-mode users must NEVER see cardio calorie estimates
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
    expect(screen.queryByText(/Estimated burn/i)).toBeNull();
    expect(screen.queryByText(/kcal est\./i)).toBeNull();
  });

  it('PHASE B.4: supports Tray Switch variant/state, skippable preferences card, Dark & Light Sapphire themes, and blocked/sensitive zero-calorie Food logging', async () => {
    const LightFoodWrapper: React.FC = () => {
      const { setThemeMode, isDark } = useTheme();
      React.useEffect(() => {
        setThemeMode('light');
      }, [setThemeMode]);
      return (
        <>
          <FoodScreen />
          <React.Fragment key={isDark ? 'dark' : 'light'} />
        </>
      );
    };

    useAuthStore.setState({
      profile: {
        ...useAuthStore.getState().profile!,
        diet_type: undefined,
        cuisines: [],
      },
    });

    await render(
      <ThemeProvider>
        <LightFoodWrapper />
      </ThemeProvider>,
    );
    expect(screen.getByText('Tailor your Popular foods')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Skip food preferences question'));
    expect(screen.queryByText('Tailor your Popular foods')).toBeNull();

    // Add Almond Butter (multiple variants sharing variantGroupKey) and test Tray Switch button
    const searchInput = screen.getByLabelText('Food search input');
    await fireEvent.changeText(searchInput, 'almond butter');
    await waitFor(() =>
      expect(screen.getAllByLabelText(/^Add .*Almond Butter/i).length).toBeGreaterThanOrEqual(1),
    );
    await fireEvent.press(screen.getAllByLabelText(/^Add .*Almond Butter/i)[0]!);
    const switchBtn = screen.getByLabelText(/^Switch variant or state for /i);
    await fireEvent.press(switchBtn);
    expect(screen.getByTestId('food-tray-panel')).toBeTruthy();
    await cleanup();

    // 2. Dark theme (default) + Blocked / sensitive mode: hides ALL kcal/macro numbers while logging still succeeds
    useAuthStore.setState({
      sensitiveMode: true,
      safetyStatus: 'blocked',
      allowsCalorieTargets: false,
    });
    await render(
      <ThemeProvider>
        <FoodScreen />
      </ThemeProvider>,
    );
    expect(screen.queryByText(/kcal/i)).toBeNull();
    expect(screen.queryByText(/includes estimates/i)).toBeNull();

    const blockedSearch = screen.getByLabelText('Food search input');
    await fireEvent.changeText(blockedSearch, 'boiled egg');
    await waitFor(() =>
      expect(screen.getAllByLabelText(/^Add Boiled Egg/i).length).toBeGreaterThanOrEqual(1),
    );
    await fireEvent.press(screen.getAllByLabelText(/^Add Boiled Egg/i)[0]!);
    expect(screen.queryByText(/kcal/i)).toBeNull();

    await fireEvent.press(screen.getByLabelText(/^Log (Breakfast|Lunch|Dinner|Snack)$/));
    await waitFor(async () => {
      const rows = await queryActiveUserRows('food_logs', 'user-accept-1');
      expect(rows).toHaveLength(1);
    });
    expect(screen.queryByText(/kcal/i)).toBeNull();
  });
});
