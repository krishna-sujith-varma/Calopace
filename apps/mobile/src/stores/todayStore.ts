import { create } from 'zustand';

interface TodayState {
  caloriesLogged: number;
  calorieTarget: number;
  proteinLogged: number;
  proteinTarget: number;
  carbsLogged: number;
  carbsTarget: number;
  fatLogged: number;
  fatTarget: number;
  waterMl: number;
  waterTargetMl: number;
  stepCount: number;
  stepTarget: number;
  quickLogOpen: boolean;
  setQuickLogOpen: (open: boolean) => void;
  logWater: (amountMl?: number) => void;
  setTargets: (targets: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    water: number;
    steps: number;
  }) => void;
}

export const useTodayStore = create<TodayState>((set) => ({
  caloriesLogged: 1480,
  calorieTarget: 2100,
  proteinLogged: 112,
  proteinTarget: 140,
  carbsLogged: 145,
  carbsTarget: 210,
  fatLogged: 48,
  fatTarget: 65,
  waterMl: 1750,
  waterTargetMl: 2500,
  stepCount: 7842,
  stepTarget: 10000,
  quickLogOpen: false,

  setQuickLogOpen: (open) => set({ quickLogOpen: open }),

  logWater: (amountMl = 250) => set((state) => ({ waterMl: state.waterMl + amountMl })),

  setTargets: (targets) =>
    set({
      calorieTarget: targets.calories,
      proteinTarget: targets.protein,
      carbsTarget: targets.carbs,
      fatTarget: targets.fat,
      waterTargetMl: targets.water,
      stepTarget: targets.steps,
    }),
}));
