import { create } from 'zustand';
import type { WorkoutSet } from '@calopace/engine';

export interface CoachMessage {
  id: string;
  role: 'user' | 'coach';
  text: string;
  suggestion?: {
    name: string;
    serving: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
}

interface WorkoutState {
  selectedExerciseId: string | null;
  completedSets: WorkoutSet[];
  setSelectedExerciseId: (id: string | null) => void;
  addCompletedSet: (setEntry: WorkoutSet) => void;
  resetStore: () => void;
}

export const useWorkoutStore = create<WorkoutState>((set) => ({
  selectedExerciseId: null,
  completedSets: [],
  setSelectedExerciseId: (id) => set({ selectedExerciseId: id }),
  addCompletedSet: (setEntry) =>
    set((state) => ({ completedSets: [...state.completedSets, setEntry] })),
  resetStore: () => set({ selectedExerciseId: null, completedSets: [] }),
}));

export interface WeightEntry {
  day: string;
  weightKg: number;
}

interface ProgressState {
  weightEntries: WeightEntry[];
  appliedCheckIn: boolean;
  addWeightEntry: (entry: WeightEntry) => void;
  setAppliedCheckIn: (applied: boolean) => void;
  resetStore: () => void;
}

export const useProgressStore = create<ProgressState>((set) => ({
  weightEntries: [],
  appliedCheckIn: false,
  addWeightEntry: (entry) => set((state) => ({ weightEntries: [...state.weightEntries, entry] })),
  setAppliedCheckIn: (applied) => set({ appliedCheckIn: applied }),
  resetStore: () => set({ weightEntries: [], appliedCheckIn: false }),
}));

interface CoachState {
  messages: CoachMessage[];
  addedSuggestionIds: Record<string, boolean>;
  appendMessages: (items: CoachMessage[]) => void;
  markSuggestionAdded: (msgId: string) => void;
  resetStore: () => void;
}

export const useCoachStore = create<CoachState>((set) => ({
  messages: [],
  addedSuggestionIds: {},
  appendMessages: (items) => set((state) => ({ messages: [...state.messages, ...items] })),
  markSuggestionAdded: (msgId) =>
    set((state) => ({ addedSuggestionIds: { ...state.addedSuggestionIds, [msgId]: true } })),
  resetStore: () => set({ messages: [], addedSuggestionIds: {} }),
}));
