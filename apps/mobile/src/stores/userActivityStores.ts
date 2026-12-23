import { create } from 'zustand';
import type {
  ActivityIntensity,
  CalorieMethodSource,
  CardioActivityType,
  WeightUnit,
  WorkoutSet,
  WorkoutSetType,
} from '@calopace/engine';
import type { CuratedExerciseItem } from '../lib/exerciseSearch';
import type { PendingProposalCard } from '../lib/easyLog';
import type { LocalCheckinRow } from '../lib/syncTypes';

export interface CoachMessage {
  id: string;
  role: 'user' | 'coach';
  text: string;
  proposalCards?: PendingProposalCard[];
  suggestion?: {
    name: string;
    serving: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
}

export interface PersistedWorkoutSet extends WorkoutSet {
  id?: string;
  sessionId?: string;
  exerciseId?: string;
  isWarmup?: boolean;
  setType?: WorkoutSetType;
  durationSec?: number;
  distanceKm?: number;
  createdAt?: string;
}

export interface PersistedSessionSummary {
  id: string;
  name: string;
  startedAt: string;
  completedAt: string | null;
  notes?: string | null;
}

export interface SavedWorkoutRoutineExercise {
  exerciseId: string;
  exerciseName: string;
  setsCount: number;
  defaultWeightKg: number;
  defaultReps: number;
  defaultDurationSec?: number;
  setType: WorkoutSetType;
}

export interface SavedWorkoutRoutine {
  id: string;
  name: string;
  exercises: SavedWorkoutRoutineExercise[];
  updatedAt: string;
}

export interface WorkoutDraftSetRow {
  localId: string;
  persistedSetId?: string;
  weightKg: number;
  reps: number;
  durationSec: number;
  distanceKm: number;
  rpe?: number | null;
  isWarmup: boolean;
  completed: boolean;
  completedAtMs?: number;
}

export interface WorkoutDraftExerciseCard {
  exerciseId: string;
  exerciseName: string;
  setType: WorkoutSetType;
  note: string;
  sets: WorkoutDraftSetRow[];
}

export interface ActiveRestTimerState {
  startedAtMs: number;
  endsAtMs: number;
  durationSec: number;
  exerciseName: string;
}

export interface PersistedCardioLog {
  id: string;
  day: string;
  activityType: CardioActivityType;
  intensity: ActivityIntensity;
  durationMinutes: number;
  distanceKm: number | null;
  estimatedCalories: number;
  minCalories: number;
  maxCalories: number;
  rangeLabel: string;
  sourceLabel: string;
  method: CalorieMethodSource;
  explanation: string;
  compendiumCode: string | null;
  measuredActiveCalories: number | null;
  notes: string | null;
  createdAt: string;
}

interface WorkoutState {
  activeSessionId: string | null;
  activeSessionName: string | null;
  activeSessionStartedAt: string | null;
  activeSessionCompletedAt: string | null;
  workoutSessionsCount: number;
  selectedExerciseId: string | null;
  weightUnit: WeightUnit;
  autoCompleteSets: boolean;
  loggingMode: 'live' | 'finished';
  completedSets: PersistedWorkoutSet[];
  allHistoricalSets: PersistedWorkoutSet[];
  recentSessions: PersistedSessionSummary[];
  routines: SavedWorkoutRoutine[];
  customExercises: CuratedExerciseItem[];
  activeDraftSessionId: string | null;
  activeDraftExercises: WorkoutDraftExerciseCard[];
  activeDraftUpdatedAtMs: number | null;
  activeRestTimer: ActiveRestTimerState | null;
  cardioLogs: PersistedCardioLog[];
  setSelectedExerciseId: (id: string | null) => void;
  setActiveSessionId: (id: string | null) => void;
  setWeightUnit: (unit: WeightUnit) => void;
  setAutoCompleteSets: (enabled: boolean) => void;
  setLoggingMode: (mode: 'live' | 'finished') => void;
  setRoutines: (routines: SavedWorkoutRoutine[]) => void;
  setCustomExercises: (exercises: CuratedExerciseItem[]) => void;
  setActiveRestTimer: (timer: ActiveRestTimerState | null) => void;
  setActiveDraft: (
    sessionId: string | null,
    exercises: WorkoutDraftExerciseCard[],
    updatedAtMs?: number | null,
  ) => void;
  addCompletedSet: (setEntry: PersistedWorkoutSet) => void;
  setWorkoutSnapshot: (snapshot: {
    activeSessionId: string | null;
    activeSessionName?: string | null;
    activeSessionStartedAt?: string | null;
    activeSessionCompletedAt: string | null;
    workoutSessionsCount: number;
    weightUnit?: WeightUnit;
    autoCompleteSets?: boolean;
    loggingMode?: 'live' | 'finished';
    completedSets: PersistedWorkoutSet[];
    allHistoricalSets?: PersistedWorkoutSet[];
    recentSessions?: PersistedSessionSummary[];
    routines?: SavedWorkoutRoutine[];
    customExercises?: CuratedExerciseItem[];
    activeDraftSessionId?: string | null;
    activeDraftExercises?: WorkoutDraftExerciseCard[];
    activeDraftUpdatedAtMs?: number | null;
    activeRestTimer?: ActiveRestTimerState | null;
    cardioLogs?: PersistedCardioLog[];
  }) => void;
  resetStore: () => void;
}

export const useWorkoutStore = create<WorkoutState>((set) => ({
  activeSessionId: null,
  activeSessionName: null,
  activeSessionStartedAt: null,
  activeSessionCompletedAt: null,
  workoutSessionsCount: 0,
  selectedExerciseId: null,
  weightUnit: 'kg',
  autoCompleteSets: true,
  loggingMode: 'live',
  completedSets: [],
  allHistoricalSets: [],
  recentSessions: [],
  routines: [],
  customExercises: [],
  activeDraftSessionId: null,
  activeDraftExercises: [],
  activeDraftUpdatedAtMs: null,
  activeRestTimer: null,
  cardioLogs: [],
  setSelectedExerciseId: (id) => set({ selectedExerciseId: id }),
  setActiveSessionId: (id) => set({ activeSessionId: id }),
  setWeightUnit: (weightUnit) => set({ weightUnit }),
  setAutoCompleteSets: (autoCompleteSets) => set({ autoCompleteSets }),
  setLoggingMode: (loggingMode) => set({ loggingMode }),
  setRoutines: (routines) => set({ routines }),
  setCustomExercises: (customExercises) => set({ customExercises }),
  setActiveRestTimer: (activeRestTimer) => set({ activeRestTimer }),
  setActiveDraft: (activeDraftSessionId, activeDraftExercises, updatedAtMs) =>
    set({
      activeDraftSessionId,
      activeDraftExercises,
      activeDraftUpdatedAtMs: updatedAtMs !== undefined ? updatedAtMs : Date.now(),
    }),
  addCompletedSet: (setEntry) =>
    set((state) => ({
      completedSets: [...state.completedSets, setEntry],
      allHistoricalSets: [...state.allHistoricalSets, setEntry],
    })),
  setWorkoutSnapshot: (snapshot) =>
    set((state) => ({
      ...state,
      ...snapshot,
      activeSessionName: snapshot.activeSessionName ?? state.activeSessionName,
      activeSessionStartedAt:
        snapshot.activeSessionStartedAt !== undefined
          ? snapshot.activeSessionStartedAt
          : state.activeSessionStartedAt,
      allHistoricalSets: snapshot.allHistoricalSets ?? state.allHistoricalSets,
      recentSessions: snapshot.recentSessions ?? state.recentSessions,
      routines: snapshot.routines ?? state.routines,
      customExercises: snapshot.customExercises ?? state.customExercises,
      activeDraftSessionId:
        snapshot.activeDraftSessionId !== undefined
          ? snapshot.activeDraftSessionId
          : state.activeDraftSessionId,
      activeDraftExercises: snapshot.activeDraftExercises ?? state.activeDraftExercises,
      activeDraftUpdatedAtMs:
        snapshot.activeDraftUpdatedAtMs !== undefined
          ? snapshot.activeDraftUpdatedAtMs
          : state.activeDraftUpdatedAtMs,
      activeRestTimer:
        snapshot.activeRestTimer !== undefined ? snapshot.activeRestTimer : state.activeRestTimer,
      cardioLogs: snapshot.cardioLogs ?? state.cardioLogs,
    })),
  resetStore: () =>
    set({
      activeSessionId: null,
      activeSessionName: null,
      activeSessionStartedAt: null,
      activeSessionCompletedAt: null,
      workoutSessionsCount: 0,
      selectedExerciseId: null,
      weightUnit: 'kg',
      autoCompleteSets: true,
      loggingMode: 'live',
      completedSets: [],
      allHistoricalSets: [],
      recentSessions: [],
      routines: [],
      customExercises: [],
      activeDraftSessionId: null,
      activeDraftExercises: [],
      activeDraftUpdatedAtMs: null,
      activeRestTimer: null,
      cardioLogs: [],
    }),
}));

export interface WeightEntry {
  id?: string;
  day: string;
  weightKg: number;
  waistCm?: number | null;
}

export interface ProgressFoodSummaryDay {
  day: string;
  calories: number;
  protein: number;
}

export interface StepLogEntry {
  day: string;
  steps: number;
  source: 'health_connect' | 'healthkit' | 'manual';
}

export interface BodyMeasurementEntry {
  id: string;
  day: string;
  waistCm?: number | null;
  chestCm: number | null;
  armCm: number | null;
  thighCm: number | null;
  hipCm: number | null;
}

export interface PrivatePhotoEntry {
  id: string;
  day: string;
  angle: 'front' | 'side' | 'back';
  uri: string;
  createdAt: string;
}

interface ProgressState {
  weightEntries: WeightEntry[];
  checkIns: LocalCheckinRow[];
  appliedCheckIn: boolean;
  allFoodLogs: ProgressFoodSummaryDay[];
  finishedFoodDays: string[];
  stepEntries: StepLogEntry[];
  stepsLastSyncedAt: string | null;
  bodyMeasurements: BodyMeasurementEntry[];
  privatePhotos: PrivatePhotoEntry[];
  addWeightEntry: (entry: WeightEntry) => void;
  setAppliedCheckIn: (applied: boolean) => void;
  setStepsLastSyncedAt: (iso: string | null) => void;
  setProgressSnapshot: (snapshot: {
    weightEntries: WeightEntry[];
    checkIns: LocalCheckinRow[];
    appliedCheckIn?: boolean;
    allFoodLogs?: ProgressFoodSummaryDay[];
    finishedFoodDays?: string[];
    stepEntries?: StepLogEntry[];
    stepsLastSyncedAt?: string | null;
    bodyMeasurements?: BodyMeasurementEntry[];
    privatePhotos?: PrivatePhotoEntry[];
  }) => void;
  resetStore: () => void;
}

export const useProgressStore = create<ProgressState>((set) => ({
  weightEntries: [],
  checkIns: [],
  appliedCheckIn: false,
  allFoodLogs: [],
  finishedFoodDays: [],
  stepEntries: [],
  stepsLastSyncedAt: null,
  bodyMeasurements: [],
  privatePhotos: [],
  addWeightEntry: (entry) => set((state) => ({ weightEntries: [...state.weightEntries, entry] })),
  setAppliedCheckIn: (applied) => set({ appliedCheckIn: applied }),
  setStepsLastSyncedAt: (stepsLastSyncedAt) => set({ stepsLastSyncedAt }),
  setProgressSnapshot: ({
    weightEntries,
    checkIns,
    appliedCheckIn,
    allFoodLogs,
    finishedFoodDays,
    stepEntries,
    stepsLastSyncedAt,
    bodyMeasurements,
    privatePhotos,
  }) =>
    set((state) => ({
      weightEntries,
      checkIns,
      appliedCheckIn: appliedCheckIn ?? state.appliedCheckIn,
      allFoodLogs: allFoodLogs ?? state.allFoodLogs,
      finishedFoodDays: finishedFoodDays ?? state.finishedFoodDays,
      stepEntries: stepEntries ?? state.stepEntries,
      stepsLastSyncedAt:
        stepsLastSyncedAt !== undefined ? stepsLastSyncedAt : state.stepsLastSyncedAt,
      bodyMeasurements: bodyMeasurements ?? state.bodyMeasurements,
      privatePhotos: privatePhotos ?? state.privatePhotos,
    })),
  resetStore: () =>
    set({
      weightEntries: [],
      checkIns: [],
      appliedCheckIn: false,
      allFoodLogs: [],
      finishedFoodDays: [],
      stepEntries: [],
      stepsLastSyncedAt: null,
      bodyMeasurements: [],
      privatePhotos: [],
    }),
}));

interface CoachState {
  messages: CoachMessage[];
  addedSuggestionIds: Record<string, boolean>;
  appendMessages: (items: CoachMessage[]) => void;
  markSuggestionAdded: (msgId: string) => void;
  updateProposalCard: (
    msgId: string,
    cardId: string,
    updater: (card: PendingProposalCard) => PendingProposalCard | null,
  ) => void;
  resetStore: () => void;
}

export const useCoachStore = create<CoachState>((set) => ({
  messages: [],
  addedSuggestionIds: {},
  appendMessages: (items) => set((state) => ({ messages: [...state.messages, ...items] })),
  markSuggestionAdded: (msgId) =>
    set((state) => ({ addedSuggestionIds: { ...state.addedSuggestionIds, [msgId]: true } })),
  updateProposalCard: (msgId, cardId, updater) =>
    set((state) => ({
      messages: state.messages.map((msg) => {
        if (msg.id !== msgId || !msg.proposalCards) return msg;
        const nextCards = msg.proposalCards
          .map((card) => (card.id === cardId ? updater(card) : card))
          .filter((card): card is PendingProposalCard => card !== null);
        return { ...msg, proposalCards: nextCards };
      }),
    })),
  resetStore: () => set({ messages: [], addedSuggestionIds: {} }),
}));
