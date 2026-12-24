import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import workoutHeroImg from '../../assets/stitch/workout_hero.png';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Activity,
  Bookmark,
  CheckCircle2,
  Clock,
  Copy,
  Dumbbell,
  History,
  Moon,
  MoreHorizontal,
  Play,
  Plus,
  Sun,
  Timer,
  Trash2,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import {
  ACTIVITY_COMPENDIUM_TABLE,
  computeRestTimerRemainingSec,
  estimateActivityCaloriesBurned,
  kgToDisplayWeight,
  nextTarget,
  recommendSplit,
  restTimeForExercise,
  stepWeightKg,
  suggestNextWorkoutType,
  summarizeWorkoutSessionAndPrs,
  type ActivityCalorieEstimateResult,
  type ActivityIntensity,
  type CardioActivityType,
  type ExerciseMechanic,
  type SessionSummaryAndPrResult,
  type WorkoutSetType,
  type WorkoutSplitId,
} from '@calopace/engine';
import { GlassCard, GlassSurface } from '@/components/glass';
import { TickProgressGauge } from '@/components/ui/TickProgressGauge';
import { Screen } from '@/components/ui/Screen';
import { DayHistoryStrip, formatFriendlyDayBanner } from '@/components/ui/DayHistoryStrip';
import { SyncStatusPill } from '@/components/ui/SyncStatusPill';
import { getLocalDayString } from '@/lib/syncTypes';
import { useTodayStore } from '@/stores/todayStore';
import { UndoToastBanner } from '@/components/ui/UndoToastBanner';
import { ExercisePickerModal } from '@/components/workout/ExercisePickerModal';
import {
  ActiveExerciseCard,
  type PreviousSetDisplay,
} from '@/components/workout/ActiveExerciseCard';
import { WorkoutSummaryModal } from '@/components/workout/WorkoutSummaryModal';
import { PastSessionModal } from '@/components/workout/PastSessionModal';
import { CardioActivityPickerModal } from '@/components/workout/CardioActivityPickerModal';
import { CalorieMethodModal } from '@/components/workout/CalorieMethodModal';
import { getHealthStepStatus } from '@/lib/health';
import { useTheme } from '@/theme';
import { inferExerciseMechanic } from '@/lib/catalog';
import { getCuratedExerciseById, type CuratedExerciseItem } from '@/lib/exerciseSearch';
import { getSyncMeta, setSyncMeta } from '@/lib/localDb';
import {
  cancelRestNotification,
  checkRestNotificationStatus,
  playForegroundRestEndAlert,
  requestRestNotificationPermission,
  scheduleRestEndNotificationIfPermitted,
} from '@/lib/restNotifications';
import {
  completeWorkoutSessionOffline,
  deleteCardioLogOffline,
  deleteWorkoutSessionOffline,
  deleteWorkoutSetOffline,
  discardWorkoutSessionOffline,
  loadAllUserActivityFromLocalDb,
  logCardioOffline,
  logWorkoutSetOffline,
  logWorkoutSetsBatchOffline,
  parseSessionNotesMeta,
  renameWorkoutSessionOffline,
  restoreDeletedRecordOffline,
  saveActiveWorkoutDraftOffline,
  saveCustomExerciseOffline,
  saveRestTimerOffline,
  saveWorkoutLoggingModeOffline,
  saveWorkoutRoutineOffline,
  startWorkoutSessionOffline,
  updateWorkoutSetOffline,
  type SessionNotesMetaV2,
} from '@/lib/syncEngine';
import { useAuthStore } from '@/stores/authStore';
import {
  useProgressStore,
  useWorkoutStore,
  type PersistedSessionSummary,
  type PersistedWorkoutSet,
  type SavedWorkoutRoutine,
  type WorkoutDraftExerciseCard,
  type WorkoutDraftSetRow,
} from '@/stores/userActivityStores';

const PRIMARY_WORKOUT_CHIPS = ['Push', 'Pull', 'Legs', 'Bro Split'] as const;
const BRO_SPLIT_DAYS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs'] as const;
const MORE_WORKOUT_TYPES = [
  'Upper',
  'Lower',
  'Full Body',
  'Chest',
  'Back',
  'Shoulders',
  'Arms',
  'Glutes',
  'Core',
  'Cardio',
  'HIIT',
  'Calisthenics',
  'Mobility & Yoga',
  'Custom',
  'Empty',
] as const;
const STALE_WORKOUT_IDLE_MS = 6 * 60 * 60 * 1000;

const QUICK_CARDIO_CHIPS: CardioActivityType[] = [
  'walking',
  'running',
  'cycling',
  'cricket',
  'badminton',
  'football',
];
const INTENSITY_OPTIONS: Array<{ id: ActivityIntensity; label: string }> = [
  { id: 'easy', label: 'Easy' },
  { id: 'moderate', label: 'Moderate' },
  { id: 'vigorous', label: 'Vigorous' },
];

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.round(Math.random() * 100000)}`;
}

function formatClockMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function TrainScreen() {
  const { colors, radius, typography, reduceMotion, isDark, setThemeMode } = useTheme();
  const { user, profile, sensitiveMode, safetyStatus, allowsCalorieTargets } = useAuthStore();
  const hideCalorieMetrics = sensitiveMode || safetyStatus === 'blocked' || !allowsCalorieTargets;

  const {
    activeSessionId,
    activeSessionName,
    activeSessionStartedAt,
    activeSessionCompletedAt,
    weightUnit,
    autoCompleteSets,
    loggingMode,
    allHistoricalSets,
    recentSessions,
    routines,
    customExercises,
    activeDraftSessionId,
    activeDraftExercises,
    activeDraftUpdatedAtMs,
    activeRestTimer,
    cardioLogs,
    setActiveDraft,
    setActiveRestTimer,
    setActiveSessionId,
  } = useWorkoutStore();

  const [draftCards, setDraftCards] = useState<WorkoutDraftExerciseCard[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [addedInPickerCount, setAddedInPickerCount] = useState(0);

  const [historyMenuSession, setHistoryMenuSession] = useState<PersistedSessionSummary | null>(
    null,
  );
  const [emptyFinishPromptOpen, setEmptyFinishPromptOpen] = useState(false);
  const [stalePromptOpen, setStalePromptOpen] = useState(false);
  const [staleIdleHours, setStaleIdleHours] = useState(0);
  const staleHandledSessionRef = useRef<string | null>(null);

  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [finishedSummary, setFinishedSummary] = useState<SessionSummaryAndPrResult | null>(null);
  const [finishedSessionName, setFinishedSessionName] = useState('Workout');
  const [finishedCardsSnapshot, setFinishedCardsSnapshot] = useState<WorkoutDraftExerciseCard[]>(
    [],
  );

  const [editingPastSession, setEditingPastSession] = useState<PersistedSessionSummary | null>(
    null,
  );
  const [splitPickerOpen, setSplitPickerOpen] = useState(false);
  const [moreWorkoutsOpen, setMoreWorkoutsOpen] = useState(false);
  const [moreWorkoutsMode, setMoreWorkoutsMode] = useState<'all' | 'bro'>('all');
  const [quickLogExerciseId, setQuickLogExerciseId] = useState<string | null>(null);
  const [quickSetsCount, setQuickSetsCount] = useState(3);
  const [quickReps, setQuickReps] = useState(8);
  const [quickWeightKg, setQuickWeightKg] = useState(40);
  const [quickDiffWeights, setQuickDiffWeights] = useState(false);
  const [quickPerSetKg, setQuickPerSetKg] = useState<number[]>([40, 40, 40]);

  const [cardioType, setCardioType] = useState<CardioActivityType>('running');
  const [cardioIntensity, setCardioIntensity] = useState<ActivityIntensity>('moderate');
  const [cardioDuration, setCardioDuration] = useState('30');
  const [cardioDistance, setCardioDistance] = useState('5');
  const [cardioPickerOpen, setCardioPickerOpen] = useState(false);
  const [measuredActiveKcal, setMeasuredActiveKcal] = useState<number | null>(null);
  const [methodModalEstimate, setMethodModalEstimate] = useState<{
    estimate: ActivityCalorieEstimateResult;
    label: string;
  } | null>(null);

  const weightEntries = useProgressStore((s) => s.weightEntries);
  const currentUserWeightKg =
    weightEntries[weightEntries.length - 1]?.weightKg ?? profile?.weight_kg ?? 70;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [restAlertOptInVisible, setRestAlertOptInVisible] = useState(false);
  const restNotifPromptCheckedRef = useRef(false);
  const [undoBanner, setUndoBanner] = useState<
    | {
        kind: 'set_row';
        label: string;
        exerciseId: string;
        row: WorkoutDraftSetRow;
        persistedSetId?: string;
      }
    | { kind: 'exercise_card'; label: string; card: WorkoutDraftExerciseCard }
    | { kind: 'past_session'; label: string; sessionId: string; setIds: string[] }
    | null
  >(null);

  const isLiveSession = Boolean(activeSessionId && !activeSessionCompletedAt);

  useEffect(() => {
    if (user?.id) {
      void loadAllUserActivityFromLocalDb(user.id);
    }
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    void getHealthStepStatus()
      .then((res) => {
        if (active && res.measuredActiveCaloriesToday && res.measuredActiveCaloriesToday > 0) {
          setMeasuredActiveKcal(res.measuredActiveCaloriesToday);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // Rehydrate draft cards when resuming an active incomplete session
  useEffect(() => {
    if (!isLiveSession || !activeSessionId) {
      if (draftCards.length > 0 && !activeSessionId) setDraftCards([]);
      return;
    }
    if (activeDraftSessionId === activeSessionId && activeDraftExercises.length > 0) {
      setDraftCards(activeDraftExercises);
      return;
    }
    const setsForSess = allHistoricalSets.filter((s) => s.sessionId === activeSessionId);
    if (setsForSess.length > 0 && draftCards.length === 0) {
      const grouped = new Map<string, WorkoutDraftExerciseCard>();
      for (const s of setsForSess) {
        const exId = s.exerciseId ?? 'unknown';
        const exMeta = getCuratedExerciseById(exId, customExercises);
        const existing = grouped.get(exId) ?? {
          exerciseId: exId,
          exerciseName: exMeta?.displayName ?? exId,
          setType: s.setType ?? exMeta?.defaultSetType ?? 'weighted',
          note: '',
          sets: [],
        };
        existing.sets.push({
          localId: s.id ?? makeLocalId('set'),
          persistedSetId: s.id,
          weightKg: s.weightKg,
          reps: s.reps,
          durationSec: s.durationSec ?? 45,
          distanceKm: s.distanceKm ?? 1,
          rpe: s.rpe ?? null,
          isWarmup: Boolean(s.isWarmup),
          completed: true,
        });
        grouped.set(exId, existing);
      }
      setDraftCards(Array.from(grouped.values()));
    }
  }, [
    isLiveSession,
    activeSessionId,
    activeDraftSessionId,
    activeDraftExercises,
    allHistoricalSets,
    customExercises,
    draftCards.length,
  ]);

  // Single 1s ticker while a session or rest timer is active; uses timestamps so screen-off never drifts
  useEffect(() => {
    if (!isLiveSession && !activeRestTimer) return;
    const interval = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (activeRestTimer && current >= activeRestTimer.endsAtMs) {
        setActiveRestTimer(null);
        if (user?.id) void saveRestTimerOffline(user.id, null);
        void playForegroundRestEndAlert(reduceMotion);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isLiveSession, activeRestTimer, setActiveRestTimer, user?.id, reduceMotion]);

  const getLastCompletedSetTimestampMs = (cards: WorkoutDraftExerciseCard[]): number | null => {
    let latest: number | null = null;
    for (const c of cards) {
      for (const s of c.sets) {
        if (!s.completed) continue;
        if (typeof s.completedAtMs === 'number' && Number.isFinite(s.completedAtMs)) {
          latest = latest === null ? s.completedAtMs : Math.max(latest, s.completedAtMs);
        } else if (s.persistedSetId) {
          const persisted = allHistoricalSets.find((h) => h.id === s.persistedSetId);
          const pMs = persisted?.createdAt ? Date.parse(persisted.createdAt) : Number.NaN;
          if (Number.isFinite(pMs)) {
            latest = latest === null ? pMs : Math.max(latest, pMs);
          }
        }
      }
    }
    if (latest === null && activeSessionId) {
      for (const h of allHistoricalSets) {
        if (h.sessionId === activeSessionId && h.createdAt) {
          const pMs = Date.parse(h.createdAt);
          if (Number.isFinite(pMs)) {
            latest = latest === null ? pMs : Math.max(latest, pMs);
          }
        }
      }
    }
    return latest;
  };

  // Detect stale sessions idle for > 6 hours on open/hydration
  useEffect(() => {
    if (!isLiveSession || !activeSessionId) {
      staleHandledSessionRef.current = null;
      setStalePromptOpen(false);
      return;
    }
    if (staleHandledSessionRef.current === activeSessionId) return;
    const startMs = activeSessionStartedAt ? Date.parse(activeSessionStartedAt) : Number.NaN;
    const lastSetMs = getLastCompletedSetTimestampMs(draftCards);
    const candidates = [
      Number.isFinite(startMs) ? startMs : 0,
      activeDraftUpdatedAtMs ?? 0,
      lastSetMs ?? 0,
    ].filter((t) => t > 0);
    if (candidates.length === 0) return;
    const lastActivityMs = Math.max(...candidates);
    const gapMs = Date.now() - lastActivityMs;
    if (gapMs > STALE_WORKOUT_IDLE_MS) {
      setStaleIdleHours(Math.max(6, Math.round(gapMs / 3_600_000)));
      setStalePromptOpen(true);
    }
  }, [isLiveSession, activeSessionId, activeSessionStartedAt, activeDraftUpdatedAtMs]);

  const elapsedSessionSec = useMemo(() => {
    if (!activeSessionStartedAt) return 0;
    const startMs = Date.parse(activeSessionStartedAt);
    if (!Number.isFinite(startMs)) return 0;
    return Math.max(0, Math.floor((nowMs - startMs) / 1000));
  }, [activeSessionStartedAt, nowMs]);

  const restRemainingSec = computeRestTimerRemainingSec(activeRestTimer?.endsAtMs ?? null, nowMs);

  const persistDraft = (sessionId: string, nextCards: WorkoutDraftExerciseCard[]) => {
    setDraftCards(nextCards);
    const ts = Date.now();
    if (user?.id) {
      void saveActiveWorkoutDraftOffline(user.id, sessionId, nextCards, ts);
    } else {
      setActiveDraft(sessionId, nextCards, ts);
    }
  };

  // Index previous session sets per exercise for Previous column & 3-set defaults
  const historicalByExercise = useMemo(() => {
    const map = new Map<string, PersistedWorkoutSet[]>();
    const activeExcl = activeSessionId;
    for (const s of allHistoricalSets) {
      if (!s.exerciseId || s.sessionId === activeExcl || s.isWarmup) continue;
      const list = map.get(s.exerciseId) ?? [];
      list.push(s);
      map.set(s.exerciseId, list);
    }
    return map;
  }, [allHistoricalSets, activeSessionId]);

  const lastSessionSetsForExercise = (exId: string): PreviousSetDisplay[] => {
    const completedIds = new Set(recentSessions.filter((r) => r.completedAt).map((r) => r.id));
    const exSets = (historicalByExercise.get(exId) ?? []).filter((s) =>
      s.sessionId ? completedIds.has(s.sessionId) : true,
    );
    if (exSets.length === 0) return [];
    // Pick most recent completed session containing this exercise
    let targetSessionId: string | undefined;
    for (const sess of recentSessions) {
      if (sess.completedAt && exSets.some((s) => s.sessionId === sess.id)) {
        targetSessionId = sess.id;
        break;
      }
    }
    const chosen = targetSessionId
      ? exSets.filter((s) => s.sessionId === targetSessionId)
      : exSets.slice(-3);
    return chosen.map((s) => ({
      weightKg: s.weightKg,
      reps: s.reps,
      durationSec: s.durationSec,
      distanceKm: s.distanceKm,
      setType: s.setType,
    }));
  };

  const recentExerciseIds = useMemo(
    () =>
      new Set(allHistoricalSets.map((s) => s.exerciseId).filter((id): id is string => Boolean(id))),
    [allHistoricalSets],
  );
  const frequentExerciseCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of allHistoricalSets) {
      if (s.exerciseId) m.set(s.exerciseId, (m.get(s.exerciseId) ?? 0) + 1);
    }
    return m;
  }, [allHistoricalSets]);

  // History-driven split suggestion (what was trained least recently, NOT day of week)
  const splitId = (profile?.selected_split as WorkoutSplitId | undefined) ?? 'ppl';
  const nextSuggestion = useMemo(
    () => suggestNextWorkoutType(splitId, recentSessions),
    [splitId, recentSessions],
  );

  const findLastCompletedSessionForType = (typeName: string): PersistedSessionSummary | null => {
    const targetLower = typeName.toLowerCase();
    return (
      recentSessions.find(
        (s) => Boolean(s.completedAt) && s.name.toLowerCase().includes(targetLower),
      ) ?? null
    );
  };

  const buildPreFilledSetsForExercise = (ex: CuratedExerciseItem): WorkoutDraftSetRow[] => {
    const prev = lastSessionSetsForExercise(ex.id);
    if (prev.length > 0) {
      return prev.map((p) => ({
        localId: makeLocalId('set'),
        weightKg: p.weightKg,
        reps: p.reps,
        durationSec: p.durationSec ?? 45,
        distanceKm: p.distanceKm ?? 1,
        rpe: null,
        isWarmup: false,
        completed: false,
      }));
    }
    const defWeight =
      ex.defaultSetType === 'assisted'
        ? -20
        : ex.defaultSetType === 'bodyweight' || ex.defaultSetType === 'timed'
          ? 0
          : 40;
    const defReps = ex.defaultSetType === 'timed' ? 45 : 10;
    return [0, 1, 2].map(() => ({
      localId: makeLocalId('set'),
      weightKg: defWeight,
      reps: defReps,
      durationSec: 45,
      distanceKm: 1,
      rpe: null,
      isWarmup: false,
      completed: false,
    }));
  };

  const handleStartBlankOrPreset = async (
    presetName: string,
    modeOverride?: 'live' | 'finished',
  ) => {
    const nextMode = modeOverride ?? 'live';
    if (user?.id) {
      void saveWorkoutLoggingModeOffline(user.id, nextMode);
    } else {
      useWorkoutStore.getState().setLoggingMode(nextMode);
    }
    const label = presetName === 'Empty' ? 'Custom Workout' : `${presetName} Day`;
    const sessId = user?.id
      ? (await startWorkoutSessionOffline(user.id, label)).id
      : makeLocalId('guest-sess');
    if (!user?.id) {
      setActiveSessionId(sessId);
      useWorkoutStore.getState().setWorkoutSnapshot({
        activeSessionId: sessId,
        activeSessionName: label,
        activeSessionStartedAt: new Date().toISOString(),
        activeSessionCompletedAt: null,
        workoutSessionsCount: recentSessions.length + 1,
        completedSets: [],
      });
    }
    persistDraft(sessId, []);
  };

  const buildCardsFromSessionSets = (
    sourceSets: PersistedWorkoutSet[],
    sourceNotes?: string | null,
  ): WorkoutDraftExerciseCard[] => {
    const meta = parseSessionNotesMeta(sourceNotes);
    const grouped = new Map<string, WorkoutDraftExerciseCard>();
    for (const s of sourceSets) {
      if (!s.exerciseId || s.isWarmup) continue;
      const ex = getCuratedExerciseById(s.exerciseId, customExercises);
      const card = grouped.get(s.exerciseId) ?? {
        exerciseId: s.exerciseId,
        exerciseName: ex?.displayName ?? s.exerciseId,
        setType: s.setType ?? ex?.defaultSetType ?? 'weighted',
        note: meta.exerciseNotes?.[s.exerciseId] ?? '',
        sets: [],
      };
      card.sets.push({
        localId: makeLocalId('set'),
        weightKg: s.weightKg,
        reps: s.reps,
        durationSec: s.durationSec ?? 45,
        distanceKm: s.distanceKm ?? 1,
        rpe: null,
        isWarmup: false,
        completed: false,
      });
      grouped.set(s.exerciseId, card);
    }
    return Array.from(grouped.values());
  };

  const handleRepeatSession = async (
    sourceSession: PersistedSessionSummary,
    nameOverride?: string,
  ) => {
    const sourceSets = allHistoricalSets.filter((s) => s.sessionId === sourceSession.id);
    const clonedCards = buildCardsFromSessionSets(sourceSets, sourceSession.notes);
    const label = nameOverride ?? sourceSession.name;
    const sessId = user?.id
      ? (await startWorkoutSessionOffline(user.id, label)).id
      : makeLocalId('guest-sess');
    persistDraft(sessId, clonedCards);
  };

  const handleStartRoutine = async (routine: SavedWorkoutRoutine) => {
    const sessId = user?.id
      ? (await startWorkoutSessionOffline(user.id, routine.name)).id
      : makeLocalId('guest-sess');
    const cards: WorkoutDraftExerciseCard[] = routine.exercises.map((item) => {
      const ex = getCuratedExerciseById(item.exerciseId, customExercises);
      const prev = lastSessionSetsForExercise(item.exerciseId);
      const sets: WorkoutDraftSetRow[] = Array.from(
        { length: Math.max(1, item.setsCount) },
        (_, idx) => ({
          localId: makeLocalId('set'),
          weightKg: prev[idx]?.weightKg ?? item.defaultWeightKg,
          reps: prev[idx]?.reps ?? item.defaultReps,
          durationSec: prev[idx]?.durationSec ?? item.defaultDurationSec ?? 45,
          distanceKm: prev[idx]?.distanceKm ?? 1,
          rpe: null,
          isWarmup: false,
          completed: false,
        }),
      );
      return {
        exerciseId: item.exerciseId,
        exerciseName: ex?.displayName ?? item.exerciseName,
        setType: item.setType,
        note: '',
        sets,
      };
    });
    persistDraft(sessId, cards);
  };

  const handleAddExerciseToActive = (ex: CuratedExerciseItem) => {
    if (!activeSessionId) return;
    const existing = draftCards.find((c) => c.exerciseId === ex.id);
    if (existing) {
      // Adding again appends 1 more set cleanly
      handleAddSetRow(ex.id);
      setAddedInPickerCount((c) => c + 1);
      return;
    }
    const newCard: WorkoutDraftExerciseCard = {
      exerciseId: ex.id,
      exerciseName: ex.displayName,
      setType: ex.defaultSetType,
      note: '',
      sets: buildPreFilledSetsForExercise(ex),
    };
    persistDraft(activeSessionId, [...draftCards, newCard]);
    setAddedInPickerCount((c) => c + 1);
  };

  const isSetReadyToAutoComplete = (row: WorkoutDraftSetRow, setType: WorkoutSetType): boolean => {
    if (setType === 'timed' || setType === 'distance_duration') {
      return row.durationSec > 0;
    }
    if (setType === 'bodyweight') {
      return row.reps > 0;
    }
    if (setType === 'assisted') {
      return row.weightKg < 0 && row.reps > 0;
    }
    return row.weightKg > 0 && row.reps > 0;
  };

  const handleUpdateSetRow = (
    exId: string,
    localSetId: string,
    patch: Partial<WorkoutDraftSetRow>,
  ) => {
    if (!activeSessionId) return;
    const card = draftCards.find((c) => c.exerciseId === exId);
    const prevRow = card?.sets.find((s) => s.localId === localSetId);
    if (!card || !prevRow) return;

    const mergedRow: WorkoutDraftSetRow = { ...prevRow, ...patch };
    const shouldAutoComplete =
      autoCompleteSets &&
      !prevRow.completed &&
      patch.completed === undefined &&
      isSetReadyToAutoComplete(mergedRow, card.setType);

    const nextRow: WorkoutDraftSetRow = shouldAutoComplete
      ? { ...mergedRow, completed: true, completedAtMs: Date.now() }
      : mergedRow;

    const nextCards = draftCards.map((c) =>
      c.exerciseId !== exId
        ? c
        : {
            ...c,
            sets: c.sets.map((s) => (s.localId === localSetId ? nextRow : s)),
          },
    );
    persistDraft(activeSessionId, nextCards);

    if (shouldAutoComplete) {
      if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (loggingMode === 'live') {
        startRestTimerForExercise(card.exerciseId, card.exerciseName);
      }
      if (user?.id) {
        const repsToStore =
          card.setType === 'timed' || card.setType === 'distance_duration'
            ? nextRow.durationSec
            : nextRow.reps;
        void logWorkoutSetOffline({
          userId: user.id,
          sessionId: activeSessionId,
          sessionName: activeSessionName ?? 'Workout',
          exerciseId: card.exerciseId,
          weightKg: nextRow.weightKg,
          reps: repsToStore,
          rpe: nextRow.rpe,
        }).then(({ setLog }) => {
          setDraftCards((curr) =>
            curr.map((c) =>
              c.exerciseId !== exId
                ? c
                : {
                    ...c,
                    sets: c.sets.map((s) =>
                      s.localId === localSetId ? { ...s, persistedSetId: setLog.id } : s,
                    ),
                  },
            ),
          );
        });
      }
    } else if (user?.id && prevRow.completed && prevRow.persistedSetId) {
      if (patch.weightKg !== undefined || patch.reps !== undefined || patch.rpe !== undefined) {
        void updateWorkoutSetOffline(user.id, prevRow.persistedSetId, {
          weightKg: patch.weightKg,
          reps: patch.reps,
          rpe: patch.rpe,
        });
      }
    }
  };

  const handleSameAsLastTime = async (exId: string) => {
    if (!activeSessionId) return;
    const card = draftCards.find((c) => c.exerciseId === exId);
    const prev = lastSessionSetsForExercise(exId);
    if (!card || prev.length === 0) return;

    const nowMsVal = Date.now();
    const isTimedType = card.setType === 'timed' || card.setType === 'distance_duration';
    const persistedIds: string[] = [];
    if (user?.id) {
      const { setLogs } = await logWorkoutSetsBatchOffline({
        userId: user.id,
        sessionId: activeSessionId,
        sessionName: activeSessionName ?? 'Workout',
        sets: prev.map((p) => ({
          exerciseId: card.exerciseId,
          weightKg: p.weightKg,
          reps: isTimedType ? (p.durationSec ?? p.reps) : p.reps,
        })),
      });
      persistedIds.push(...setLogs.map((row) => row.id));
    }

    const filledSets: WorkoutDraftSetRow[] = prev.map((p, idx) => ({
      localId: makeLocalId('set'),
      weightKg: p.weightKg,
      reps: p.reps,
      durationSec: p.durationSec ?? 45,
      distanceKm: p.distanceKm ?? 1,
      rpe: null,
      isWarmup: false,
      completed: true,
      completedAtMs: nowMsVal,
      persistedSetId: persistedIds[idx],
    }));

    if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (loggingMode === 'live') {
      startRestTimerForExercise(card.exerciseId, card.exerciseName);
    }
    const nextCards = draftCards.map((c) =>
      c.exerciseId === exId ? { ...c, sets: filledSets } : c,
    );
    persistDraft(activeSessionId, nextCards);
  };

  const handleCompleteAllSets = async (exId: string) => {
    if (!activeSessionId) return;
    const card = draftCards.find((c) => c.exerciseId === exId);
    if (!card) return;
    const nowMsVal = Date.now();
    const isTimedType = card.setType === 'timed' || card.setType === 'distance_duration';
    const toPersist = card.sets.filter((s) => !s.completed && !s.persistedSetId);
    const persistedIdByLocalId = new Map<string, string>();
    if (user?.id && toPersist.length > 0) {
      const { setLogs } = await logWorkoutSetsBatchOffline({
        userId: user.id,
        sessionId: activeSessionId,
        sessionName: activeSessionName ?? 'Workout',
        sets: toPersist.map((s) => ({
          exerciseId: card.exerciseId,
          weightKg: s.weightKg,
          reps: isTimedType ? s.durationSec : s.reps,
          rpe: s.rpe,
        })),
      });
      toPersist.forEach((s, idx) => {
        const saved = setLogs[idx];
        if (saved) persistedIdByLocalId.set(s.localId, saved.id);
      });
    }
    const updatedSets: WorkoutDraftSetRow[] = card.sets.map((s) =>
      s.completed
        ? s
        : {
            ...s,
            completed: true,
            completedAtMs: nowMsVal,
            persistedSetId: s.persistedSetId ?? persistedIdByLocalId.get(s.localId),
          },
    );
    if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const nextCards = draftCards.map((c) =>
      c.exerciseId === exId ? { ...c, sets: updatedSets } : c,
    );
    persistDraft(activeSessionId, nextCards);
  };

  const handleOpenQuickLog = (exId: string) => {
    const card = draftCards.find((c) => c.exerciseId === exId);
    if (!card) return;
    const first = card.sets[0];
    const baseWeight = first?.weightKg ?? 40;
    const count = Math.max(1, card.sets.length || 3);
    setQuickSetsCount(count);
    setQuickReps(card.setType === 'timed' ? (first?.durationSec ?? 45) : (first?.reps ?? 8));
    setQuickWeightKg(baseWeight);
    setQuickDiffWeights(false);
    setQuickPerSetKg(Array.from({ length: count }, (_, i) => card.sets[i]?.weightKg ?? baseWeight));
    setQuickLogExerciseId(exId);
  };

  const handleConfirmQuickLog = async () => {
    if (!activeSessionId || !quickLogExerciseId) return;
    const card = draftCards.find((c) => c.exerciseId === quickLogExerciseId);
    if (!card) return;
    const nowMsVal = Date.now();
    const isTimedType = card.setType === 'timed' || card.setType === 'distance_duration';
    const plannedWeights = Array.from({ length: quickSetsCount }, (_, i) => {
      const wKg = quickDiffWeights ? (quickPerSetKg[i] ?? quickWeightKg) : quickWeightKg;
      return card.setType === 'bodyweight' || isTimedType ? 0 : wKg;
    });
    const persistedIds: string[] = [];
    if (user?.id && plannedWeights.length > 0) {
      const { setLogs } = await logWorkoutSetsBatchOffline({
        userId: user.id,
        sessionId: activeSessionId,
        sessionName: activeSessionName ?? 'Workout',
        sets: plannedWeights.map((w) => ({
          exerciseId: card.exerciseId,
          weightKg: w,
          reps: quickReps,
        })),
      });
      persistedIds.push(...setLogs.map((row) => row.id));
    }
    const newSets: WorkoutDraftSetRow[] = plannedWeights.map((w, idx) => ({
      localId: makeLocalId('set'),
      weightKg: w,
      reps: isTimedType ? 1 : quickReps,
      durationSec: isTimedType ? quickReps : 45,
      distanceKm: 1,
      rpe: null,
      isWarmup: false,
      completed: true,
      completedAtMs: nowMsVal,
      persistedSetId: persistedIds[idx],
    }));
    if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (loggingMode === 'live') {
      startRestTimerForExercise(card.exerciseId, card.exerciseName);
    }
    const nextCards = draftCards.map((c) =>
      c.exerciseId === quickLogExerciseId ? { ...c, sets: newSets } : c,
    );
    persistDraft(activeSessionId, nextCards);
    setQuickLogExerciseId(null);
  };

  const startRestTimerForExercise = (exId: string, exName: string) => {
    const ex = getCuratedExerciseById(exId, customExercises);
    const sec = ex
      ? restTimeForExercise({
          mechanic: inferExerciseMechanic(ex) as ExerciseMechanic,
          equipment: ex.equipment,
          primaryMuscles: [ex.primary_muscle],
        })
      : 90;
    const now = Date.now();
    const timer = {
      startedAtMs: now,
      endsAtMs: now + sec * 1000,
      durationSec: sec,
      exerciseName: exName,
    };
    setActiveRestTimer(timer);
    if (user?.id) void saveRestTimerOffline(user.id, timer);
    void scheduleRestEndNotificationIfPermitted(timer.endsAtMs, exName);

    if (!restNotifPromptCheckedRef.current) {
      restNotifPromptCheckedRef.current = true;
      const promptKey = user?.id
        ? `rest_notif_prompt_asked_${user.id}`
        : 'rest_notif_prompt_asked_guest';
      void (async () => {
        const alreadyAsked = await getSyncMeta(promptKey).catch(() => null);
        if (alreadyAsked) return;
        const permState = await checkRestNotificationStatus();
        await setSyncMeta(promptKey, '1').catch(() => {});
        if (permState === 'undetermined') {
          setRestAlertOptInVisible(true);
        }
      })();
    }
  };

  const adjustRestTimer = (deltaSec: number) => {
    if (!activeRestTimer) return;
    const nextEnd = Math.max(Date.now() + 1000, activeRestTimer.endsAtMs + deltaSec * 1000);
    const updated = {
      ...activeRestTimer,
      endsAtMs: nextEnd,
      durationSec: Math.max(15, activeRestTimer.durationSec + deltaSec),
    };
    setActiveRestTimer(updated);
    if (user?.id) void saveRestTimerOffline(user.id, updated);
    void scheduleRestEndNotificationIfPermitted(updated.endsAtMs, updated.exerciseName);
  };

  const skipRestTimer = () => {
    setActiveRestTimer(null);
    if (user?.id) void saveRestTimerOffline(user.id, null);
    void cancelRestNotification();
  };

  const handleToggleCompleteSet = async (exId: string, localSetId: string) => {
    if (!activeSessionId) return;
    const card = draftCards.find((c) => c.exerciseId === exId);
    const row = card?.sets.find((s) => s.localId === localSetId);
    if (!card || !row) return;

    const nextCompleted = !row.completed;
    let persistedId = row.persistedSetId;

    if (nextCompleted) {
      if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (loggingMode === 'live') {
        startRestTimerForExercise(card.exerciseId, card.exerciseName);
      }

      if (user?.id) {
        const repsToStore =
          card.setType === 'timed' || card.setType === 'distance_duration'
            ? row.durationSec
            : row.reps;
        if (persistedId) {
          await updateWorkoutSetOffline(user.id, persistedId, {
            weightKg: row.weightKg,
            reps: repsToStore,
            rpe: row.rpe,
          });
        } else {
          const { setLog } = await logWorkoutSetOffline({
            userId: user.id,
            sessionId: activeSessionId,
            sessionName: activeSessionName ?? 'Workout',
            exerciseId: card.exerciseId,
            weightKg: row.weightKg,
            reps: repsToStore,
            rpe: row.rpe,
          });
          persistedId = setLog.id;
        }
      }
    } else if (user?.id && persistedId) {
      await deleteWorkoutSetOffline(user.id, persistedId);
      persistedId = undefined;
    }

    const completedTs = nextCompleted ? Date.now() : undefined;
    const nextCards = draftCards.map((c) =>
      c.exerciseId !== exId
        ? c
        : {
            ...c,
            sets: c.sets.map((s) =>
              s.localId === localSetId
                ? {
                    ...s,
                    completed: nextCompleted,
                    completedAtMs: completedTs,
                    persistedSetId: persistedId,
                  }
                : s,
            ),
          },
    );
    persistDraft(activeSessionId, nextCards);
  };

  const handleAddSetRow = (exId: string) => {
    if (!activeSessionId) return;
    const nextCards = draftCards.map((c) => {
      if (c.exerciseId !== exId) return c;
      const last = c.sets[c.sets.length - 1];
      const copied: WorkoutDraftSetRow = last
        ? { ...last, localId: makeLocalId('set'), persistedSetId: undefined, completed: false }
        : {
            localId: makeLocalId('set'),
            weightKg: 20,
            reps: 10,
            durationSec: 45,
            distanceKm: 1,
            rpe: null,
            isWarmup: false,
            completed: false,
          };
      return { ...c, sets: [...c.sets, copied] };
    });
    persistDraft(activeSessionId, nextCards);
  };

  const handleDeleteSetRow = (exId: string, localSetId: string) => {
    if (!activeSessionId) return;
    const card = draftCards.find((c) => c.exerciseId === exId);
    const target = card?.sets.find((s) => s.localId === localSetId);
    if (!card || !target) return;

    const nextCards = draftCards.map((c) =>
      c.exerciseId !== exId ? c : { ...c, sets: c.sets.filter((s) => s.localId !== localSetId) },
    );
    persistDraft(activeSessionId, nextCards);
    if (user?.id && target.persistedSetId) {
      void deleteWorkoutSetOffline(user.id, target.persistedSetId);
    }
    setUndoBanner({
      kind: 'set_row',
      label: `Removed set from ${card.exerciseName}`,
      exerciseId: exId,
      row: target,
      persistedSetId: target.persistedSetId,
    });
  };

  const handleRemoveExerciseCard = (exId: string) => {
    if (!activeSessionId) return;
    const card = draftCards.find((c) => c.exerciseId === exId);
    if (!card) return;
    const nextCards = draftCards.filter((c) => c.exerciseId !== exId);
    persistDraft(activeSessionId, nextCards);
    setUndoBanner({
      kind: 'exercise_card',
      label: `Removed ${card.exerciseName}`,
      card,
    });
  };

  const handleDiscardActiveSession = async () => {
    if (!activeSessionId) return;
    staleHandledSessionRef.current = activeSessionId;
    setStalePromptOpen(false);
    setEmptyFinishPromptOpen(false);
    skipRestTimer();
    setDraftCards([]);
    if (user?.id) {
      await discardWorkoutSessionOffline(user.id, activeSessionId);
    } else {
      setActiveDraft(null, [], null);
      setActiveSessionId(null);
    }
  };

  const handleFinishSession = async (options?: { endAtLastCompletedSet?: boolean }) => {
    if (!activeSessionId) return;

    const workingCompletedCount = draftCards.reduce(
      (sum, c) => sum + c.sets.filter((s) => s.completed && !s.isWarmup).length,
      0,
    );
    if (workingCompletedCount === 0) {
      setStalePromptOpen(false);
      setEmptyFinishPromptOpen(true);
      return;
    }

    staleHandledSessionRef.current = activeSessionId;
    setStalePromptOpen(false);

    // Ensure every checked set has its metadata stored in SessionNotesMetaV2
    const warmupSetIds: string[] = [];
    const setMetaBySetId: NonNullable<SessionNotesMetaV2['setMetaBySetId']> = {};
    const exerciseNotes: Record<string, string> = {};

    const completedSetInputs: Array<{
      exerciseId: string;
      exerciseName: string;
      setType: WorkoutSetType;
      weightKg: number;
      reps: number;
      durationSec?: number;
      isWarmup: boolean;
    }> = [];

    const workingCardsCopy: WorkoutDraftExerciseCard[] = draftCards;
    for (const c of workingCardsCopy) {
      if (c.note.trim()) exerciseNotes[c.exerciseId] = c.note.trim();
      for (const s of c.sets) {
        if (!s.completed) continue;
        let persistedId = s.persistedSetId;
        if (user?.id && !persistedId) {
          const repsToStore =
            c.setType === 'timed' || c.setType === 'distance_duration' ? s.durationSec : s.reps;
          const { setLog } = await logWorkoutSetOffline({
            userId: user.id,
            sessionId: activeSessionId,
            sessionName: activeSessionName ?? 'Workout',
            exerciseId: c.exerciseId,
            weightKg: s.weightKg,
            reps: repsToStore,
            rpe: s.rpe,
          });
          persistedId = setLog.id;
        }
        if (persistedId) {
          if (s.isWarmup) warmupSetIds.push(persistedId);
          setMetaBySetId[persistedId] = {
            setType: c.setType,
            durationSec: s.durationSec,
            distanceKm: s.distanceKm,
            isWarmup: s.isWarmup,
          };
        }
        completedSetInputs.push({
          exerciseId: c.exerciseId,
          exerciseName: c.exerciseName,
          setType: c.setType,
          weightKg: s.weightKg,
          reps: s.reps,
          durationSec: s.durationSec,
          isWarmup: s.isWarmup,
        });
      }
    }

    const priorSets = allHistoricalSets
      .filter((s) => s.sessionId !== activeSessionId)
      .map((s) => ({
        exerciseId: s.exerciseId ?? '',
        weightKg: s.weightKg,
        reps: s.reps,
        durationSec: s.durationSec,
        isWarmup: s.isWarmup,
        setType: s.setType,
      }));

    const startMs = activeSessionStartedAt ? Date.parse(activeSessionStartedAt) : Number.NaN;
    const lastSetMs = getLastCompletedSetTimestampMs(workingCardsCopy);
    const endMs =
      lastSetMs && Number.isFinite(startMs) && lastSetMs >= startMs
        ? lastSetMs
        : options?.endAtLastCompletedSet && lastSetMs
          ? lastSetMs
          : Date.now();
    const measuredDurationSec = Number.isFinite(startMs)
      ? Math.max(60, Math.floor((endMs - startMs) / 1000))
      : Math.max(60, elapsedSessionSec);

    const summary = summarizeWorkoutSessionAndPrs({
      sessionSets: completedSetInputs,
      priorHistoricalSets: priorSets,
      durationSec: measuredDurationSec,
      unit: weightUnit,
    });

    const notesMeta: SessionNotesMetaV2 = {
      v: 2,
      warmupSetIds,
      setMetaBySetId,
      exerciseNotes,
    };

    const sessName = activeSessionName ?? 'Workout';
    const explicitCompletedIso = lastSetMs ? new Date(endMs).toISOString() : undefined;
    if (user?.id) {
      await completeWorkoutSessionOffline(
        user.id,
        activeSessionId,
        JSON.stringify(notesMeta),
        explicitCompletedIso,
      );
    } else {
      setActiveSessionId(null);
    }

    skipRestTimer();
    setFinishedSessionName(sessName);
    setFinishedCardsSnapshot(workingCardsCopy);
    setFinishedSummary(summary);
    setDraftCards([]);
    setSummaryModalOpen(true);
  };

  const handleUndo = async () => {
    if (!undoBanner || (!activeSessionId && undoBanner.kind !== 'past_session')) {
      setUndoBanner(null);
      return;
    }
    if (undoBanner.kind === 'set_row' && activeSessionId) {
      if (user?.id && undoBanner.persistedSetId) {
        await restoreDeletedRecordOffline('set_logs', user.id, undoBanner.persistedSetId);
      }
      const next = draftCards.map((c) =>
        c.exerciseId === undoBanner.exerciseId ? { ...c, sets: [...c.sets, undoBanner.row] } : c,
      );
      persistDraft(activeSessionId, next);
    } else if (undoBanner.kind === 'exercise_card' && activeSessionId) {
      persistDraft(activeSessionId, [...draftCards, undoBanner.card]);
    } else if (undoBanner.kind === 'past_session' && user?.id) {
      await restoreDeletedRecordOffline('workout_sessions', user.id, undoBanner.sessionId);
      for (const sId of undoBanner.setIds) {
        await restoreDeletedRecordOffline('set_logs', user.id, sId);
      }
    }
    setUndoBanner(null);
  };

  const lastSuggestedSession = findLastCompletedSessionForType(nextSuggestion.suggestedType);
  const lastAnyCompletedSession =
    recentSessions.find(
      (s) => Boolean(s.completedAt) && allHistoricalSets.some((st) => st.sessionId === s.id),
    ) ?? null;

  const formatFriendlyWorkoutDate = (iso: string): string => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    const dKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (dKey === todayKey) return 'Today';
    const yest = new Date(now.getTime() - 86_400_000);
    if (dKey === `${yest.getFullYear()}-${yest.getMonth()}-${yest.getDate()}`) return 'Yesterday';
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}`;
  };

  const selectedDateKey = useTodayStore((s) => s.selectedDateKey);
  const dailyCheckins = useTodayStore((s) => s.dailyCheckins);
  const todayLocalKey = getLocalDayString();
  const todayDailyCheckin = dailyCheckins.find((c) => c.local_date === todayLocalKey) ?? null;
  const isViewingPastDay = selectedDateKey !== todayLocalKey;
  const selectedDaySessions = recentSessions.filter(
    (s) => Boolean(s.completedAt) && getLocalDayString(new Date(s.startedAt)) === selectedDateKey,
  );
  const selectedDayCardio = cardioLogs.filter((c) => c.day === selectedDateKey);

  return (
    <Screen>
      {/* Stitch 05_train_active_workout.html: Athletic Hero Banner + Floating Pills */}
      <View
        style={{
          height: 180,
          borderRadius: radius.xl,
          overflow: 'hidden',
          position: 'relative',
          borderWidth: 1,
          borderColor: colors.glassBorder,
        }}
      >
        <Image source={workoutHeroImg} resizeMode="cover" style={StyleSheet.absoluteFill} />
        <LinearGradient
          colors={['rgba(6,8,14,0.25)', 'rgba(3,25,91,0.45)', colors.bgStart]}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            right: 12,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 5,
              borderRadius: radius.pill,
              backgroundColor: 'rgba(25,81,252,0.45)',
              borderWidth: 1,
              borderColor: 'rgba(203,233,253,0.35)',
            }}
          >
            <Text style={[typography.labelSm, { color: colors.sapphireIce, fontWeight: '700' }]}>
              {isLiveSession ? 'Active Session' : 'Strength Training'}
            </Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Toggle light or dark theme"
            onPress={() => setThemeMode(isDark ? 'light' : 'dark')}
            style={{
              width: 36,
              height: 36,
              borderRadius: radius.pill,
              backgroundColor: 'rgba(6,8,14,0.55)',
              borderWidth: 1,
              borderColor: 'rgba(203,233,253,0.28)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isDark ? (
              <Sun color={colors.sapphireIce} size={16} />
            ) : (
              <Moon color={colors.sapphireIce} size={16} />
            )}
          </TouchableOpacity>
        </View>
        <View style={{ position: 'absolute', bottom: 14, left: 16, right: 16 }}>
          <View style={styles.topBar}>
            <View style={{ flex: 1, minWidth: 120 }}>
              <Text style={[typography.headlineMd, { color: colors.sapphireIce }]}>Train</Text>
              {isLiveSession && (
                <Text style={[typography.bodySm, { color: colors.sapphireIce }]} numberOfLines={1}>
                  {activeSessionName ?? 'Active Session'}
                </Text>
              )}
            </View>
            <SyncStatusPill compact />
          </View>
        </View>
      </View>

      <DayHistoryStrip />

      {todayDailyCheckin &&
        !todayDailyCheckin.skipped &&
        todayDailyCheckin.training_volume_reduction_percent > 0 &&
        todayDailyCheckin.training_adjustment_reason && (
          <GlassCard tier="blur" style={styles.sectionCard}>
            <Text style={[typography.labelMd, { color: colors.primary, fontWeight: '700' }]}>
              Today&apos;s check-in ({todayDailyCheckin.training_volume_reduction_percent}% lighter)
            </Text>
            <Text style={[typography.bodySm, { color: colors.textPrimary }]}>
              {todayDailyCheckin.training_adjustment_reason}
            </Text>
          </GlassCard>
        )}

      {isViewingPastDay && (
        <GlassCard tier="blur" style={styles.sectionCard}>
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
            Workouts on {formatFriendlyDayBanner(selectedDateKey)} ({selectedDaySessions.length})
          </Text>
          {selectedDaySessions.length === 0 && selectedDayCardio.length === 0 ? (
            <Text style={[typography.bodySm, { color: colors.outline }]}>
              No workouts logged on this date.
            </Text>
          ) : (
            selectedDaySessions.map((sess) => (
              <Text key={sess.id} style={[typography.bodySm, { color: colors.textPrimary }]}>
                • {sess.name}
              </Text>
            ))
          )}
        </GlassCard>
      )}

      {undoBanner && (
        <UndoToastBanner
          message={undoBanner.label}
          onUndo={() => void handleUndo()}
          onDismiss={() => setUndoBanner(null)}
        />
      )}

      {isLiveSession ? (
        /* ================= ACTIVE WORKOUT VIEW ================= */
        <View style={styles.stack}>
          <GlassCard tier="blur" style={styles.activeHeaderCard}>
            {/* Stitch 05_train_active_workout.html sheet handle */}
            <View style={{ alignItems: 'center', marginBottom: 8 }}>
              <View
                accessibilityElementsHidden
                style={{
                  width: 40,
                  height: 4,
                  borderRadius: 999,
                  backgroundColor: colors.glassBorderHighlight,
                }}
              />
            </View>
            <View style={styles.activeHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
                  {activeSessionName ?? 'Active Workout'}
                </Text>
                {loggingMode === 'live' ? (
                  <View style={styles.timerBadgeRow}>
                    <Clock color={colors.primary} size={20} />
                    <Text
                      accessibilityLabel="Active workout elapsed timer"
                      style={[
                        typography.bodySm,
                        styles.tabular,
                        { color: colors.primary, fontWeight: '700' },
                      ]}
                    >
                      {formatClockMmSs(elapsedSessionSec)}
                    </Text>
                  </View>
                ) : (
                  <Text style={[typography.bodySm, { color: colors.outline }]}>
                    Finished workout log
                  </Text>
                )}
              </View>
              <TouchableOpacity
                onPress={() => void handleDiscardActiveSession()}
                accessibilityRole="button"
                accessibilityLabel="Discard active workout"
                style={[
                  styles.secondaryRepeatBtn,
                  {
                    borderColor: colors.error,
                    backgroundColor: colors.errorSubtleBg,
                    borderRadius: radius.pill,
                    minHeight: 48,
                  },
                ]}
              >
                <Trash2 color={colors.error} size={20} />
                <Text style={[typography.labelMd, { color: colors.error, fontWeight: '700' }]}>
                  Discard
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => void handleFinishSession()}
                accessibilityRole="button"
                accessibilityLabel="Finish workout session"
                style={[
                  styles.finishBtn,
                  { backgroundColor: colors.primary, borderRadius: radius.pill },
                ]}
              >
                <CheckCircle2 color={colors.onPrimary} size={20} />
                <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}>
                  Finish
                </Text>
              </TouchableOpacity>
            </View>

            {/* Stitch 05_train_active_workout.html: 4 Glass Stat Pills + Radial Tick Gauge */}
            {(() => {
              const totalSets = draftCards.reduce((sum, c) => sum + c.sets.length, 0);
              const doneSets = draftCards.reduce(
                (sum, c) => sum + c.sets.filter((s) => s.completed).length,
                0,
              );
              const progressPct = totalSets > 0 ? Math.round((doneSets / totalSets) * 100) : 0;
              const estMin = Math.max(1, Math.round(elapsedSessionSec / 60));
              const statItems = [
                { value: `${estMin}m`, label: 'Time' },
                { value: `${draftCards.length}`, label: 'Moves' },
                { value: `${doneSets}/${totalSets}`, label: 'Sets' },
                ...(hideCalorieMetrics
                  ? []
                  : [{ value: `~${Math.round(doneSets * 6)}`, label: 'Kcal est.' }]),
              ];
              return (
                <View style={{ marginTop: 14, gap: 12 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {statItems.map((stat) => (
                      <GlassSurface
                        key={stat.label}
                        tier="translucent"
                        radius={radius.lg}
                        style={{ flex: 1 }}
                        contentStyle={{
                          alignItems: 'center',
                          paddingVertical: 10,
                          paddingHorizontal: 4,
                        }}
                      >
                        <Text
                          style={[
                            typography.titleMd,
                            styles.tabular,
                            {
                              color:
                                stat.label === 'Kcal est.'
                                  ? colors.sapphireIce
                                  : colors.textPrimary,
                            },
                          ]}
                        >
                          {stat.value}
                        </Text>
                        <Text style={[typography.labelSm, { color: colors.outline }]}>
                          {stat.label}
                        </Text>
                      </GlassSurface>
                    ))}
                  </View>
                  {totalSets > 0 && (
                    <View style={{ alignItems: 'center' }}>
                      <TickProgressGauge percent={progressPct} label="Progress" />
                    </View>
                  )}
                </View>
              );
            })()}
          </GlassCard>

          {/* Sticky Timestamp-Backed Rest Timer Bar */}
          {loggingMode === 'live' && activeRestTimer && restRemainingSec > 0 && (
            <GlassCard style={[styles.restBar, { borderColor: colors.primary }]}>
              <View style={styles.restBarLeft}>
                <Timer color={colors.primary} size={20} />
                <View>
                  <Text style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}>
                    Rest {formatClockMmSs(restRemainingSec)}
                  </Text>
                  <Text style={[typography.labelSm, { color: colors.outline }]} numberOfLines={1}>
                    {activeRestTimer.exerciseName}
                  </Text>
                </View>
              </View>
              <View style={styles.restActions}>
                <TouchableOpacity
                  onPress={() => adjustRestTimer(-15)}
                  accessibilityRole="button"
                  accessibilityLabel="Subtract 15 seconds rest"
                  style={[
                    styles.restAdjustBtn,
                    { borderColor: colors.outlineVariant, borderRadius: radius.pill },
                  ]}
                >
                  <Text style={[typography.labelSm, { color: colors.textPrimary }]}>-15s</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => adjustRestTimer(15)}
                  accessibilityRole="button"
                  accessibilityLabel="Add 15 seconds rest"
                  style={[
                    styles.restAdjustBtn,
                    { borderColor: colors.outlineVariant, borderRadius: radius.pill },
                  ]}
                >
                  <Text style={[typography.labelSm, { color: colors.textPrimary }]}>+15s</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={skipRestTimer}
                  accessibilityRole="button"
                  accessibilityLabel="Skip rest timer"
                  style={[
                    styles.restAdjustBtn,
                    { borderColor: colors.primary, borderRadius: radius.pill },
                  ]}
                >
                  <Text style={[typography.labelSm, { color: colors.primary, fontWeight: '700' }]}>
                    Skip
                  </Text>
                </TouchableOpacity>
              </View>
            </GlassCard>
          )}

          {/* Optional First-Time Rest-End Alert Prompt (Non-Blocking) */}
          {restAlertOptInVisible && (
            <GlassCard style={[styles.restPromptBar, { borderColor: colors.outlineVariant }]}>
              <Text
                style={[
                  typography.bodySm,
                  { color: colors.textPrimary, flex: 1, fontWeight: '600' },
                ]}
              >
                Get an alert when rest ends?
              </Text>
              <View style={styles.restPromptActions}>
                <TouchableOpacity
                  onPress={() => {
                    setRestAlertOptInVisible(false);
                    void (async () => {
                      const granted = await requestRestNotificationPermission();
                      if (granted && activeRestTimer) {
                        await scheduleRestEndNotificationIfPermitted(
                          activeRestTimer.endsAtMs,
                          activeRestTimer.exerciseName,
                        );
                      }
                    })();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Enable rest end notifications"
                  style={[
                    styles.restPromptBtn,
                    { backgroundColor: colors.primary, borderRadius: radius.pill },
                  ]}
                >
                  <Text
                    style={[typography.labelSm, { color: colors.onPrimary, fontWeight: '700' }]}
                  >
                    Enable
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setRestAlertOptInVisible(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Dismiss rest end alert prompt"
                  style={[
                    styles.restPromptBtn,
                    {
                      borderColor: colors.outlineVariant,
                      borderWidth: 1,
                      borderRadius: radius.pill,
                    },
                  ]}
                >
                  <Text style={[typography.labelSm, { color: colors.outline }]}>Not now</Text>
                </TouchableOpacity>
              </View>
            </GlassCard>
          )}

          {draftCards.length === 0 ? (
            <GlassCard tier="blur" style={styles.emptyWorkoutCard}>
              <Dumbbell color={colors.primary} size={24} />
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                No exercises added yet
              </Text>
              <Text style={[typography.bodySm, { color: colors.outline, textAlign: 'center' }]}>
                Tap Add Exercise below to pick movements for {activeSessionName ?? 'this workout'}.
              </Text>
            </GlassCard>
          ) : (
            draftCards.map((card) => {
              const exMeta = getCuratedExerciseById(card.exerciseId, customExercises);
              const prevSets = lastSessionSetsForExercise(card.exerciseId);
              const targetHint = nextTarget(
                card.exerciseId,
                historicalByExercise.get(card.exerciseId) ?? [],
                exMeta?.mechanic === 'compound' ? { min: 6, max: 10 } : { min: 10, max: 15 },
                9.0,
              );
              const showTryHint =
                card.setType === 'weighted' &&
                prevSets.length > 0 &&
                targetHint.suggestedWeightKg > (prevSets[0]?.weightKg ?? 0);

              return (
                <ActiveExerciseCard
                  key={card.exerciseId}
                  card={card}
                  weightUnit={weightUnit}
                  previousSets={prevSets}
                  progressionHintKg={showTryHint ? targetHint.suggestedWeightKg : null}
                  progressionReason={targetHint.reason}
                  onChangeSetType={(exId, nextType) => {
                    if (!activeSessionId) return;
                    persistDraft(
                      activeSessionId,
                      draftCards.map((c) =>
                        c.exerciseId === exId
                          ? {
                              ...c,
                              setType: nextType,
                              sets: c.sets.map((s) => ({
                                ...s,
                                weightKg:
                                  nextType === 'assisted' && s.weightKg > 0
                                    ? -s.weightKg
                                    : nextType === 'bodyweight' || nextType === 'timed'
                                      ? 0
                                      : s.weightKg < 0
                                        ? Math.abs(s.weightKg)
                                        : s.weightKg,
                              })),
                            }
                          : c,
                      ),
                    );
                  }}
                  onChangeNote={(exId, note) => {
                    if (!activeSessionId) return;
                    persistDraft(
                      activeSessionId,
                      draftCards.map((c) => (c.exerciseId === exId ? { ...c, note } : c)),
                    );
                  }}
                  onApplyProgression={(exId, targetKg) => {
                    if (!activeSessionId) return;
                    persistDraft(
                      activeSessionId,
                      draftCards.map((c) =>
                        c.exerciseId !== exId
                          ? c
                          : {
                              ...c,
                              sets: c.sets.map((s) =>
                                s.completed || s.isWarmup ? s : { ...s, weightKg: targetKg },
                              ),
                            },
                      ),
                    );
                  }}
                  onUpdateSetRow={handleUpdateSetRow}
                  onToggleCompleteSet={(exId, setId) => void handleToggleCompleteSet(exId, setId)}
                  onAddSet={handleAddSetRow}
                  onDeleteSet={handleDeleteSetRow}
                  onRemoveExercise={handleRemoveExerciseCard}
                  onSameAsLastTime={(exId) => void handleSameAsLastTime(exId)}
                  onQuickLog={handleOpenQuickLog}
                  onCompleteAll={(exId) => void handleCompleteAllSets(exId)}
                />
              );
            })
          )}

          {/* Add Exercise CTA -> opens ONLY search bar in ExercisePickerModal */}
          <TouchableOpacity
            onPress={() => {
              setAddedInPickerCount(0);
              setPickerOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Add exercise"
            style={[
              styles.addExerciseBtn,
              {
                borderColor: colors.primary,
                backgroundColor: colors.overlayPill,
                borderRadius: radius.pill,
              },
            ]}
          >
            <Plus color={colors.primary} size={18} />
            <Text style={[typography.titleMd, { color: colors.primary, fontWeight: '800' }]}>
              Add Exercise
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        /* ================= START & HISTORY VIEW ================= */
        <View style={styles.stack}>
          {/* Suggested Workout + Stitch Progress Dial + 1-Tap Repeat / Preset Starters */}
          <GlassCard tier="blur" style={styles.starterCard}>
            {/* Always-visible Stitch radial tick-mark progress dial (weekly workout goal) */}
            {(() => {
              const targetPerWeek = Math.max(1, Math.round(profile?.training_days_per_week ?? 3));
              const weekAgoMs = Date.now() - 6 * 86_400_000;
              const workoutsThisWeek = recentSessions.filter((s) => {
                if (!s.completedAt) return false;
                const ts = Date.parse(s.startedAt);
                return Number.isFinite(ts) && ts >= weekAgoMs;
              }).length;
              const weeklyPct = Math.min(100, Math.round((workoutsThisWeek / targetPerWeek) * 100));
              return (
                <View style={{ alignItems: 'center', marginBottom: 12, gap: 6 }}>
                  <TickProgressGauge percent={weeklyPct} label="Weekly goal" />
                  <Text style={[typography.labelSm, styles.tabular, { color: colors.outline }]}>
                    {workoutsThisWeek} of {targetPerWeek} workouts in the last 7 days
                  </Text>
                </View>
              );
            })()}
            <View style={styles.suggestionRow}>
              <View style={{ flex: 1 }}>
                <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                  Today: {nextSuggestion.suggestedType} Day
                </Text>
                <Text style={[typography.bodySm, { color: colors.outline }]}>
                  {nextSuggestion.reason}
                </Text>
                {todayDailyCheckin?.training_adjustment_reason &&
                  todayDailyCheckin.training_volume_reduction_percent > 0 && (
                    <Text
                      style={[
                        typography.labelSm,
                        { color: colors.primary, marginTop: 4, fontWeight: '700' },
                      ]}
                    >
                      Today&apos;s note: {todayDailyCheckin.training_adjustment_reason}
                    </Text>
                  )}
              </View>
              <TouchableOpacity
                onPress={() => setSplitPickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Change training split"
                style={[
                  styles.changeSplitBtn,
                  { borderColor: colors.outlineVariant, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelSm, { color: colors.primary, fontWeight: '700' }]}>
                  Change split
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.ctaRow}>
              {lastSuggestedSession ? (
                <TouchableOpacity
                  onPress={() =>
                    void handleRepeatSession(
                      lastSuggestedSession,
                      `${nextSuggestion.suggestedType} Day`,
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Repeat last ${nextSuggestion.suggestedType}`}
                  style={[
                    styles.primaryStartBtn,
                    { backgroundColor: colors.primary, borderRadius: radius.pill },
                  ]}
                >
                  <Play color={colors.onPrimary} size={16} />
                  <Text
                    style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}
                  >
                    Repeat last {nextSuggestion.suggestedType}
                  </Text>
                </TouchableOpacity>
              ) : (
                <>
                  <TouchableOpacity
                    onPress={() => void handleStartBlankOrPreset(nextSuggestion.suggestedType)}
                    accessibilityRole="button"
                    accessibilityLabel={`Start suggested ${nextSuggestion.suggestedType}`}
                    style={[
                      styles.primaryStartBtn,
                      { backgroundColor: colors.primary, borderRadius: radius.pill },
                    ]}
                  >
                    <Play color={colors.onPrimary} size={20} />
                    <Text
                      style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}
                    >
                      Start {nextSuggestion.suggestedType} Day
                    </Text>
                  </TouchableOpacity>
                  {lastAnyCompletedSession && (
                    <TouchableOpacity
                      onPress={() => void handleRepeatSession(lastAnyCompletedSession)}
                      accessibilityRole="button"
                      accessibilityLabel={`Repeat last ${lastAnyCompletedSession.name.replace(/\s+Day$/i, '')}`}
                      style={[
                        styles.secondaryRepeatBtn,
                        {
                          alignSelf: 'stretch',
                          borderColor: colors.outlineVariant,
                          backgroundColor: colors.surfaceContainer,
                          borderRadius: radius.pill,
                        },
                      ]}
                    >
                      <Copy color={colors.primary} size={20} />
                      <Text
                        style={[typography.labelMd, { color: colors.primary, fontWeight: '700' }]}
                      >
                        Repeat last {lastAnyCompletedSession.name.replace(/\s+Day$/i, '')}
                      </Text>
                    </TouchableOpacity>
                  )}
                </>
              )}
              <TouchableOpacity
                onPress={() =>
                  void handleStartBlankOrPreset(nextSuggestion.suggestedType, 'finished')
                }
                accessibilityRole="button"
                accessibilityLabel="Log a finished workout"
                style={[
                  styles.secondaryRepeatBtn,
                  {
                    alignSelf: 'stretch',
                    borderColor: colors.outlineVariant,
                    backgroundColor: colors.surfaceContainer,
                    borderRadius: radius.pill,
                  },
                ]}
              >
                <Text
                  style={[typography.labelMd, { color: colors.textPrimary, fontWeight: '700' }]}
                >
                  Log a finished workout
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.presetsSection}>
              <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                Or choose a workout
              </Text>
              <View style={styles.presetsRow}>
                {PRIMARY_WORKOUT_CHIPS.map((preset) => {
                  const isSuggested = preset === nextSuggestion.suggestedType;
                  return (
                    <TouchableOpacity
                      key={preset}
                      onPress={() => {
                        if (preset === 'Bro Split') {
                          setMoreWorkoutsMode('bro');
                          setMoreWorkoutsOpen(true);
                        } else {
                          void handleStartBlankOrPreset(preset);
                        }
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={
                        preset === 'Bro Split'
                          ? 'Choose Bro Split workout'
                          : `Start ${preset} workout`
                      }
                      style={[
                        styles.presetChip,
                        {
                          borderRadius: radius.pill,
                          borderColor: isSuggested ? colors.primary : colors.outlineVariant,
                          backgroundColor: isSuggested
                            ? colors.overlayPill
                            : colors.surfaceContainer,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.labelLg,
                          {
                            color: isSuggested ? colors.primary : colors.textPrimary,
                            fontWeight: isSuggested ? '800' : '600',
                          },
                        ]}
                      >
                        {preset}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  onPress={() => {
                    setMoreWorkoutsMode('all');
                    setMoreWorkoutsOpen(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="More workout types"
                  style={[
                    styles.presetChip,
                    {
                      borderRadius: radius.pill,
                      borderColor: colors.outlineVariant,
                      backgroundColor: colors.surfaceContainer,
                    },
                  ]}
                >
                  <Text style={[typography.labelLg, { color: colors.primary, fontWeight: '700' }]}>
                    More...
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </GlassCard>

          {/* My Routines */}
          {routines.length > 0 && (
            <GlassCard tier="blur" style={styles.sectionCard}>
              <View style={styles.sectionTitleRow}>
                <Bookmark color={colors.primary} size={20} />
                <Text style={[typography.titleMd, { color: colors.textPrimary }]}>My Routines</Text>
              </View>
              {routines.map((routine) => (
                <View
                  key={routine.id}
                  style={[
                    styles.historyRow,
                    { borderColor: colors.outlineVariant, borderRadius: radius.md },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[typography.bodyMd, { color: colors.textPrimary, fontWeight: '700' }]}
                    >
                      {routine.name}
                    </Text>
                    <Text style={[typography.labelSm, { color: colors.outline }]}>
                      {routine.exercises.length} exercises
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => void handleStartRoutine(routine)}
                    accessibilityRole="button"
                    accessibilityLabel={`Start routine ${routine.name}`}
                    style={[
                      styles.smallCta,
                      { backgroundColor: colors.primary, borderRadius: radius.pill },
                    ]}
                  >
                    <Text
                      style={[typography.labelSm, { color: colors.onPrimary, fontWeight: '800' }]}
                    >
                      Start
                    </Text>
                  </TouchableOpacity>
                </View>
              ))}
            </GlassCard>
          )}

          {/* Cardio & Activities (4-Tier Burn Hierarchy, Never Added To Eating Budget) */}
          {(() => {
            const activeMeta =
              ACTIVITY_COMPENDIUM_TABLE[cardioType] ?? ACTIVITY_COMPENDIUM_TABLE.other;
            const liveCardioEstimate = estimateActivityCaloriesBurned({
              activityType: cardioType,
              durationMinutes: Math.max(1, Number.parseInt(cardioDuration, 10) || 20),
              weightKg: currentUserWeightKg,
              distanceKm: activeMeta.hasDistance ? Number.parseFloat(cardioDistance) || null : null,
              intensity: cardioIntensity,
              measuredActiveCalories: measuredActiveKcal,
            });
            return (
              <GlassCard tier="blur" style={styles.sectionCard}>
                <View style={styles.sectionTitleRow}>
                  <Activity color={colors.primary} size={20} />
                  <Text style={[typography.titleMd, { color: colors.textPrimary, flex: 1 }]}>
                    Cardio & Activities
                  </Text>
                  <TouchableOpacity
                    onPress={() => setCardioPickerOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Browse all cardio activities"
                    style={[
                      styles.changeSplitBtn,
                      {
                        borderColor: colors.outlineVariant,
                        borderRadius: radius.pill,
                      },
                    ]}
                  >
                    <Text
                      style={[typography.labelSm, { color: colors.primary, fontWeight: '700' }]}
                    >
                      All activities
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.presetsRow}>
                  {(QUICK_CARDIO_CHIPS.includes(cardioType)
                    ? QUICK_CARDIO_CHIPS
                    : [cardioType, ...QUICK_CARDIO_CHIPS.slice(0, 5)]
                  ).map((id) => {
                    const entry = ACTIVITY_COMPENDIUM_TABLE[id] ?? ACTIVITY_COMPENDIUM_TABLE.other;
                    const active = cardioType === id;
                    return (
                      <TouchableOpacity
                        key={id}
                        onPress={() => setCardioType(id)}
                        style={[
                          styles.presetChip,
                          {
                            borderRadius: radius.pill,
                            borderColor: active ? colors.primary : colors.outlineVariant,
                            backgroundColor: active ? colors.primary : colors.surfaceContainer,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.labelSm,
                            { color: active ? colors.onPrimary : colors.textPrimary },
                          ]}
                        >
                          {entry.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.presetsRow}>
                  {INTENSITY_OPTIONS.map((opt) => {
                    const active = cardioIntensity === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => setCardioIntensity(opt.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Intensity ${opt.label}`}
                        style={[
                          styles.presetChip,
                          {
                            borderRadius: radius.pill,
                            borderColor: active ? colors.primary : colors.outlineVariant,
                            backgroundColor: active
                              ? colors.primaryContainer
                              : colors.surfaceContainer,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.labelSm,
                            {
                              color: active ? colors.onPrimaryContainer : colors.textSecondary,
                              fontWeight: active ? '700' : '500',
                            },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.cardioInputs}>
                  <View style={styles.cardioFieldWrap}>
                    <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                      Duration (min)
                    </Text>
                    <TextInput
                      value={cardioDuration}
                      onChangeText={setCardioDuration}
                      keyboardType="number-pad"
                      placeholder="30"
                      placeholderTextColor={colors.outline}
                      accessibilityLabel="Cardio duration minutes"
                      style={[
                        styles.cardioInput,
                        { color: colors.textPrimary, borderColor: colors.outlineVariant },
                      ]}
                    />
                  </View>
                  {activeMeta.hasDistance && (
                    <View style={styles.cardioFieldWrap}>
                      <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                        Distance (km)
                      </Text>
                      <TextInput
                        value={cardioDistance}
                        onChangeText={setCardioDistance}
                        keyboardType="decimal-pad"
                        placeholder="5"
                        placeholderTextColor={colors.outline}
                        accessibilityLabel="Cardio distance km"
                        style={[
                          styles.cardioInput,
                          { color: colors.textPrimary, borderColor: colors.outlineVariant },
                        ]}
                      />
                    </View>
                  )}
                  <TouchableOpacity
                    onPress={() => {
                      if (!user?.id) return;
                      void logCardioOffline({
                        userId: user.id,
                        activityType: cardioType,
                        durationMinutes: Math.max(1, Number.parseInt(cardioDuration, 10) || 20),
                        distanceKm: activeMeta.hasDistance
                          ? Number.parseFloat(cardioDistance) || null
                          : null,
                        weightKg: currentUserWeightKg,
                        intensity: cardioIntensity,
                        measuredActiveCalories: measuredActiveKcal,
                      });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Log cardio activity"
                    style={[
                      styles.logCardioBtn,
                      { backgroundColor: colors.primary, borderRadius: radius.pill },
                    ]}
                  >
                    <Text
                      style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}
                    >
                      Log activity
                    </Text>
                  </TouchableOpacity>
                </View>

                {!hideCalorieMetrics && (
                  <View style={{ gap: 6 }}>
                    <Text
                      style={[typography.labelMd, { color: colors.textPrimary, fontWeight: '700' }]}
                    >
                      Active burn: {liveCardioEstimate.rangeLabel} (above resting)
                    </Text>
                    <Text style={[typography.labelSm, { color: colors.outline }]}>
                      Source: {liveCardioEstimate.sourceLabel} · not added to food budget
                    </Text>
                    <TouchableOpacity
                      onPress={() =>
                        setMethodModalEstimate({
                          estimate: liveCardioEstimate,
                          label: activeMeta.label,
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel="How is this calculated?"
                      style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' }}
                    >
                      <Text
                        style={[typography.labelSm, { color: colors.primary, fontWeight: '700' }]}
                      >
                        How is this calculated?
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {cardioLogs.slice(0, 3).map((c) => {
                  const entryLabel =
                    ACTIVITY_COMPENDIUM_TABLE[c.activityType]?.label ?? c.activityType;
                  return (
                    <View key={c.id} style={styles.cardioLogItem}>
                      <Text style={[typography.bodySm, { color: colors.textPrimary, flex: 1 }]}>
                        {entryLabel} · {c.durationMinutes} min
                        {c.distanceKm ? ` · ${c.distanceKm} km` : ''}
                        {!hideCalorieMetrics ? ` · ${c.rangeLabel}` : ''}
                      </Text>
                      <TouchableOpacity
                        onPress={() => user?.id && void deleteCardioLogOffline(user.id, c.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete cardio ${c.activityType}`}
                        style={styles.iconBtn48}
                      >
                        <Trash2 color={colors.outline} size={15} />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </GlassCard>
            );
          })()}

          {/* Workout History */}
          <GlassCard tier="blur" style={styles.sectionCard}>
            <View style={styles.sectionTitleRow}>
              <History color={colors.primary} size={20} />
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                Workout History
              </Text>
            </View>
            {recentSessions.length === 0 ? (
              <Text style={[typography.bodySm, { color: colors.outline }]}>
                No sessions yet. Start Push, Pull, Legs, or Empty above.
              </Text>
            ) : (
              recentSessions.map((sess) => {
                const sessSets = allHistoricalSets.filter((s) => s.sessionId === sess.id);
                const workingSets = sessSets.filter((s) => !s.isWarmup);
                const totalVolKg = workingSets.reduce(
                  (sum, s) => sum + Math.max(0, s.weightKg) * Math.max(0, s.reps),
                  0,
                );
                const displayVol =
                  weightUnit === 'lb'
                    ? `${Math.round(kgToDisplayWeight(totalVolKg, 'lb')).toLocaleString()} lb`
                    : `${Math.round(totalVolKg).toLocaleString()} kg`;
                const startMs = Date.parse(sess.startedAt);
                const endMs = sess.completedAt ? Date.parse(sess.completedAt) : startMs;
                const durMin =
                  Number.isFinite(startMs) && Number.isFinite(endMs)
                    ? Math.max(1, Math.round((endMs - startMs) / 60_000))
                    : null;
                const dateLabel = formatFriendlyWorkoutDate(sess.startedAt);
                return (
                  <View
                    key={sess.id}
                    style={[
                      styles.historyRow,
                      { borderColor: colors.outlineVariant, borderRadius: radius.md },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={[
                          typography.bodyMd,
                          { color: colors.textPrimary, fontWeight: '700' },
                        ]}
                      >
                        {sess.name}
                      </Text>
                      <Text style={[typography.labelSm, styles.tabular, { color: colors.outline }]}>
                        {dateLabel}
                        {durMin ? ` · ${durMin} min` : ''} · {displayVol} · {workingSets.length}{' '}
                        sets
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setHistoryMenuSession(sess)}
                      accessibilityRole="button"
                      accessibilityLabel={`Actions for ${sess.name}`}
                      style={styles.iconBtn48}
                    >
                      <MoreHorizontal color={colors.textPrimary} size={20} />
                    </TouchableOpacity>
                  </View>
                );
              })
            )}
          </GlassCard>
        </View>
      )}

      {/* Single Search Bar Modal for Adding Exercises */}
      <ExercisePickerModal
        visible={pickerOpen}
        sessionName={activeSessionName ?? 'Workout'}
        recentIds={recentExerciseIds}
        frequentCounts={frequentExerciseCounts}
        customExercises={customExercises}
        addedCount={addedInPickerCount}
        onAddExercise={handleAddExerciseToActive}
        onCreateCustomExercise={async (input) => {
          if (user?.id) return saveCustomExerciseOffline(user.id, input);
          return {
            id: makeLocalId('custom-ex'),
            name: input.name,
            displayName: input.name,
            aliases: [input.name.toLowerCase()],
            category: 'strength',
            primary_muscle: input.primary_muscle,
            secondary_muscles: [],
            equipment: input.equipment,
            instructions: [],
            defaultSetType: input.defaultSetType,
            variantGroupKey: `custom-${input.name.toLowerCase()}`,
            commonTier: true,
            isStretchOrCardio: false,
            isCustom: true,
          };
        }}
        onClose={() => setPickerOpen(false)}
      />

      {/* Finish Session Summary + PRs + Save Routine */}
      <WorkoutSummaryModal
        visible={summaryModalOpen}
        sessionName={finishedSessionName}
        weightUnit={weightUnit}
        summary={finishedSummary}
        userWeightKg={currentUserWeightKg}
        hideCalorieMetrics={hideCalorieMetrics}
        onExplainCalories={(est) =>
          setMethodModalEstimate({ estimate: est, label: finishedSessionName })
        }
        onSaveRoutine={async (rName) => {
          if (!user?.id) return;
          await saveWorkoutRoutineOffline(user.id, {
            name: rName,
            exercises: finishedCardsSnapshot.map((c) => ({
              exerciseId: c.exerciseId,
              exerciseName: c.exerciseName,
              setsCount: Math.max(1, c.sets.filter((s) => !s.isWarmup).length),
              defaultWeightKg: c.sets[0]?.weightKg ?? 40,
              defaultReps: c.sets[0]?.reps ?? 10,
              defaultDurationSec: c.sets[0]?.durationSec ?? 45,
              setType: c.setType,
            })),
          });
        }}
        onDone={() => {
          setSummaryModalOpen(false);
          setFinishedSummary(null);
        }}
      />

      <CardioActivityPickerModal
        visible={cardioPickerOpen}
        selectedActivity={cardioType}
        onSelect={(act) => setCardioType(act)}
        onClose={() => setCardioPickerOpen(false)}
      />

      <CalorieMethodModal
        visible={Boolean(methodModalEstimate)}
        estimate={methodModalEstimate?.estimate}
        activityLabel={methodModalEstimate?.label}
        onClose={() => setMethodModalEstimate(null)}
      />

      {/* Past Session Editor + Copy + Delete + Undo */}
      <PastSessionModal
        visible={Boolean(editingPastSession)}
        session={editingPastSession}
        sets={
          editingPastSession
            ? allHistoricalSets.filter((s) => s.sessionId === editingPastSession.id)
            : []
        }
        weightUnit={weightUnit}
        onRenameSession={async (sid, nextName) => {
          if (user?.id) await renameWorkoutSessionOffline(user.id, sid, nextName);
          setEditingPastSession((prev) => (prev ? { ...prev, name: nextName } : prev));
        }}
        onUpdateSet={async (setId, patch) => {
          if (user?.id) await updateWorkoutSetOffline(user.id, setId, patch);
        }}
        onCopySession={async (sess) => {
          setEditingPastSession(null);
          await handleRepeatSession(sess);
        }}
        onDeleteSession={async (sess) => {
          const setIds = allHistoricalSets
            .filter((s) => s.sessionId === sess.id && s.id)
            .map((s) => s.id!);
          if (user?.id) await deleteWorkoutSessionOffline(user.id, sess.id);
          setEditingPastSession(null);
          setUndoBanner({
            kind: 'past_session',
            label: `Deleted ${sess.name}`,
            sessionId: sess.id,
            setIds,
          });
        }}
        onClose={() => setEditingPastSession(null)}
      />

      {/* History Row "..." Action Sheet (Repeat, Edit, Delete with Undo) */}
      <Modal
        visible={historyMenuSession !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setHistoryMenuSession(null)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.modalBackdrop }]}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.xl,
              },
            ]}
          >
            <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
              {historyMenuSession?.name ?? 'Workout'}
            </Text>
            <TouchableOpacity
              onPress={() => {
                const sess = historyMenuSession;
                setHistoryMenuSession(null);
                if (sess) void handleRepeatSession(sess);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Repeat ${historyMenuSession?.name ?? 'workout'}`}
              style={[
                styles.menuActionBtn,
                { borderColor: colors.outlineVariant, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelLg, { color: colors.textPrimary, fontWeight: '700' }]}>
                Repeat
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                const sess = historyMenuSession;
                setHistoryMenuSession(null);
                if (sess) setEditingPastSession(sess);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${historyMenuSession?.name ?? 'workout'}`}
              style={[
                styles.menuActionBtn,
                { borderColor: colors.outlineVariant, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelLg, { color: colors.textPrimary, fontWeight: '700' }]}>
                Edit
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={async () => {
                const sess = historyMenuSession;
                setHistoryMenuSession(null);
                if (!sess) return;
                const setIds = allHistoricalSets
                  .filter((s) => s.sessionId === sess.id && s.id)
                  .map((s) => s.id!);
                if (user?.id) await deleteWorkoutSessionOffline(user.id, sess.id);
                setUndoBanner({
                  kind: 'past_session',
                  label: `Deleted ${sess.name}`,
                  sessionId: sess.id,
                  setIds,
                });
              }}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${historyMenuSession?.name ?? 'workout'}`}
              style={[
                styles.menuActionBtn,
                {
                  borderColor: colors.error,
                  backgroundColor: colors.errorSubtleBg,
                  borderRadius: radius.pill,
                },
              ]}
            >
              <Text style={[typography.labelLg, { color: colors.error, fontWeight: '700' }]}>
                Delete
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setHistoryMenuSession(null)}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              style={styles.menuCancelBtn}
            >
              <Text style={[typography.labelLg, { color: colors.outline }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Empty Finish Blocked Modal ("Nothing logged yet") */}
      <Modal
        visible={emptyFinishPromptOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setEmptyFinishPromptOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.modalBackdrop }]}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.xl,
              },
            ]}
          >
            <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
              Nothing logged yet
            </Text>
            <Text style={[typography.bodySm, { color: colors.outline }]}>
              Check off at least one working set before finishing, or discard this empty workout.
            </Text>
            <View style={styles.ctaRow}>
              <TouchableOpacity
                onPress={() => void handleDiscardActiveSession()}
                accessibilityRole="button"
                accessibilityLabel="Discard empty workout"
                style={[
                  styles.discardModalBtn,
                  {
                    flex: 1,
                    borderColor: colors.error,
                    backgroundColor: colors.errorSubtleBg,
                    borderRadius: radius.pill,
                  },
                ]}
              >
                <Text style={[typography.labelLg, { color: colors.error, fontWeight: '700' }]}>
                  Discard
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setEmptyFinishPromptOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Keep going with workout"
                style={[
                  styles.primaryStartBtn,
                  { backgroundColor: colors.primary, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}>
                  Keep going
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Quick Log Sheet (Sets / Reps / Weight once -> Log N sets) */}
      <Modal
        visible={quickLogExerciseId !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setQuickLogExerciseId(null)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.modalBackdrop }]}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.xl,
              },
            ]}
          >
            <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
              Quick log{' '}
              {draftCards.find((c) => c.exerciseId === quickLogExerciseId)?.exerciseName ?? ''}
            </Text>

            <View style={styles.quickStepperRow}>
              <Text style={[typography.labelLg, { color: colors.textSecondary, flex: 1 }]}>
                Sets
              </Text>
              <TouchableOpacity
                onPress={() => {
                  const next = Math.max(1, quickSetsCount - 1);
                  setQuickSetsCount(next);
                  setQuickPerSetKg((prev) => prev.slice(0, next));
                }}
                accessibilityRole="button"
                accessibilityLabel="Decrease quick log sets"
                style={[
                  styles.restAdjustBtn,
                  { borderColor: colors.outlineVariant, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.titleMd, { color: colors.textPrimary }]}>-</Text>
              </TouchableOpacity>
              <Text
                style={[
                  typography.titleLg,
                  styles.tabular,
                  { color: colors.textPrimary, minWidth: 32, textAlign: 'center' },
                ]}
              >
                {quickSetsCount}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  const next = Math.min(10, quickSetsCount + 1);
                  setQuickSetsCount(next);
                  setQuickPerSetKg((prev) => [...prev, quickWeightKg]);
                }}
                accessibilityRole="button"
                accessibilityLabel="Increase quick log sets"
                style={[
                  styles.restAdjustBtn,
                  { borderColor: colors.outlineVariant, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.titleMd, { color: colors.textPrimary }]}>+</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.quickStepperRow}>
              <Text style={[typography.labelLg, { color: colors.textSecondary, flex: 1 }]}>
                {draftCards.find((c) => c.exerciseId === quickLogExerciseId)?.setType === 'timed'
                  ? 'Seconds'
                  : 'Reps'}
              </Text>
              <TouchableOpacity
                onPress={() => setQuickReps((r) => Math.max(1, r - 1))}
                accessibilityRole="button"
                accessibilityLabel="Decrease quick log reps"
                style={[
                  styles.restAdjustBtn,
                  { borderColor: colors.outlineVariant, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.titleMd, { color: colors.textPrimary }]}>-</Text>
              </TouchableOpacity>
              <Text
                style={[
                  typography.titleLg,
                  styles.tabular,
                  { color: colors.textPrimary, minWidth: 32, textAlign: 'center' },
                ]}
              >
                {quickReps}
              </Text>
              <TouchableOpacity
                onPress={() => setQuickReps((r) => r + 1)}
                accessibilityRole="button"
                accessibilityLabel="Increase quick log reps"
                style={[
                  styles.restAdjustBtn,
                  { borderColor: colors.outlineVariant, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.titleMd, { color: colors.textPrimary }]}>+</Text>
              </TouchableOpacity>
            </View>

            {(() => {
              const qCard = draftCards.find((c) => c.exerciseId === quickLogExerciseId);
              if (!qCard || qCard.setType === 'bodyweight' || qCard.setType === 'timed')
                return null;
              const dispW = kgToDisplayWeight(quickWeightKg, weightUnit);
              return (
                <>
                  <View style={styles.quickStepperRow}>
                    <Text style={[typography.labelLg, { color: colors.textSecondary, flex: 1 }]}>
                      Weight ({weightUnit})
                    </Text>
                    <TouchableOpacity
                      onPress={() =>
                        setQuickWeightKg((w) => stepWeightKg(w, weightUnit, -1, qCard.setType))
                      }
                      accessibilityRole="button"
                      accessibilityLabel="Decrease quick log weight"
                      style={[
                        styles.restAdjustBtn,
                        { borderColor: colors.outlineVariant, borderRadius: radius.pill },
                      ]}
                    >
                      <Text style={[typography.titleMd, { color: colors.textPrimary }]}>-</Text>
                    </TouchableOpacity>
                    <Text
                      style={[
                        typography.titleLg,
                        styles.tabular,
                        { color: colors.textPrimary, minWidth: 48, textAlign: 'center' },
                      ]}
                    >
                      {dispW}
                    </Text>
                    <TouchableOpacity
                      onPress={() =>
                        setQuickWeightKg((w) => stepWeightKg(w, weightUnit, 1, qCard.setType))
                      }
                      accessibilityRole="button"
                      accessibilityLabel="Increase quick log weight"
                      style={[
                        styles.restAdjustBtn,
                        { borderColor: colors.outlineVariant, borderRadius: radius.pill },
                      ]}
                    >
                      <Text style={[typography.titleMd, { color: colors.textPrimary }]}>+</Text>
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      const next = !quickDiffWeights;
                      setQuickDiffWeights(next);
                      if (next) {
                        setQuickPerSetKg(
                          Array.from({ length: quickSetsCount }, () => quickWeightKg),
                        );
                      }
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Toggle different weight per set"
                    style={[
                      styles.menuActionBtn,
                      {
                        borderColor: quickDiffWeights ? colors.primary : colors.outlineVariant,
                        borderRadius: radius.pill,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.labelSm,
                        { color: quickDiffWeights ? colors.primary : colors.textSecondary },
                      ]}
                    >
                      {quickDiffWeights
                        ? 'Different weight per set: ON'
                        : 'Different weight per set'}
                    </Text>
                  </TouchableOpacity>
                </>
              );
            })()}

            <TouchableOpacity
              onPress={() => void handleConfirmQuickLog()}
              accessibilityRole="button"
              accessibilityLabel={`Log ${quickSetsCount} sets`}
              style={[
                styles.primaryStartBtn,
                { backgroundColor: colors.primary, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}>
                Log {quickSetsCount} sets
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setQuickLogExerciseId(null)}
              accessibilityRole="button"
              accessibilityLabel="Cancel quick log"
              style={styles.menuCancelBtn}
            >
              <Text style={[typography.labelLg, { color: colors.outline }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* More Workout Types / Bro Split Modal */}
      <Modal
        visible={moreWorkoutsOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setMoreWorkoutsOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.modalBackdrop }]}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.xl,
              },
            ]}
          >
            <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
              {moreWorkoutsMode === 'bro' ? 'Bro Split Workouts' : 'All Workout Types'}
            </Text>
            <View style={styles.presetsRow}>
              {(moreWorkoutsMode === 'bro' ? BRO_SPLIT_DAYS : MORE_WORKOUT_TYPES).map((preset) => (
                <TouchableOpacity
                  key={preset}
                  onPress={() => {
                    setMoreWorkoutsOpen(false);
                    void handleStartBlankOrPreset(preset);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Start ${preset} workout`}
                  style={[
                    styles.presetChip,
                    {
                      borderRadius: radius.pill,
                      borderColor: colors.outlineVariant,
                      backgroundColor: colors.surfaceContainer,
                    },
                  ]}
                >
                  <Text
                    style={[typography.labelLg, { color: colors.textPrimary, fontWeight: '600' }]}
                  >
                    {preset}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              onPress={() => setMoreWorkoutsOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close workout types"
              style={styles.menuCancelBtn}
            >
              <Text style={[typography.labelLg, { color: colors.outline }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Training Split Picker Modal */}
      <Modal
        visible={splitPickerOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setSplitPickerOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.modalBackdrop }]}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.xl,
              },
            ]}
          >
            <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
              Choose Training Split
            </Text>
            {(() => {
              const rec = recommendSplit(
                profile?.training_days_per_week ?? 4,
                profile?.session_minutes ?? 60,
                profile?.training_experience ?? 'intermediate',
                profile?.goal ?? 'maintenance',
              );
              return (
                <>
                  <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                    {rec.reason}
                  </Text>
                  {rec.options.map((opt) => {
                    const active = opt.id === splitId;
                    const isRec = opt.id === rec.recommended;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => {
                          useAuthStore.getState().updateProfile({ selected_split: opt.id });
                          setSplitPickerOpen(false);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Select split ${opt.label}`}
                        style={[
                          styles.menuActionBtn,
                          {
                            borderColor: active ? colors.primary : colors.outlineVariant,
                            backgroundColor: active ? colors.overlayPill : 'transparent',
                            borderRadius: radius.md,
                            alignItems: 'flex-start',
                            paddingVertical: 10,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.labelLg,
                            {
                              color: active ? colors.primary : colors.textPrimary,
                              fontWeight: '700',
                            },
                          ]}
                        >
                          {opt.label}
                          {isRec ? ' (Recommended)' : ''}
                        </Text>
                        <Text style={[typography.labelSm, { color: colors.outline }]}>
                          {opt.shortDesc}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </>
              );
            })()}
            <TouchableOpacity
              onPress={() => setSplitPickerOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close split picker"
              style={styles.menuCancelBtn}
            >
              <Text style={[typography.labelLg, { color: colors.outline }]}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Stale Session (>6h idle) Recovery Modal */}
      <Modal
        visible={stalePromptOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setStalePromptOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.modalBackdrop }]}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.xl,
              },
            ]}
          >
            <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
              Workout left open ({staleIdleHours}h idle)
            </Text>
            <Text style={[typography.bodySm, { color: colors.outline }]}>
              Resume where you left off, finish at your last completed set, or discard this session.
            </Text>
            <TouchableOpacity
              onPress={() => {
                staleHandledSessionRef.current = activeSessionId;
                setStalePromptOpen(false);
                if (activeSessionId) persistDraft(activeSessionId, draftCards);
              }}
              accessibilityRole="button"
              accessibilityLabel="Resume stale workout"
              style={[
                styles.primaryStartBtn,
                { backgroundColor: colors.primary, borderRadius: radius.pill, flex: 0 },
              ]}
            >
              <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}>
                Resume
              </Text>
            </TouchableOpacity>
            {draftCards.some((c) => c.sets.some((s) => s.completed && !s.isWarmup)) && (
              <TouchableOpacity
                onPress={() => void handleFinishSession({ endAtLastCompletedSet: true })}
                accessibilityRole="button"
                accessibilityLabel="Finish at last completed set"
                style={[
                  styles.secondaryRepeatBtn,
                  {
                    borderColor: colors.primary,
                    backgroundColor: colors.surfaceContainer,
                    borderRadius: radius.pill,
                  },
                ]}
              >
                <Text style={[typography.labelLg, { color: colors.primary, fontWeight: '700' }]}>
                  Finish at last completed set
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => void handleDiscardActiveSession()}
              accessibilityRole="button"
              accessibilityLabel="Discard stale workout"
              style={[
                styles.discardModalBtn,
                {
                  borderColor: colors.error,
                  backgroundColor: colors.errorSubtleBg,
                  borderRadius: radius.pill,
                },
              ]}
            >
              <Text style={[typography.labelLg, { color: colors.error, fontWeight: '700' }]}>
                Discard
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  discardModalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    minHeight: 48,
    gap: 8,
    paddingHorizontal: 14,
  },
  stack: { gap: 12 },
  tabular: { fontVariant: ['tabular-nums'] },
  activeHeaderCard: { padding: 14 },
  activeHeaderRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  timerBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  finishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    minHeight: 48,
    gap: 8,
  },
  restBar: {
    padding: 12,
    borderWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  restBarLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 140 },
  restActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  restPromptBar: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  restPromptActions: { flexDirection: 'row', gap: 12 },
  restPromptBtn: {
    paddingHorizontal: 14,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restAdjustBtn: {
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 48,
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWorkoutCard: { padding: 20, alignItems: 'center', gap: 8 },
  addExerciseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    minHeight: 52,
    gap: 8,
  },
  starterCard: { padding: 16, gap: 16 },
  suggestionRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ctaRow: { flexDirection: 'column', gap: 12 },
  primaryStartBtn: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    paddingHorizontal: 18,
    gap: 10,
  },
  secondaryRepeatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 18,
    borderWidth: 1,
    gap: 10,
  },
  presetsSection: { gap: 10 },
  presetsRow: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, columnGap: 12 },
  presetChip: {
    borderWidth: 1,
    paddingHorizontal: 16,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCard: { padding: 14, gap: 12 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 12,
  },
  smallCta: {
    paddingHorizontal: 16,
    minHeight: 48,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn48: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  cardioInputs: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 },
  cardioFieldWrap: { gap: 4 },
  cardioInput: {
    width: 88,
    borderWidth: 1,
    borderRadius: 10,
    minHeight: 48,
    textAlign: 'center',
    fontWeight: '700',
  },
  logCardioBtn: {
    flex: 1,
    minWidth: 120,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuActionBtn: {
    borderWidth: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  menuCancelBtn: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeSplitBtn: {
    borderWidth: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardioLogItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
