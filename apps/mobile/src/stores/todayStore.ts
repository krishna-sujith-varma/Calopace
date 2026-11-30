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

const INITIAL_FOOD_LOGS: LoggedFoodItem[] = [
  {
    id: '101',
    name: 'Toor Dal Tadka (Home-cooked)',
    serving: '1 standard katori (150g)',
    mealSlot: 'Lunch',
    calories: 180,
    protein: 9,
    carbs: 27,
    fat: 4.5,
    fiber: 6,
    method: 'Household measure',
    loggedAt: '13:15',
  },
  {
    id: '102',
    name: 'Whole Wheat Roti (Phulka)',
    serving: '2 pieces (70g)',
    mealSlot: 'Lunch',
    calories: 210,
    protein: 6.4,
    carbs: 43,
    fat: 1.0,
    fiber: 5.5,
    method: 'Household measure',
    loggedAt: '13:15',
  },
  {
    id: '103',
    name: 'Paneer Bhurji',
    serving: '1 katori (100g)',
    mealSlot: 'Lunch',
    calories: 260,
    protein: 18,
    carbs: 2.2,
    fat: 20.5,
    fiber: 1.5,
    method: 'Photo scan verified',
    loggedAt: '13:20',
  },
  {
    id: '104',
    name: 'Poha with Peanuts & Whey',
    serving: '1 plate (220g) + 1 scoop',
    mealSlot: 'Breakfast',
    calories: 490,
    protein: 38,
    carbs: 58,
    fat: 12,
    fiber: 6,
    method: 'Manual log',
    loggedAt: '08:40',
  },
];

interface TodayState {
  caloriesLogged: number;
  calorieTarget: number | null;
  proteinLogged: number;
  proteinTarget: number | null;
  carbsLogged: number;
  carbsTarget: number | null;
  fatLogged: number;
  fatTarget: number | null;
  fiberLogged: number;
  fiberTarget: number;
  waterMl: number;
  waterTargetMl: number;
  stepCount: number;
  stepTarget: number;
  loggedFoods: LoggedFoodItem[];
  dinnerLogged: boolean;
  quickLogOpen: boolean;
  setQuickLogOpen: (open: boolean) => void;
  logWater: (amountMl?: number) => void;
  addFoodLog: (item: Omit<LoggedFoodItem, 'id' | 'loggedAt'>) => void;
  toggleComingUpDinner: () => void;
  setTargets: (targets: {
    calories: number | null;
    protein: number | null;
    carbs: number | null;
    fat: number | null;
    water: number;
    steps: number;
  }) => void;
}

export const useTodayStore = create<TodayState>((set) => ({
  caloriesLogged: 1480,
  calorieTarget: 2100,
  proteinLogged: 112,
  proteinTarget: 140,
  carbsLogged: 152,
  carbsTarget: 210,
  fatLogged: 44,
  fatTarget: 65,
  fiberLogged: 24,
  fiberTarget: 30,
  waterMl: 2000,
  waterTargetMl: 2500,
  stepCount: 7420,
  stepTarget: 10000,
  loggedFoods: INITIAL_FOOD_LOGS,
  dinnerLogged: false,
  quickLogOpen: false,

  setQuickLogOpen: (open) => set({ quickLogOpen: open }),

  logWater: (amountMl = 250) => set((state) => ({ waterMl: state.waterMl + amountMl })),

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

  toggleComingUpDinner: () =>
    set((state) => {
      if (state.dinnerLogged) return state;
      const dinnerEntry: LoggedFoodItem = {
        id: `dinner-${Date.now()}`,
        name: 'Dal Tadka & 2 Phulkas',
        serving: '1 katori + 2 phulkas',
        mealSlot: 'Dinner',
        calories: 540,
        protein: 22,
        carbs: 68,
        fat: 14,
        fiber: 7,
        method: 'Household measure',
        loggedAt: '20:30',
      };
      return {
        dinnerLogged: true,
        loggedFoods: [dinnerEntry, ...state.loggedFoods],
        caloriesLogged: state.caloriesLogged + 540,
        proteinLogged: state.proteinLogged + 22,
        carbsLogged: state.carbsLogged + 68,
        fatLogged: state.fatLogged + 14,
        fiberLogged: state.fiberLogged + 7,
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
}));
