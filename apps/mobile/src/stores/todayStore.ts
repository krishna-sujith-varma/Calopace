import { create } from 'zustand';

export interface LoggedFoodItem {
  id: string;
  name: string;
  serving: string;
  mealSlot: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  method: 'Manual log' | 'Household measure' | 'Photo scan verified' | 'AI Coach swap';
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
  quickLogOpen: boolean;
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
  quickLogOpen: false,
};

interface TodayState extends TodayDataFields {
  setQuickLogOpen: (open: boolean) => void;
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
  resetStore: () => void;
}

export const useTodayStore = create<TodayState>((set) => ({
  ...INITIAL_TODAY_STATE,

  setQuickLogOpen: (open) => set({ quickLogOpen: open }),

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
      return {
        loggedFoods: [entry, ...state.loggedFoods],
        caloriesLogged: state.caloriesLogged + Math.round(item.calories),
        proteinLogged: Math.round((state.proteinLogged + item.protein) * 10) / 10,
        carbsLogged: Math.round((state.carbsLogged + item.carbs) * 10) / 10,
        fatLogged: Math.round((state.fatLogged + item.fat) * 10) / 10,
        fiberLogged: Math.round((state.fiberLogged + (item.fiber ?? 2)) * 10) / 10,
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

  resetStore: () => set({ ...INITIAL_TODAY_STATE }),
}));
