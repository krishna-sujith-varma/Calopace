import { create } from 'zustand';
import { sumNutrition } from '@calopace/engine';
import type { FoodCatalogItem } from '../lib/catalog';
import type { CustomMealIngredientSpec, LocalDailyCheckinRow } from '../lib/syncTypes';
import { getLocalDayString } from '../lib/syncTypes';

export interface SavedMealSummary {
  id: string;
  name: string;
  kind: 'meal' | 'recipe';
  servings: number;
  items: CustomMealIngredientSpec[];
  perServing: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  };
}

export interface RecentFoodQuickItem {
  foodId: string | null;
  name: string;
  servingUnit: string;
  servingGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  frequency: number;
}

export interface RememberedFoodPortion {
  foodId: string;
  quantity: number;
  unit: string;
  grams: number;
  oilGrams?: number;
  defaultGrams?: number;
  history?: Array<{
    quantity: number;
    unit: string;
    grams: number;
    oilGrams?: number;
  }>;
  updatedAt: string;
}

export interface LoggedFoodItem {
  id: string;
  foodId?: string | null;
  name: string;
  serving: string;
  servingUnit?: string;
  servingGrams?: number;
  mealSlot: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  source?: 'verified' | 'user' | 'estimate';
  method: 'Manual log' | 'Household measure' | 'Photo scan verified' | 'AI Coach' | 'AI Coach swap';
  loggedAt: string;
}

interface TodayDataFields {
  caloriesLogged: number;
  calorieTarget: number | null;
  proteinLogged: number;
  proteinTarget: number | null;
  carbsLogged: number;
  carbsTarget: number | null;
  fatLogged: number;
  fatTarget: number | null;
  fiberLogged: number;
  fiberTarget: number | null;
  waterMl: number;
  waterTargetMl: number;
  stepCount: number;
  stepTarget: number;
  loggedFoods: LoggedFoodItem[];
  recentQuickFoods: RecentFoodQuickItem[];
  favoriteFoodIds: string[];
  savedMeals: SavedMealSummary[];
  customFoods: FoodCatalogItem[];
  lastFoodPortions: Record<string, RememberedFoodPortion>;
  yesterdayFoodCount: number;
  quickLogOpen: boolean;
  selectedDateKey: string;
  loggedDateKeys: string[];
  finishedFoodDays: string[];
  dailyCheckins: LocalDailyCheckinRow[];
}

const INITIAL_TODAY_STATE: TodayDataFields = {
  caloriesLogged: 0,
  calorieTarget: null,
  proteinLogged: 0,
  proteinTarget: null,
  carbsLogged: 0,
  carbsTarget: null,
  fatLogged: 0,
  fatTarget: null,
  fiberLogged: 0,
  fiberTarget: null,
  waterMl: 0,
  waterTargetMl: 0,
  stepCount: 0,
  stepTarget: 0,
  loggedFoods: [],
  recentQuickFoods: [],
  favoriteFoodIds: [],
  savedMeals: [],
  customFoods: [],
  lastFoodPortions: {},
  yesterdayFoodCount: 0,
  quickLogOpen: false,
  selectedDateKey: getLocalDayString(),
  loggedDateKeys: [],
  finishedFoodDays: [],
  dailyCheckins: [],
};

interface TodayState extends TodayDataFields {
  setQuickLogOpen: (open: boolean) => void;
  setSelectedDateKey: (dateKey: string) => void;
  logWater: (amountMl?: number) => void;
  addFoodLog: (item: Omit<LoggedFoodItem, 'id' | 'loggedAt'>) => void;
  setStepCount: (steps: number) => void;
  setTargets: (targets: {
    calories: number | null;
    protein: number | null;
    carbs: number | null;
    fat: number | null;
    water: number;
    steps: number;
  }) => void;
  setLastFoodPortions: (portions: Record<string, RememberedFoodPortion>) => void;
  setDailyLogsSnapshot: (snapshot: {
    loggedFoods: LoggedFoodItem[];
    waterMl: number;
    recentQuickFoods?: RecentFoodQuickItem[];
    favoriteFoodIds?: string[];
    savedMeals?: SavedMealSummary[];
    customFoods?: FoodCatalogItem[];
    lastFoodPortions?: Record<string, RememberedFoodPortion>;
    yesterdayFoodCount?: number;
    loggedDateKeys?: string[];
    finishedFoodDays?: string[];
    dailyCheckins?: LocalDailyCheckinRow[];
  }) => void;
  setDailyCheckins: (checkins: LocalDailyCheckinRow[]) => void;
  resetStore: () => void;
}

export const useTodayStore = create<TodayState>((set) => ({
  ...INITIAL_TODAY_STATE,

  setQuickLogOpen: (open) => set({ quickLogOpen: open }),
  setSelectedDateKey: (selectedDateKey) => set({ selectedDateKey }),

  logWater: (amountMl = 250) => set((state) => ({ waterMl: state.waterMl + amountMl })),

  setStepCount: (steps) => set({ stepCount: Math.max(0, Math.round(steps)) }),

  addFoodLog: (item) =>
    set((state) => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `food-${Date.now()}-${Math.round(Math.random() * 10000)}`;
      const entry: LoggedFoodItem = {
        ...item,
        id,
        loggedAt: `${hh}:${mm}`,
      };
      const nextFoods = [entry, ...state.loggedFoods];
      const totals = sumNutrition(
        nextFoods.map((entryItem) => ({
          calories: entryItem.calories,
          protein: entryItem.protein,
          carbs: entryItem.carbs,
          fat: entryItem.fat,
          fiber: entryItem.fiber ?? 0,
        })),
      );
      return {
        loggedFoods: nextFoods,
        caloriesLogged: totals.calories,
        proteinLogged: totals.protein,
        carbsLogged: totals.carbs,
        fatLogged: totals.fat,
        fiberLogged: totals.fiber,
      };
    }),

  setTargets: (targets) =>
    set({
      calorieTarget: targets.calories,
      proteinTarget: targets.protein,
      carbsTarget: targets.carbs,
      fatTarget: targets.fat,
      waterTargetMl: targets.water,
      stepTarget: targets.steps,
    }),

  setLastFoodPortions: (lastFoodPortions) => set({ lastFoodPortions }),

  setDailyLogsSnapshot: ({
    loggedFoods,
    waterMl,
    recentQuickFoods,
    favoriteFoodIds,
    savedMeals,
    customFoods,
    lastFoodPortions,
    yesterdayFoodCount,
    loggedDateKeys,
    finishedFoodDays,
    dailyCheckins,
  }) => {
    const totals = sumNutrition(
      loggedFoods.map((entryItem) => ({
        calories: entryItem.calories,
        protein: entryItem.protein,
        carbs: entryItem.carbs,
        fat: entryItem.fat,
        fiber: entryItem.fiber ?? 0,
      })),
    );
    return set((state) => ({
      loggedFoods,
      waterMl: Math.max(0, Math.round(waterMl)),
      caloriesLogged: totals.calories,
      proteinLogged: totals.protein,
      carbsLogged: totals.carbs,
      fatLogged: totals.fat,
      fiberLogged: totals.fiber,
      recentQuickFoods: recentQuickFoods ?? state.recentQuickFoods,
      favoriteFoodIds: favoriteFoodIds ?? state.favoriteFoodIds,
      savedMeals: savedMeals ?? state.savedMeals,
      customFoods: customFoods ?? state.customFoods,
      lastFoodPortions: lastFoodPortions ?? state.lastFoodPortions,
      yesterdayFoodCount: yesterdayFoodCount ?? state.yesterdayFoodCount,
      loggedDateKeys: loggedDateKeys ?? state.loggedDateKeys,
      finishedFoodDays: finishedFoodDays ?? state.finishedFoodDays,
      dailyCheckins: dailyCheckins ?? state.dailyCheckins,
    }));
  },

  setDailyCheckins: (dailyCheckins) => set({ dailyCheckins }),

  resetStore: () => set({ ...INITIAL_TODAY_STATE, selectedDateKey: getLocalDayString() }),
}));
