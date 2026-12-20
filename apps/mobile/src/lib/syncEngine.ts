import {
  computeRecipePerServing,
  computeRememberedFoodPortion,
  countPriorConsecutiveHighHungerDays,
  countRecentFlexDaysExcludingDate,
  estimateActivityCaloriesBurned,
  evaluateDailyCheckin,
  formatFoodTrustLabel,
  roundCalories,
  roundMacro,
  type ActivityIntensity,
  type CalorieMethodSource,
  type CardioActivityType,
  type DailyCheckinHistoryEntry,
  type DailyEnergyLevel,
  type DailyHungerLevel,
  type DailySleepQuality,
  type DailySorenessLevel,
  type Goal,
  type Sex,
  type WeightUnit,
  type WorkoutSetType,
} from '@calopace/engine';
import type { CookingState } from '@calopace/shared';
import type { FoodCatalogItem } from './catalog';
import type { CuratedExerciseItem } from './exerciseSearch';
import { supabase } from './supabase';
import {
  getDueQueueItems,
  getLocalDailyActivityByDay,
  getSyncMeta,
  getTotalPendingQueueCount,
  markQueueItemFailedWithBackoff,
  markQueueItemSyncedIfUnchanged,
  mergeRemoteRowLww,
  queryActiveActivitySnapshotBatch,
  queryActiveUserRows,
  queryAllUserRows,
  restoreSoftDeletedRowAndEnqueue,
  setSyncMeta,
  softDeleteLocalRowAndEnqueue,
  writeLocalRowAndEnqueue,
  writeLocalRowsAndEnqueue,
  type TableRowMap,
} from './localDb';
import {
  SYNC_TABLE_FLUSH_ORDER,
  formatTimeHhMm,
  generateUuid,
  getLocalDayString,
  getNextIsoTimestamp,
  mapDbMealTypeToUi,
  mapDbMethodToUi,
  mapUiMealSlotToDb,
  mapUiMethodToDb,
  type CustomMealIngredientSpec,
  type CustomMealPayload,
  type LocalCardioLogRow,
  type LocalCheckinRow,
  type LocalDailyActivityRow,
  type LocalDailyCheckinRow,
  type LocalCustomMealRow,
  type LocalFavoriteRow,
  type LocalFoodLogRow,
  type LocalSetLogRow,
  type LocalWaterLogRow,
  type LocalWeightLogRow,
  type LocalWorkoutSessionRow,
  type SyncTableName,
  type UiFoodMethod,
  type UiMealSlot,
} from './syncTypes';
import { useAuthStore } from '../stores/authStore';
import { useSyncStore } from '../stores/syncStore';
import {
  useTodayStore,
  type LoggedFoodItem,
  type RecentFoodQuickItem,
  type RememberedFoodPortion,
  type SavedMealSummary,
} from '../stores/todayStore';
import {
  useProgressStore,
  useWorkoutStore,
  type ActiveRestTimerState,
  type BodyMeasurementEntry,
  type PrivatePhotoEntry,
  type SavedWorkoutRoutine,
  type StepLogEntry,
  type WorkoutDraftExerciseCard,
} from '../stores/userActivityStores';

export interface SessionNotesMetaV2 {
  v: 2;
  note?: string;
  warmupSetIds?: string[];
  setMetaBySetId?: Record<
    string,
    { setType?: WorkoutSetType; durationSec?: number; distanceKm?: number; isWarmup?: boolean }
  >;
  exerciseNotes?: Record<string, string>;
}

export function parseSessionNotesMeta(raw: string | null | undefined): SessionNotesMetaV2 {
  if (!raw) return { v: 2 };
  try {
    const parsed = JSON.parse(raw) as Partial<SessionNotesMetaV2>;
    if (parsed && typeof parsed === 'object' && parsed.v === 2) {
      return {
        v: 2,
        note: parsed.note,
        warmupSetIds: Array.isArray(parsed.warmupSetIds) ? parsed.warmupSetIds : [],
        setMetaBySetId: parsed.setMetaBySetId ?? {},
        exerciseNotes: parsed.exerciseNotes ?? {},
      };
    }
  } catch {
    // Plain legacy text note
  }
  return { v: 2, note: raw };
}

export interface SyncFlushResult {
  syncedCount: number;
  failedCount: number;
  pendingCount: number;
  lastError: string | null;
}

const MAX_BACKOFF_MS = 60_000;
const BASE_BACKOFF_MS = 2_000;

let inFlightFlush: Promise<SyncFlushResult> | null = null;
let inFlightFlushUserId: string | null = null;

export function computeRetryDelayMs(attempts: number): number {
  const safeAttempts = Math.max(1, attempts);
  return Math.min(BASE_BACKOFF_MS * 2 ** (safeAttempts - 1), MAX_BACKOFF_MS);
}

export function isLikelyNetworkError(message: string | null | undefined): boolean {
  if (!message) return false;
  return /network|offline|fetch|timeout|econn|socket|abort/i.test(message);
}

function mapLocalFoodToUiItem(row: LocalFoodLogRow): LoggedFoodItem {
  return {
    id: row.id,
    foodId: row.food_id,
    name: row.food_name,
    serving: `${row.serving_unit} (${Math.round(row.serving_grams)}g)`,
    servingUnit: row.serving_unit,
    servingGrams: row.serving_grams,
    mealSlot: mapDbMealTypeToUi(row.meal_type),
    calories: roundCalories(row.calories),
    protein: roundMacro(Number(row.protein_g)),
    carbs: roundMacro(Number(row.carbs_g)),
    fat: roundMacro(Number(row.fat_g)),
    fiber: roundMacro(Number(row.fiber_g ?? 0)),
    source: row.food_id ? 'verified' : row.method === 'ai_coach' ? 'estimate' : 'user',
    method: mapDbMethodToUi(row.method),
    loggedAt: formatTimeHhMm(row.created_at),
  };
}

function getPreviousDayString(day: string): string {
  const dt = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return day;
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

function parseCustomFoodFromRow(row: LocalCustomMealRow): FoodCatalogItem | null {
  try {
    const parsed = JSON.parse(row.ingredients_json) as Partial<CustomMealPayload>;
    if (parsed.kind !== 'custom_food') return null;
    const item = parsed.items?.[0];
    const servingGrams = Math.max(1, Number(parsed.servingGrams ?? item?.grams ?? 100));
    const servingName = parsed.servingName ?? item?.serving_unit ?? `${servingGrams}g serving`;
    return {
      id: row.id,
      name: row.name,
      brand: 'Custom Food (You)',
      calories: Number(item?.calories_per_100g ?? row.total_calories),
      protein_g: Number(item?.protein_per_100g ?? row.total_protein),
      carbs_g: Number(item?.carbs_per_100g ?? row.total_carbs),
      fat_g: Number(item?.fat_per_100g ?? row.total_fat),
      fiber_g: Number(item?.fiber_per_100g ?? 0),
      serving_size: 100,
      serving_unit: 'g',
      servings: [{ name: servingName, grams: servingGrams }],
      cooking_state: parsed.cookingState ?? 'as_is',
      is_verified: false,
      trust_level: 'user',
      trustLabel: formatFoodTrustLabel('user'),
      source: 'custom',
      barcode: null,
    };
  } catch {
    return null;
  }
}

function parseSavedMealSummary(row: LocalCustomMealRow): SavedMealSummary | null {
  let payload: CustomMealPayload = { kind: 'meal', servings: 1, items: [] };
  try {
    const parsed = JSON.parse(row.ingredients_json) as Partial<CustomMealPayload>;
    if (parsed.kind === 'custom_food') return null;
    if (Array.isArray(parsed.items)) {
      payload = {
        kind: parsed.kind === 'recipe' ? 'recipe' : 'meal',
        servings: Math.max(1, Number(parsed.servings ?? 1)),
        items: parsed.items,
      };
    }
  } catch {
    payload = { kind: 'meal', servings: 1, items: [] };
  }

  if (payload.items.length > 0) {
    const computed = computeRecipePerServing(
      payload.items.map((item) => ({
        food: {
          calories: item.calories_per_100g,
          protein_g: item.protein_per_100g,
          carbs_g: item.carbs_per_100g,
          fat_g: item.fat_per_100g,
          fiber_g: item.fiber_per_100g,
        },
        grams: Math.max(1, item.grams),
      })),
      payload.servings,
    );
    return {
      id: row.id,
      name: row.name,
      kind: payload.kind === 'recipe' ? 'recipe' : 'meal',
      servings: payload.servings,
      items: payload.items,
      perServing: computed.perServing,
    };
  }

  return {
    id: row.id,
    name: row.name,
    kind: payload.kind === 'recipe' ? 'recipe' : 'meal',
    servings: payload.servings,
    items: [],
    perServing: {
      calories: roundCalories(Number(row.total_calories) / payload.servings),
      protein: roundMacro(Number(row.total_protein) / payload.servings),
      carbs: roundMacro(Number(row.total_carbs) / payload.servings),
      fat: roundMacro(Number(row.total_fat) / payload.servings),
      fiber: 0,
    },
  };
}

/** Updates syncStore pending count & status cleanly from SQLite. */
export async function refreshSyncPendingCount(userId: string): Promise<number> {
  const pendingCount = await getTotalPendingQueueCount(userId);
  const lastSyncedAt = await getSyncMeta(`last_synced_at:${userId}`);
  const currentStatus = useSyncStore.getState().status;

  useSyncStore.getState().setSyncState({
    pendingCount,
    lastSyncedAt,
    status:
      pendingCount === 0
        ? currentStatus === 'syncing'
          ? 'synced'
          : lastSyncedAt
            ? 'synced'
            : 'idle'
        : currentStatus === 'error'
          ? 'error'
          : currentStatus === 'syncing'
            ? 'syncing'
            : 'offline',
  });
  return pendingCount;
}

/**
 * Hydrates Today, Food, Train, and Progress Zustand stores directly from local SQLite
 * before any network request completes.
 */
export async function loadAllUserActivityFromLocalDb(
  userId: string,
  todayDay: string = getLocalDayString(),
): Promise<void> {
  const {
    allFoodRows,
    waterRows,
    weightRows,
    checkinRows,
    dailyCheckinRows,
    sessionRows,
    setRows,
    customMealRows,
    favoriteRows,
    cardioRows,
    dailyActivityRows,
  } = await queryActiveActivitySnapshotBatch(userId, todayDay);

  const yesterdayDay = getPreviousDayString(todayDay);
  const foodRows = allFoodRows.filter((row) => row.day === todayDay);
  const yesterdayFoodCount = allFoodRows.filter((row) => row.day === yesterdayDay).length;

  const quickMap = new Map<string, RecentFoodQuickItem>();
  for (const row of allFoodRows) {
    const key = row.food_id ?? row.food_name.toLowerCase();
    const existing = quickMap.get(key);
    if (!existing) {
      quickMap.set(key, {
        foodId: row.food_id,
        name: row.food_name,
        servingUnit: row.serving_unit,
        servingGrams: row.serving_grams,
        calories: roundCalories(row.calories),
        protein: roundMacro(Number(row.protein_g)),
        carbs: roundMacro(Number(row.carbs_g)),
        fat: roundMacro(Number(row.fat_g)),
        fiber: roundMacro(Number(row.fiber_g ?? 0)),
        frequency: 1,
      });
    } else {
      existing.frequency += 1;
    }
  }
  const recentQuickFoods = Array.from(quickMap.values()).slice(0, 12);
  const favoriteFoodIds = favoriteRows
    .filter((fav) => fav.item_type === 'food')
    .map((fav) => fav.item_id);
  const savedMeals = customMealRows
    .map(parseSavedMealSummary)
    .filter((entry): entry is SavedMealSummary => entry !== null);
  const customFoods = customMealRows
    .map(parseCustomFoodFromRow)
    .filter((entry): entry is FoodCatalogItem => entry !== null);

  const rawPortionsMeta = await getSyncMeta(`last_food_portions_${userId}`);
  let lastFoodPortions: Record<string, RememberedFoodPortion> = {};
  if (rawPortionsMeta) {
    try {
      const parsed = JSON.parse(rawPortionsMeta) as Record<string, RememberedFoodPortion>;
      if (parsed && typeof parsed === 'object') {
        lastFoodPortions = parsed;
      }
    } catch {
      lastFoodPortions = {};
    }
  }
  for (const row of allFoodRows) {
    if (!row.food_id || lastFoodPortions[row.food_id]) continue;
    const rawUnit = row.serving_unit || 'g';
    const inferredUnit = rawUnit.endsWith(' item meal') ? 'g' : rawUnit;
    const grams = Math.max(1, Number(row.serving_grams) || 100);
    lastFoodPortions[row.food_id] = {
      foodId: row.food_id,
      quantity: inferredUnit === 'g' ? Math.round(grams * 10) / 10 : 1,
      unit: inferredUnit,
      grams: Math.round(grams * 10) / 10,
      updatedAt: row.updated_at,
    };
  }

  const loggedFoods = foodRows.map(mapLocalFoodToUiItem);
  const waterMl = waterRows.reduce((sum, w) => sum + Number(w.amount_ml), 0);
  const loggedDateSet = new Set<string>();
  for (const r of allFoodRows) loggedDateSet.add(r.day);
  for (const s of sessionRows) {
    if (s.completed_at) loggedDateSet.add(getLocalDayString(new Date(s.started_at)));
  }
  for (const c of cardioRows) loggedDateSet.add(c.day);
  useTodayStore.getState().setDailyLogsSnapshot({
    loggedFoods,
    waterMl,
    recentQuickFoods,
    favoriteFoodIds,
    savedMeals,
    customFoods,
    lastFoodPortions,
    yesterdayFoodCount,
    loggedDateKeys: Array.from(loggedDateSet),
    dailyCheckins: dailyCheckinRows,
  });

  const weightEntries = weightRows.map((w) => ({
    id: w.id,
    day: w.day,
    weightKg: Number(w.weight_kg),
    waistCm: w.waist_cm !== null ? Number(w.waist_cm) : null,
  }));
  const hasTodayAcceptedCheckin = checkinRows.some((c) => c.day === todayDay && c.accepted);
  const [rawStepsJson, rawStepsLastSyncedAt, rawMeasJson, rawPhotosJson, rawFinishedDaysJson] =
    await Promise.all([
      getSyncMeta(`steps_history_${userId}`),
      getSyncMeta(`steps_last_synced_${userId}`),
      getSyncMeta(`body_measurements_${userId}`),
      getSyncMeta(`private_photos_${userId}`),
      getSyncMeta(`finished_food_days_${userId}`),
    ]);
  const legacyStepEntries = safeParseJsonArray<StepLogEntry>(rawStepsJson);
  const stepMap = new Map<string, StepLogEntry>();
  for (const legacy of legacyStepEntries) {
    stepMap.set(legacy.day.slice(0, 10), {
      day: legacy.day.slice(0, 10),
      steps: Math.max(0, Math.round(legacy.steps)),
      source: legacy.source,
    });
  }
  for (const row of dailyActivityRows) {
    stepMap.set(row.day.slice(0, 10), {
      day: row.day.slice(0, 10),
      steps: Math.max(0, Math.round(row.steps)),
      source: row.source,
    });
  }
  const stepEntries = Array.from(stepMap.values()).sort((a, b) => a.day.localeCompare(b.day));
  const bodyMeasurements = safeParseJsonArray<BodyMeasurementEntry>(rawMeasJson);
  const privatePhotos = safeParseJsonArray<PrivatePhotoEntry>(rawPhotosJson);
  const finishedFoodDays = safeParseJsonArray<string>(rawFinishedDaysJson);

  useTodayStore.getState().setDailyLogsSnapshot({
    loggedFoods,
    waterMl,
    recentQuickFoods,
    favoriteFoodIds,
    savedMeals,
    customFoods,
    lastFoodPortions,
    yesterdayFoodCount,
    loggedDateKeys: Array.from(loggedDateSet),
    finishedFoodDays,
    dailyCheckins: dailyCheckinRows,
  });

  useProgressStore.getState().setProgressSnapshot({
    weightEntries,
    checkIns: checkinRows,
    appliedCheckIn: hasTodayAcceptedCheckin,
    allFoodLogs: allFoodRows.map((row) => ({
      day: row.day,
      calories: Number(row.calories) || 0,
      protein: Number(row.protein_g) || 0,
    })),
    finishedFoodDays,
    stepEntries,
    stepsLastSyncedAt: rawStepsLastSyncedAt ?? null,
    bodyMeasurements,
    privatePhotos,
  });

  const setSessionIds = new Set(setRows.map((s) => s.session_id));
  const emptyCompletedSessions = sessionRows.filter(
    (sess) => Boolean(sess.completed_at) && !setSessionIds.has(sess.id),
  );
  if (emptyCompletedSessions.length > 0) {
    for (const emptySess of emptyCompletedSessions) {
      await softDeleteLocalRowAndEnqueue('workout_sessions', userId, emptySess.id);
    }
  }
  const nonEmptyCompletedSessions = sessionRows.filter(
    (sess) => !sess.completed_at || setSessionIds.has(sess.id),
  );

  const preferredSessionId = useWorkoutStore.getState().activeSessionId;
  const activeSession =
    (preferredSessionId
      ? nonEmptyCompletedSessions.find((s) => s.id === preferredSessionId)
      : undefined) ??
    nonEmptyCompletedSessions.find((s) => !s.completed_at) ??
    null;

  const sessionMetaById = new Map<string, SessionNotesMetaV2>(
    sessionRows.map((sess) => [sess.id, parseSessionNotesMeta(sess.notes)]),
  );

  const sessionSets = activeSession ? setRows.filter((s) => s.session_id === activeSession.id) : [];
  const mapSet = (s: LocalSetLogRow) => {
    const sessMeta = sessionMetaById.get(s.session_id);
    const setMeta = sessMeta?.setMetaBySetId?.[s.id];
    const isWarmup = Boolean(
      setMeta?.isWarmup || (sessMeta?.warmupSetIds?.includes(s.id) ?? false),
    );
    return {
      id: s.id,
      sessionId: s.session_id,
      exerciseId: s.exercise_id,
      setNumber: s.set_number,
      weightKg: Number(s.weight_kg),
      reps: s.reps,
      rpe: s.rpe !== null ? Number(s.rpe) : undefined,
      isWarmup,
      setType: setMeta?.setType,
      durationSec: setMeta?.durationSec,
      distanceKm: setMeta?.distanceKm,
      createdAt: s.created_at,
    };
  };

  const [rawUnit, rawAutoComplete, rawLogMode, rawRoutines, rawCustomEx, rawDraft, rawRest] =
    await Promise.all([
      getSyncMeta(`workout_unit_${userId}`),
      getSyncMeta(`auto_complete_sets_${userId}`),
      getSyncMeta(`workout_logging_mode_${userId}`),
      getSyncMeta(`workout_routines_${userId}`),
      getSyncMeta(`custom_exercises_${userId}`),
      getSyncMeta(`workout_draft_${userId}`),
      getSyncMeta(`rest_timer_${userId}`),
    ]);

  const weightUnit: WeightUnit = rawUnit === 'lb' ? 'lb' : 'kg';
  const autoCompleteSets = rawAutoComplete === '0' ? false : true;
  const loggingMode: 'live' | 'finished' = rawLogMode === 'finished' ? 'finished' : 'live';
  let routines: SavedWorkoutRoutine[] = [];
  if (rawRoutines) {
    try {
      const parsed = JSON.parse(rawRoutines);
      if (Array.isArray(parsed)) routines = parsed as SavedWorkoutRoutine[];
    } catch {
      routines = [];
    }
  }
  let customExercises: CuratedExerciseItem[] = [];
  if (rawCustomEx) {
    try {
      const parsed = JSON.parse(rawCustomEx);
      if (Array.isArray(parsed)) customExercises = parsed as CuratedExerciseItem[];
    } catch {
      customExercises = [];
    }
  }
  let activeDraftSessionId: string | null = null;
  let activeDraftExercises: WorkoutDraftExerciseCard[] = [];
  let activeDraftUpdatedAtMs: number | null = null;
  if (rawDraft) {
    try {
      const parsed = JSON.parse(rawDraft) as {
        sessionId?: string | null;
        exercises?: WorkoutDraftExerciseCard[];
        updatedAtMs?: number;
      };
      if (
        parsed?.sessionId &&
        activeSession &&
        !activeSession.completed_at &&
        parsed.sessionId === activeSession.id &&
        Array.isArray(parsed.exercises)
      ) {
        activeDraftSessionId = parsed.sessionId;
        activeDraftExercises = parsed.exercises;
        activeDraftUpdatedAtMs =
          typeof parsed.updatedAtMs === 'number' && Number.isFinite(parsed.updatedAtMs)
            ? parsed.updatedAtMs
            : null;
      }
    } catch {
      // ignore
    }
  }
  let activeRestTimer: ActiveRestTimerState | null = null;
  if (rawRest) {
    try {
      const parsed = JSON.parse(rawRest) as ActiveRestTimerState;
      if (parsed && parsed.endsAtMs > Date.now()) {
        activeRestTimer = parsed;
      }
    } catch {
      activeRestTimer = null;
    }
  }

  useWorkoutStore.getState().setWorkoutSnapshot({
    activeSessionId: activeSession?.id ?? null,
    activeSessionName: activeSession?.name ?? null,
    activeSessionStartedAt: activeSession?.started_at ?? null,
    activeSessionCompletedAt: activeSession?.completed_at ?? null,
    workoutSessionsCount: nonEmptyCompletedSessions.filter((s) => Boolean(s.completed_at)).length,
    weightUnit,
    autoCompleteSets,
    loggingMode,
    completedSets: sessionSets.map(mapSet),
    allHistoricalSets: setRows.map(mapSet),
    recentSessions: nonEmptyCompletedSessions
      .filter((sess) => Boolean(sess.completed_at))
      .slice(0, 30)
      .map((sess) => ({
        id: sess.id,
        name: sess.name,
        startedAt: sess.started_at,
        completedAt: sess.completed_at,
        notes: sess.notes,
      })),
    routines,
    customExercises,
    activeDraftSessionId,
    activeDraftExercises,
    activeDraftUpdatedAtMs,
    activeRestTimer,
    cardioLogs: cardioRows.map((c) => {
      const meta = parseCardioNotesMeta(c.notes);
      const activityType = meta?.specificActivity ?? (c.activity_type as CardioActivityType);
      const intensity: ActivityIntensity = meta?.intensity ?? 'moderate';
      const fallbackEst = estimateActivityCaloriesBurned({
        activityType,
        durationMinutes: Number(c.duration_minutes),
        weightKg: currentWeightKgForEst(),
        distanceKm: c.distance_km !== null ? Number(c.distance_km) : null,
        intensity,
        measuredActiveCalories: meta?.measuredActiveCalories ?? null,
      });
      return {
        id: c.id,
        day: c.day,
        activityType,
        intensity,
        durationMinutes: Number(c.duration_minutes),
        distanceKm: c.distance_km !== null ? Number(c.distance_km) : null,
        estimatedCalories: Number(c.estimated_calories),
        minCalories: meta?.minCalories ?? fallbackEst.minCalories,
        maxCalories: meta?.maxCalories ?? fallbackEst.maxCalories,
        rangeLabel: meta?.rangeLabel ?? fallbackEst.rangeLabel,
        sourceLabel: meta?.sourceLabel ?? fallbackEst.sourceLabel,
        method: meta?.method ?? fallbackEst.method,
        explanation: meta?.explanation ?? fallbackEst.explanation,
        compendiumCode: meta?.compendiumCode ?? fallbackEst.compendiumCode,
        measuredActiveCalories: meta?.measuredActiveCalories ?? null,
        notes: meta?.userNote ?? c.notes,
        createdAt: c.created_at,
      };
    }),
  });

  await refreshSyncPendingCount(userId);
}

/**
 * Flushes due sync_queue items to Supabase using idempotent upserts (onConflict: 'id')
 * and exponential retry backoff on failure. Concurrent calls for the same user coalesce.
 */
export async function flushSyncQueue(
  userId: string,
  options?: { force?: boolean; nowIso?: string },
): Promise<SyncFlushResult> {
  if (inFlightFlush && inFlightFlushUserId === userId) {
    if (!options?.force) {
      return inFlightFlush;
    }
    await inFlightFlush.catch(() => undefined);
    if (inFlightFlush && inFlightFlushUserId === userId) {
      return inFlightFlush;
    }
  }

  const runPromise = (async (): Promise<SyncFlushResult> => {
    const activeUserId = useAuthStore.getState().user?.id;
    if (activeUserId && activeUserId !== userId) {
      return { syncedCount: 0, failedCount: 0, pendingCount: 0, lastError: null };
    }

    const nowIso = options?.nowIso ?? new Date().toISOString();
    const force = Boolean(options?.force);

    useSyncStore.getState().setSyncState({ status: 'syncing', lastError: null });

    const dueItems = await getDueQueueItems(userId, nowIso, force);
    const failedSessionIds = new Set<string>();
    let syncedCount = 0;
    let failedCount = 0;
    let lastError: string | null = null;

    for (const item of dueItems) {
      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(item.payload_json) as Record<string, unknown>;
      } catch {
        payload = {};
      }

      if (
        item.table_name === 'set_logs' &&
        typeof payload.session_id === 'string' &&
        failedSessionIds.has(payload.session_id)
      ) {
        continue;
      }

      try {
        const { error } = await supabase
          .from(item.table_name)
          .upsert(payload, { onConflict: 'id' });

        if (error) {
          throw new Error(error.message);
        }

        await markQueueItemSyncedIfUnchanged(
          userId,
          item.table_name,
          item.record_id,
          item.client_updated_at,
        );
        syncedCount += 1;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Sync push failed';
        lastError = message;
        failedCount += 1;
        if (item.table_name === 'workout_sessions') {
          failedSessionIds.add(item.record_id);
        }
        const nextAttempts = item.attempts + 1;
        const delayMs = computeRetryDelayMs(nextAttempts);
        const nextRetryAtIso = new Date(Date.parse(nowIso) + delayMs).toISOString();
        await markQueueItemFailedWithBackoff(
          userId,
          item.table_name,
          item.record_id,
          nextAttempts,
          nextRetryAtIso,
          message,
        );
      }
    }

    const pendingCount = await getTotalPendingQueueCount(userId);
    let lastSyncedAt = await getSyncMeta(`last_synced_at:${userId}`);
    if (failedCount === 0 && pendingCount === 0) {
      lastSyncedAt = nowIso;
      await setSyncMeta(`last_synced_at:${userId}`, lastSyncedAt);
    }

    useSyncStore.getState().setSyncState({
      pendingCount,
      lastSyncedAt,
      lastError,
      status:
        failedCount > 0
          ? isLikelyNetworkError(lastError)
            ? 'offline'
            : 'error'
          : pendingCount > 0
            ? 'offline'
            : 'synced',
    });

    return { syncedCount, failedCount, pendingCount, lastError };
  })();

  inFlightFlush = runPromise;
  inFlightFlushUserId = userId;
  try {
    return await runPromise;
  } finally {
    if (inFlightFlush === runPromise) {
      inFlightFlush = null;
      inFlightFlushUserId = null;
    }
  }
}

/**
 * Pulls remote rows for user_id across all 6 tables and merges via Last-Write-Wins (updated_at).
 */
export async function pullRemoteChanges(userId: string): Promise<{ pulledCount: number }> {
  let pulledCount = 0;
  let hadFailure = false;
  let lastError: string | null = null;

  for (const table of SYNC_TABLE_FLUSH_ORDER) {
    try {
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(500);

      if (error) {
        hadFailure = true;
        lastError = error.message;
        continue;
      }

      const rows = (data ?? []) as Array<Record<string, unknown>>;
      for (const remoteRow of rows) {
        await mergeRemoteRowLww(table, userId, remoteRow);
        pulledCount += 1;
      }
    } catch (err) {
      hadFailure = true;
      lastError = err instanceof Error ? err.message : 'Pull failed';
    }
  }

  await loadAllUserActivityFromLocalDb(userId);

  if (!hadFailure) {
    const nowIso = new Date().toISOString();
    await setSyncMeta(`last_synced_at:${userId}`, nowIso);
    const pendingCount = await getTotalPendingQueueCount(userId);
    useSyncStore.getState().setSyncState({
      pendingCount,
      lastSyncedAt: nowIso,
      lastError: null,
      status: pendingCount === 0 ? 'synced' : 'offline',
    });
  } else if (lastError) {
    const pendingCount = await getTotalPendingQueueCount(userId);
    useSyncStore.getState().setSyncState({
      pendingCount,
      lastError,
      status: isLikelyNetworkError(lastError) ? 'offline' : 'error',
    });
  }

  return { pulledCount };
}

/** Full offline-first sync cycle: push pending local mutations first, then pull LWW remote updates. */
export async function syncUserActivity(
  userId: string,
  options?: { force?: boolean },
): Promise<SyncFlushResult> {
  const flushResult = await flushSyncQueue(userId, options);
  if (flushResult.failedCount === 0) {
    await pullRemoteChanges(userId);
  } else {
    await loadAllUserActivityFromLocalDb(userId);
  }
  return flushResult;
}

function triggerBackgroundFlush(userId: string): void {
  void flushSyncQueue(userId).catch(() => {
    // Backoff state is recorded inside flushSyncQueue
  });
}

export interface LogFoodOfflineInput {
  userId: string;
  foodId?: string | null;
  name: string;
  servingUnit: string;
  servingGrams: number;
  servingsLogged?: number;
  mealSlot: UiMealSlot;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  method: UiFoodMethod;
  day?: string;
}

export async function logFoodOffline(input: LogFoodOfflineInput): Promise<LocalFoodLogRow> {
  const ts = getNextIsoTimestamp();
  const row: LocalFoodLogRow = {
    id: generateUuid(),
    user_id: input.userId,
    day: input.day ?? getLocalDayString(),
    meal_type: mapUiMealSlotToDb(input.mealSlot),
    food_id: input.foodId ?? null,
    food_name: input.name,
    servings_logged: input.servingsLogged ?? 1,
    serving_unit: input.servingUnit,
    serving_grams: input.servingGrams,
    calories: Math.max(0, roundCalories(input.calories)),
    protein_g: Math.max(0, roundMacro(input.protein)),
    carbs_g: Math.max(0, roundMacro(input.carbs)),
    fat_g: Math.max(0, roundMacro(input.fat)),
    fiber_g: Math.max(0, roundMacro(input.fiber ?? 0)),
    method: mapUiMethodToDb(input.method),
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };

  await writeLocalRowAndEnqueue('food_logs', row, 'upsert');
  await loadAllUserActivityFromLocalDb(input.userId, row.day);
  triggerBackgroundFlush(input.userId);
  return row;
}

export async function deleteFoodLogOffline(
  userId: string,
  foodLogId: string,
  activeDay: string = getLocalDayString(),
): Promise<boolean> {
  const deleted = await softDeleteLocalRowAndEnqueue('food_logs', userId, foodLogId);
  await loadAllUserActivityFromLocalDb(userId, activeDay);
  if (deleted) triggerBackgroundFlush(userId);
  return deleted;
}

export async function restoreDeletedRecordOffline(
  table: Extract<
    SyncTableName,
    'food_logs' | 'weight_logs' | 'set_logs' | 'workout_sessions' | 'cardio_logs'
  >,
  userId: string,
  recordId: string,
): Promise<boolean> {
  const restored = await restoreSoftDeletedRowAndEnqueue(table, userId, recordId);
  await loadAllUserActivityFromLocalDb(userId);
  if (restored) triggerBackgroundFlush(userId);
  return restored;
}

export async function logWaterOffline(
  userId: string,
  amountMl = 250,
  day?: string,
): Promise<LocalWaterLogRow> {
  const ts = getNextIsoTimestamp();
  const targetDay = day ?? getLocalDayString();
  const row: LocalWaterLogRow = {
    id: generateUuid(),
    user_id: userId,
    day: targetDay,
    amount_ml: Math.max(1, Math.round(amountMl)),
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };

  await writeLocalRowAndEnqueue('water_logs', row, 'upsert');
  await loadAllUserActivityFromLocalDb(userId, targetDay);
  triggerBackgroundFlush(userId);
  return row;
}

export async function logWeightOffline(input: {
  userId: string;
  weightKg: number;
  waistCm?: number | null;
  notes?: string | null;
  day?: string;
}): Promise<LocalWeightLogRow> {
  const ts = getNextIsoTimestamp();
  const row: LocalWeightLogRow = {
    id: generateUuid(),
    user_id: input.userId,
    day: input.day ?? getLocalDayString(),
    weight_kg: Math.round(input.weightKg * 100) / 100,
    waist_cm:
      input.waistCm !== undefined && input.waistCm !== null
        ? Math.round(input.waistCm * 10) / 10
        : null,
    notes: input.notes ?? null,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };

  await writeLocalRowAndEnqueue('weight_logs', row, 'upsert');
  await loadAllUserActivityFromLocalDb(input.userId);
  triggerBackgroundFlush(input.userId);
  return row;
}

export async function deleteWeightLogOffline(
  userId: string,
  weightLogId: string,
): Promise<boolean> {
  const deleted = await softDeleteLocalRowAndEnqueue('weight_logs', userId, weightLogId);
  await loadAllUserActivityFromLocalDb(userId);
  if (deleted) triggerBackgroundFlush(userId);
  return deleted;
}

export async function logWeeklyCheckInOffline(input: {
  userId: string;
  day?: string;
  weightKg: number | null;
  waistCm?: number | null;
  energyRating: number;
  hungerRating: number;
  sorenessRating: number;
  adherencePercent: number;
  previousCalories: number | null;
  proposedCalories: number | null;
  accepted: boolean;
  reason: string;
}): Promise<LocalCheckinRow> {
  const ts = getNextIsoTimestamp();
  const row: LocalCheckinRow = {
    id: generateUuid(),
    user_id: input.userId,
    day: input.day ?? getLocalDayString(),
    weight_kg: input.weightKg !== null ? Math.round(input.weightKg * 100) / 100 : null,
    waist_cm:
      input.waistCm !== undefined && input.waistCm !== null
        ? Math.round(input.waistCm * 10) / 10
        : null,
    energy_rating: input.energyRating,
    hunger_rating: input.hungerRating,
    soreness_rating: input.sorenessRating,
    adherence_percent: Math.round(input.adherencePercent),
    previous_calories: input.previousCalories !== null ? Math.round(input.previousCalories) : null,
    proposed_calories: input.proposedCalories !== null ? Math.round(input.proposedCalories) : null,
    accepted: input.accepted,
    reason: input.reason,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };

  await writeLocalRowAndEnqueue('checkins', row, 'upsert');
  await loadAllUserActivityFromLocalDb(input.userId);
  triggerBackgroundFlush(input.userId);
  return row;
}

export interface BatchWorkoutSetInput {
  exerciseId: string;
  weightKg: number;
  reps: number;
  rpe?: number | null;
}

export async function logWorkoutSetsBatchOffline(input: {
  userId: string;
  sets: ReadonlyArray<BatchWorkoutSetInput>;
  sessionId?: string;
  sessionName?: string;
}): Promise<{ session: LocalWorkoutSessionRow; setLogs: LocalSetLogRow[] }> {
  const todayDay = getLocalDayString();
  const sessions = await queryActiveUserRows('workout_sessions', input.userId, {
    orderBy: 'started_at DESC',
  });

  const preferredId = input.sessionId ?? useWorkoutStore.getState().activeSessionId;
  let session =
    (preferredId ? sessions.find((s) => s.id === preferredId) : undefined) ??
    sessions.find((s) => !s.completed_at) ??
    null;
  if (!session) {
    const sessionTs = getNextIsoTimestamp();
    session = {
      id: generateUuid(),
      user_id: input.userId,
      name: input.sessionName ?? `Strength Session (${todayDay})`,
      started_at: sessionTs,
      completed_at: null,
      notes: null,
      created_at: sessionTs,
      updated_at: sessionTs,
      deleted_at: null,
    };
    await writeLocalRowAndEnqueue('workout_sessions', session, 'upsert');
    useWorkoutStore.getState().setActiveSessionId(session.id);
  }

  if (input.sets.length === 0) {
    return { session, setLogs: [] };
  }

  const existingSets = (
    await queryActiveUserRows('set_logs', input.userId, { orderBy: 'set_number ASC' })
  ).filter((s) => s.session_id === session.id);
  let nextSetNumber =
    existingSets.length > 0 ? Math.max(...existingSets.map((s) => s.set_number)) + 1 : 1;

  const setLogs: LocalSetLogRow[] = input.sets.map((s) => {
    const setTs = getNextIsoTimestamp();
    const row: LocalSetLogRow = {
      id: generateUuid(),
      session_id: session.id,
      user_id: input.userId,
      exercise_id: s.exerciseId,
      set_number: nextSetNumber,
      weight_kg: Math.max(-300, Math.min(1000, Math.round(s.weightKg * 100) / 100)),
      reps: Math.max(0, Math.round(s.reps)),
      rpe: s.rpe !== undefined && s.rpe !== null ? Math.round(s.rpe * 10) / 10 : null,
      created_at: setTs,
      updated_at: setTs,
      deleted_at: null,
    };
    nextSetNumber += 1;
    return row;
  });

  await writeLocalRowsAndEnqueue('set_logs', setLogs, 'upsert');
  await loadAllUserActivityFromLocalDb(input.userId, todayDay);
  triggerBackgroundFlush(input.userId);
  return { session, setLogs };
}

export async function logWorkoutSetOffline(input: {
  userId: string;
  exerciseId: string;
  weightKg: number;
  reps: number;
  rpe?: number | null;
  sessionId?: string;
  sessionName?: string;
}): Promise<{ session: LocalWorkoutSessionRow; setLog: LocalSetLogRow }> {
  const { session, setLogs } = await logWorkoutSetsBatchOffline({
    userId: input.userId,
    sessionId: input.sessionId,
    sessionName: input.sessionName,
    sets: [
      {
        exerciseId: input.exerciseId,
        weightKg: input.weightKg,
        reps: input.reps,
        rpe: input.rpe,
      },
    ],
  });
  return { session, setLog: setLogs[0]! };
}

export async function deleteWorkoutSetOffline(userId: string, setId: string): Promise<boolean> {
  const deleted = await softDeleteLocalRowAndEnqueue('set_logs', userId, setId);
  await loadAllUserActivityFromLocalDb(userId);
  if (deleted) triggerBackgroundFlush(userId);
  return deleted;
}

export async function completeWorkoutSessionOffline(
  userId: string,
  sessionId: string,
  notesJson?: string | null,
  explicitCompletedAt?: string,
): Promise<LocalWorkoutSessionRow | null> {
  const sessions = await queryActiveUserRows('workout_sessions', userId);
  const existing = sessions.find((s) => s.id === sessionId);
  if (!existing) return null;

  const allSets = await queryActiveUserRows('set_logs', userId);
  const sessionSets = allSets.filter((s) => s.session_id === sessionId);
  if (sessionSets.length === 0) {
    await discardWorkoutSessionOffline(userId, sessionId);
    return null;
  }

  const ts = getNextIsoTimestamp();
  const completedAt = explicitCompletedAt ?? ts;
  const updated: LocalWorkoutSessionRow = {
    ...existing,
    completed_at: completedAt,
    notes: notesJson !== undefined ? notesJson : existing.notes,
    updated_at: ts,
  };

  await writeLocalRowAndEnqueue('workout_sessions', updated, 'upsert');
  await setSyncMeta(`workout_draft_${userId}`, '');
  await setSyncMeta(`rest_timer_${userId}`, '');
  if (useWorkoutStore.getState().activeSessionId === sessionId) {
    useWorkoutStore.getState().setActiveSessionId(null);
  }
  await loadAllUserActivityFromLocalDb(userId);
  triggerBackgroundFlush(userId);
  return updated;
}

/** Discards an active workout session without saving completed summary or sets. */
export async function discardWorkoutSessionOffline(
  userId: string,
  sessionId: string,
): Promise<void> {
  const sets = (await queryActiveUserRows('set_logs', userId)).filter(
    (s) => s.session_id === sessionId,
  );
  for (const s of sets) {
    await softDeleteLocalRowAndEnqueue('set_logs', userId, s.id);
  }
  await softDeleteLocalRowAndEnqueue('workout_sessions', userId, sessionId);
  await setSyncMeta(`workout_draft_${userId}`, '');
  await setSyncMeta(`rest_timer_${userId}`, '');
  useWorkoutStore.getState().setActiveRestTimer(null);
  useWorkoutStore.getState().setActiveDraft(null, [], null);
  useWorkoutStore.getState().setActiveSessionId(null);
  await loadAllUserActivityFromLocalDb(userId);
  triggerBackgroundFlush(userId);
}

export async function updateWorkoutSessionNotesOffline(
  userId: string,
  sessionId: string,
  notesJson: string | null,
): Promise<void> {
  const sessions = await queryActiveUserRows('workout_sessions', userId);
  const existing = sessions.find((s) => s.id === sessionId);
  if (!existing) return;
  const ts = getNextIsoTimestamp();
  await writeLocalRowAndEnqueue(
    'workout_sessions',
    { ...existing, notes: notesJson, updated_at: ts },
    'upsert',
  );
  await loadAllUserActivityFromLocalDb(userId);
  triggerBackgroundFlush(userId);
}

export async function saveWorkoutUnitOffline(userId: string, unit: WeightUnit): Promise<void> {
  useWorkoutStore.getState().setWeightUnit(unit);
  await setSyncMeta(`workout_unit_${userId}`, unit);
}

export async function saveAutoCompleteSetsOffline(userId: string, enabled: boolean): Promise<void> {
  useWorkoutStore.getState().setAutoCompleteSets(enabled);
  await setSyncMeta(`auto_complete_sets_${userId}`, enabled ? '1' : '0');
}

export async function saveWorkoutLoggingModeOffline(
  userId: string,
  mode: 'live' | 'finished',
): Promise<void> {
  useWorkoutStore.getState().setLoggingMode(mode);
  await setSyncMeta(`workout_logging_mode_${userId}`, mode);
}

export async function saveActiveWorkoutDraftOffline(
  userId: string,
  sessionId: string | null,
  exercises: WorkoutDraftExerciseCard[],
  updatedAtMs: number = Date.now(),
): Promise<void> {
  useWorkoutStore.getState().setActiveDraft(sessionId, exercises, sessionId ? updatedAtMs : null);
  await setSyncMeta(
    `workout_draft_${userId}`,
    sessionId ? JSON.stringify({ sessionId, exercises, updatedAtMs }) : '',
  );
}

export async function saveRestTimerOffline(
  userId: string,
  timer: ActiveRestTimerState | null,
): Promise<void> {
  useWorkoutStore.getState().setActiveRestTimer(timer);
  await setSyncMeta(`rest_timer_${userId}`, timer ? JSON.stringify(timer) : '');
}

export async function saveWorkoutRoutineOffline(
  userId: string,
  routine: Omit<SavedWorkoutRoutine, 'id' | 'updatedAt'> & { id?: string },
): Promise<SavedWorkoutRoutine> {
  const existing = useWorkoutStore.getState().routines;
  const saved: SavedWorkoutRoutine = {
    id: routine.id ?? generateUuid(),
    name: routine.name.trim() || 'My Routine',
    exercises: routine.exercises,
    updatedAt: new Date().toISOString(),
  };
  const next = [saved, ...existing.filter((r) => r.id !== saved.id)].slice(0, 30);
  useWorkoutStore.getState().setRoutines(next);
  await setSyncMeta(`workout_routines_${userId}`, JSON.stringify(next));
  return saved;
}

export async function deleteWorkoutRoutineOffline(
  userId: string,
  routineId: string,
): Promise<void> {
  const next = useWorkoutStore.getState().routines.filter((r) => r.id !== routineId);
  useWorkoutStore.getState().setRoutines(next);
  await setSyncMeta(`workout_routines_${userId}`, JSON.stringify(next));
}

export async function saveCustomExerciseOffline(
  userId: string,
  input: {
    name: string;
    primary_muscle: string;
    equipment: string;
    defaultSetType: WorkoutSetType;
  },
): Promise<CuratedExerciseItem> {
  const created: CuratedExerciseItem = {
    id: generateUuid(),
    name: input.name.trim(),
    displayName: input.name.trim(),
    aliases: [input.name.trim().toLowerCase()],
    category: input.defaultSetType === 'distance_duration' ? 'cardio' : 'strength',
    primary_muscle: input.primary_muscle.toLowerCase(),
    secondary_muscles: [],
    equipment: input.equipment.toLowerCase(),
    level: 'intermediate',
    mechanic: 'compound',
    instructions: [],
    defaultSetType: input.defaultSetType,
    variantGroupKey: `custom-${input.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}`,
    commonTier: true,
    isStretchOrCardio: false,
    isCustom: true,
  };
  const next = [created, ...useWorkoutStore.getState().customExercises];
  useWorkoutStore.getState().setCustomExercises(next);
  await setSyncMeta(`custom_exercises_${userId}`, JSON.stringify(next));
  return created;
}

/** Helper to update a non-deleted local row directly (e.g. LWW edit test or edit flows). */
export async function updateLocalRowAndEnqueue<T extends SyncTableName>(
  table: T,
  row: TableRowMap[T],
  explicitUpdatedAt?: string,
): Promise<TableRowMap[T]> {
  const ts = getNextIsoTimestamp(explicitUpdatedAt);
  const updated: TableRowMap[T] = {
    ...row,
    updated_at: ts,
  };
  await writeLocalRowAndEnqueue(table, updated, row.deleted_at ? 'delete' : 'upsert');
  await loadAllUserActivityFromLocalDb(row.user_id);
  triggerBackgroundFlush(row.user_id);
  return updated;
}

/** Clones yesterday's food logs into targetDay (default today) as individual editable rows. */
export async function copyYesterdayFoodsOffline(
  userId: string,
  targetDay: string = getLocalDayString(),
): Promise<LocalFoodLogRow[]> {
  const yesterdayDay = getPreviousDayString(targetDay);
  const yesterdayRows = await queryActiveUserRows('food_logs', userId, {
    day: yesterdayDay,
    orderBy: 'created_at ASC',
  });
  const created: LocalFoodLogRow[] = [];

  for (const prev of yesterdayRows) {
    const ts = getNextIsoTimestamp();
    const row: LocalFoodLogRow = {
      ...prev,
      id: generateUuid(),
      day: targetDay,
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
    };
    await writeLocalRowAndEnqueue('food_logs', row, 'upsert');
    created.push(row);
  }

  if (created.length > 0) {
    await loadAllUserActivityFromLocalDb(userId, targetDay);
    triggerBackgroundFlush(userId);
  }
  return created;
}

/** Toggles a food favorite offline, reusing existing row ID to respect unique_user_favorite. */
export async function toggleFavoriteFoodOffline(
  userId: string,
  foodId: string,
  metadata?: { name: string },
): Promise<boolean> {
  const existingRows = await queryAllUserRows('favorites', userId);
  const match = existingRows.find((r) => r.item_type === 'food' && r.item_id === foodId);
  const ts = getNextIsoTimestamp();

  if (match && !match.deleted_at) {
    await softDeleteLocalRowAndEnqueue('favorites', userId, match.id, ts);
    await loadAllUserActivityFromLocalDb(userId);
    triggerBackgroundFlush(userId);
    return false;
  }

  if (match && match.deleted_at) {
    await restoreSoftDeletedRowAndEnqueue('favorites', userId, match.id);
    await loadAllUserActivityFromLocalDb(userId);
    triggerBackgroundFlush(userId);
    return true;
  }

  const row: LocalFavoriteRow = {
    id: generateUuid(),
    user_id: userId,
    item_type: 'food',
    item_id: foodId,
    metadata_json: metadata ? JSON.stringify(metadata) : null,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };
  await writeLocalRowAndEnqueue('favorites', row, 'upsert');
  await loadAllUserActivityFromLocalDb(userId);
  triggerBackgroundFlush(userId);
  return true;
}

/** Saves a reusable custom meal ("My Meals") or multi-ingredient recipe using engine recipe math. */
export async function saveCustomMealOrRecipeOffline(
  userId: string,
  input: {
    name: string;
    kind: 'meal' | 'recipe';
    servings: number;
    items: CustomMealIngredientSpec[];
  },
): Promise<LocalCustomMealRow> {
  const safeServings = Math.max(1, Math.round(input.servings));
  const computed = computeRecipePerServing(
    input.items.map((item) => ({
      food: {
        calories: item.calories_per_100g,
        protein_g: item.protein_per_100g,
        carbs_g: item.carbs_per_100g,
        fat_g: item.fat_per_100g,
        fiber_g: item.fiber_per_100g,
      },
      grams: Math.max(1, item.grams),
    })),
    safeServings,
  );
  const ts = getNextIsoTimestamp();
  const payload: CustomMealPayload = {
    kind: input.kind,
    servings: safeServings,
    items: input.items,
  };
  const row: LocalCustomMealRow = {
    id: generateUuid(),
    user_id: userId,
    name: input.name.trim(),
    ingredients_json: JSON.stringify(payload),
    total_calories: computed.total.calories,
    total_protein: computed.total.protein,
    total_carbs: computed.total.carbs,
    total_fat: computed.total.fat,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };

  await writeLocalRowAndEnqueue('custom_meals', row, 'upsert');
  await loadAllUserActivityFromLocalDb(userId);
  triggerBackgroundFlush(userId);
  return row;
}

/** Logs 1 or more servings of a saved meal or recipe via engine scaling + standard food_logs path. */
export async function logCustomMealOrRecipeServingOffline(
  userId: string,
  meal: SavedMealSummary,
  mealSlot: UiMealSlot,
  servingsCount = 1,
): Promise<LocalFoodLogRow> {
  const safeCount = Math.max(0.25, servingsCount);
  const computed =
    meal.items.length > 0
      ? computeRecipePerServing(
          meal.items.map((item) => ({
            food: {
              calories: item.calories_per_100g,
              protein_g: item.protein_per_100g,
              carbs_g: item.carbs_per_100g,
              fat_g: item.fat_per_100g,
              fiber_g: item.fiber_per_100g,
            },
            grams: item.grams * safeCount,
          })),
          meal.servings,
        ).perServing
      : {
          calories: roundCalories(meal.perServing.calories * safeCount),
          protein: roundMacro(meal.perServing.protein * safeCount),
          carbs: roundMacro(meal.perServing.carbs * safeCount),
          fat: roundMacro(meal.perServing.fat * safeCount),
          fiber: roundMacro(meal.perServing.fiber * safeCount),
        };

  const totalRecipeGrams = meal.items.reduce((sum, item) => sum + item.grams, 0);
  const perServingGrams =
    totalRecipeGrams > 0 ? Math.round((totalRecipeGrams / meal.servings) * safeCount) : 100;

  return logFoodOffline({
    userId,
    foodId: null,
    name: meal.name,
    servingUnit: `${safeCount} ${meal.kind === 'recipe' ? 'serving' : 'meal'}`,
    servingGrams: perServingGrams,
    servingsLogged: safeCount,
    mealSlot,
    calories: computed.calories,
    protein: computed.protein,
    carbs: computed.carbs,
    fat: computed.fat,
    fiber: computed.fiber,
    method: 'Manual log',
  });
}

export async function deleteCustomMealOffline(userId: string, mealId: string): Promise<boolean> {
  const deleted = await softDeleteLocalRowAndEnqueue('custom_meals', userId, mealId);
  await loadAllUserActivityFromLocalDb(userId);
  if (deleted) triggerBackgroundFlush(userId);
  return deleted;
}

/** Persists each food item's last logged portion & unit to SQLite sync_meta (wiped on sign-out). */
export async function saveLastFoodPortionsOffline(
  userId: string,
  entries: Array<{
    foodId?: string | null;
    foodName: string;
    quantity: number;
    unit: string;
    grams: number;
    defaultGrams?: number;
    oilGrams?: number;
  }>,
): Promise<void> {
  if (entries.length === 0) return;
  const metaKey = `last_food_portions_${userId}`;
  const rawExisting = await getSyncMeta(metaKey);
  let merged: Record<string, RememberedFoodPortion> = {
    ...useTodayStore.getState().lastFoodPortions,
  };
  if (rawExisting) {
    try {
      const parsed = JSON.parse(rawExisting) as Record<string, RememberedFoodPortion>;
      if (parsed && typeof parsed === 'object') {
        merged = { ...parsed, ...merged };
      }
    } catch {
      // ignore corrupt cache
    }
  }
  const nowIso = new Date().toISOString();
  for (const item of entries) {
    const key = item.foodId || item.foodName.trim().toLowerCase();
    if (!key) continue;
    const prevRecord = merged[key];
    const defaultGrams = item.defaultGrams ?? prevRecord?.defaultGrams ?? Math.max(100, item.grams);
    const prevHistory = prevRecord?.history ?? (prevRecord ? [prevRecord] : []);
    const candidateHistory = [
      {
        quantity: item.quantity,
        unit: item.unit || 'g',
        grams: item.grams,
        oilGrams: item.oilGrams,
      },
      ...prevHistory,
    ];
    const medianResult = computeRememberedFoodPortion(candidateHistory, {
      foodName: item.foodName,
      defaultGrams,
    });
    if (!medianResult) continue;
    const record: RememberedFoodPortion = {
      foodId: key,
      quantity: medianResult.quantity,
      unit: medianResult.unit,
      grams: medianResult.grams,
      oilGrams: medianResult.oilGrams,
      defaultGrams,
      history: medianResult.historyUsed.slice(0, 3),
      updatedAt: nowIso,
    };
    merged[key] = record;
    const nameKey = item.foodName.trim().toLowerCase();
    if (nameKey && nameKey !== key) {
      merged[nameKey] = record;
    }
  }
  await setSyncMeta(metaKey, JSON.stringify(merged));
  useTodayStore.getState().setLastFoodPortions(merged);
}

/** Saves a user-created custom food offline and syncs via custom_meals table cleanly. */
export async function saveCustomFoodOffline(
  userId: string,
  input: {
    name: string;
    caloriesPer100g: number;
    proteinPer100g: number;
    carbsPer100g: number;
    fatPer100g: number;
    fiberPer100g?: number;
    servingName?: string;
    servingGrams?: number;
    cookingState?: CookingState;
  },
): Promise<LocalCustomMealRow> {
  const ts = getNextIsoTimestamp();
  const servingGrams = Math.max(1, Number(input.servingGrams ?? 100));
  const servingName = input.servingName?.trim() || `${servingGrams}g serving`;
  const payload: CustomMealPayload = {
    kind: 'custom_food',
    servings: 1,
    cookingState: input.cookingState ?? 'as_is',
    servingName,
    servingGrams,
    items: [
      {
        food_id: null,
        name: input.name.trim(),
        grams: 100,
        serving_unit: servingName,
        calories_per_100g: Math.max(0, input.caloriesPer100g),
        protein_per_100g: Math.max(0, input.proteinPer100g),
        carbs_per_100g: Math.max(0, input.carbsPer100g),
        fat_per_100g: Math.max(0, input.fatPer100g),
        fiber_per_100g: Math.max(0, input.fiberPer100g ?? 0),
      },
    ],
  };

  const row: LocalCustomMealRow = {
    id: generateUuid(),
    user_id: userId,
    name: input.name.trim(),
    ingredients_json: JSON.stringify(payload),
    total_calories: roundCalories(Math.max(0, input.caloriesPer100g)),
    total_protein: roundMacro(Math.max(0, input.proteinPer100g)),
    total_carbs: roundMacro(Math.max(0, input.carbsPer100g)),
    total_fat: roundMacro(Math.max(0, input.fatPer100g)),
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };

  await writeLocalRowAndEnqueue('custom_meals', row, 'upsert');
  await loadAllUserActivityFromLocalDb(userId);
  triggerBackgroundFlush(userId);
  return row;
}

/** Starts any workout type freely (Push, Pull, Legs, Upper, Lower, Full Body, Custom, Empty) regardless of planned day. */
export async function startWorkoutSessionOffline(
  userId: string,
  sessionName: string,
): Promise<LocalWorkoutSessionRow> {
  const ts = getNextIsoTimestamp();
  const session: LocalWorkoutSessionRow = {
    id: generateUuid(),
    user_id: userId,
    name: sessionName.trim() || `Custom Workout (${getLocalDayString()})`,
    started_at: ts,
    completed_at: null,
    notes: null,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };

  await writeLocalRowAndEnqueue('workout_sessions', session, 'upsert');
  useWorkoutStore.getState().setActiveSessionId(session.id);
  await loadAllUserActivityFromLocalDb(userId);
  triggerBackgroundFlush(userId);
  return session;
}

/** Switches Train tab focus to any active or past session so user can inspect or edit sets. */
export async function selectWorkoutSessionOffline(
  userId: string,
  sessionId: string,
): Promise<void> {
  useWorkoutStore.getState().setActiveSessionId(sessionId);
  await loadAllUserActivityFromLocalDb(userId);
}

/** Renames an existing workout session cleanly. */
export async function renameWorkoutSessionOffline(
  userId: string,
  sessionId: string,
  nextName: string,
): Promise<LocalWorkoutSessionRow | null> {
  const sessions = await queryActiveUserRows('workout_sessions', userId);
  const existing = sessions.find((s) => s.id === sessionId);
  if (!existing) return null;

  const allSets = await queryActiveUserRows('set_logs', userId);
  const sessionSets = allSets.filter((s) => s.session_id === sessionId);
  if (sessionSets.length === 0) {
    await discardWorkoutSessionOffline(userId, sessionId);
    return null;
  }
  const ts = getNextIsoTimestamp();
  const updated: LocalWorkoutSessionRow = {
    ...existing,
    name: nextName.trim() || existing.name,
    updated_at: ts,
  };
  await writeLocalRowAndEnqueue('workout_sessions', updated, 'upsert');
  await loadAllUserActivityFromLocalDb(userId);
  triggerBackgroundFlush(userId);
  return updated;
}

/** Updates a logged workout set's weight, reps, or RPE inside any active or past session. */
export async function updateWorkoutSetOffline(
  userId: string,
  setId: string,
  patch: { weightKg?: number; reps?: number; rpe?: number | null },
): Promise<LocalSetLogRow | null> {
  const sets = await queryActiveUserRows('set_logs', userId);
  const existing = sets.find((s) => s.id === setId);
  if (!existing) return null;
  const ts = getNextIsoTimestamp();
  const updated: LocalSetLogRow = {
    ...existing,
    weight_kg:
      patch.weightKg !== undefined
        ? Math.max(-300, Math.min(1000, Math.round(patch.weightKg * 100) / 100))
        : existing.weight_kg,
    reps: patch.reps !== undefined ? Math.max(0, Math.round(patch.reps)) : existing.reps,
    rpe:
      patch.rpe !== undefined
        ? patch.rpe === null
          ? null
          : Math.round(patch.rpe * 10) / 10
        : existing.rpe,
    updated_at: ts,
  };
  await writeLocalRowAndEnqueue('set_logs', updated, 'upsert');
  await loadAllUserActivityFromLocalDb(userId);
  triggerBackgroundFlush(userId);
  return updated;
}

/** Removes all sets for one exercise inside a workout session cleanly. */
export async function removeExerciseFromSessionOffline(
  userId: string,
  sessionId: string,
  exerciseId: string,
): Promise<number> {
  const sets = await queryActiveUserRows('set_logs', userId);
  const matches = sets.filter((s) => s.session_id === sessionId && s.exercise_id === exerciseId);
  for (const s of matches) {
    await softDeleteLocalRowAndEnqueue('set_logs', userId, s.id);
  }
  await loadAllUserActivityFromLocalDb(userId);
  if (matches.length > 0) triggerBackgroundFlush(userId);
  return matches.length;
}

/** Soft-deletes a workout session and all of its sets cleanly. */
export async function deleteWorkoutSessionOffline(
  userId: string,
  sessionId: string,
): Promise<boolean> {
  const sets = await queryActiveUserRows('set_logs', userId);
  for (const s of sets.filter((row) => row.session_id === sessionId)) {
    await softDeleteLocalRowAndEnqueue('set_logs', userId, s.id);
  }
  const deleted = await softDeleteLocalRowAndEnqueue('workout_sessions', userId, sessionId);
  if (useWorkoutStore.getState().activeSessionId === sessionId) {
    useWorkoutStore.getState().setActiveSessionId(null);
  }
  await loadAllUserActivityFromLocalDb(userId);
  if (deleted) triggerBackgroundFlush(userId);
  return deleted;
}

export interface CardioNotesMetaV1 {
  v: 1;
  specificActivity: CardioActivityType;
  intensity: ActivityIntensity;
  minCalories: number;
  maxCalories: number;
  rangeLabel: string;
  sourceLabel: string;
  method: CalorieMethodSource;
  explanation: string;
  compendiumCode: string | null;
  measuredActiveCalories: number | null;
  userNote?: string | null;
}

export function parseCardioNotesMeta(notes: string | null | undefined): CardioNotesMetaV1 | null {
  if (!notes || !notes.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(notes) as CardioNotesMetaV1;
    if (parsed && parsed.v === 1 && parsed.specificActivity) {
      return parsed;
    }
  } catch {
    // Plain-text note fallback
  }
  return null;
}

function currentWeightKgForEst(): number {
  const pWeight = useAuthStore.getState().profile?.weight_kg;
  if (typeof pWeight === 'number' && Number.isFinite(pWeight) && pWeight > 0) return pWeight;
  const entries = useProgressStore.getState().weightEntries;
  const latest = entries[entries.length - 1]?.weightKg;
  return typeof latest === 'number' && Number.isFinite(latest) && latest > 0 ? latest : 70;
}

/** Logs cardio / recreational activity offline with 4-tier active burn estimate (never added to eating budget). */
export async function logCardioOffline(input: {
  userId: string;
  activityType: CardioActivityType;
  durationMinutes: number;
  distanceKm?: number | null;
  weightKg?: number;
  intensity?: ActivityIntensity;
  measuredActiveCalories?: number | null;
  notes?: string | null;
  day?: string;
}): Promise<LocalCardioLogRow> {
  const ts = getNextIsoTimestamp();
  const est = estimateActivityCaloriesBurned({
    activityType: input.activityType,
    durationMinutes: input.durationMinutes,
    weightKg: input.weightKg ?? currentWeightKgForEst(),
    distanceKm: input.distanceKm ?? null,
    intensity: input.intensity ?? 'moderate',
    measuredActiveCalories: input.measuredActiveCalories ?? null,
  });

  const meta: CardioNotesMetaV1 = {
    v: 1,
    specificActivity: input.activityType,
    intensity: input.intensity ?? 'moderate',
    minCalories: est.minCalories,
    maxCalories: est.maxCalories,
    rangeLabel: est.rangeLabel,
    sourceLabel: est.sourceLabel,
    method: est.method,
    explanation: est.explanation,
    compendiumCode: est.compendiumCode,
    measuredActiveCalories:
      typeof input.measuredActiveCalories === 'number' &&
      Number.isFinite(input.measuredActiveCalories) &&
      input.measuredActiveCalories > 0
        ? Math.round(input.measuredActiveCalories)
        : null,
    userNote: input.notes?.trim() || null,
  };

  const row: LocalCardioLogRow = {
    id: generateUuid(),
    user_id: input.userId,
    day: input.day ?? getLocalDayString(),
    activity_type: input.activityType,
    duration_minutes: Math.max(1, Math.round(input.durationMinutes)),
    distance_km:
      input.distanceKm !== undefined && input.distanceKm !== null
        ? Math.round(input.distanceKm * 100) / 100
        : null,
    estimated_calories: est.estimatedCalories,
    notes: JSON.stringify(meta),
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  };

  await writeLocalRowAndEnqueue('cardio_logs', row, 'upsert');
  await loadAllUserActivityFromLocalDb(input.userId);
  triggerBackgroundFlush(input.userId);
  return row;
}

export async function deleteCardioLogOffline(userId: string, cardioId: string): Promise<boolean> {
  const deleted = await softDeleteLocalRowAndEnqueue('cardio_logs', userId, cardioId);
  await loadAllUserActivityFromLocalDb(userId);
  if (deleted) triggerBackgroundFlush(userId);
  return deleted;
}

function mapDailyCheckinsToEngineHistory(
  rows: readonly LocalDailyCheckinRow[],
): DailyCheckinHistoryEntry[] {
  return rows.map((row) => ({
    localDate: row.local_date,
    energy: row.energy_level,
    hunger: row.hunger_level,
    soreness: row.soreness_level,
    sleep: row.sleep_quality,
    skipped: row.skipped,
    calorieDelta: row.calorie_delta,
    calorieFlexUndone: row.calorie_flex_undone,
  }));
}

export interface SubmitDailyCheckinInput {
  userId: string;
  localDate?: string;
  energy: DailyEnergyLevel;
  hunger: DailyHungerLevel;
  soreness: DailySorenessLevel;
  sleep?: DailySleepQuality | null;
  goal?: Goal;
  sex?: Sex;
  baselineCalories?: number | null;
  allowsCalorieTargets?: boolean;
  sensitiveMode?: boolean;
  eatingDisorderHistory?: boolean;
}

export async function submitDailyCheckinOffline(
  input: SubmitDailyCheckinInput,
): Promise<LocalDailyCheckinRow> {
  const authState = useAuthStore.getState();
  const todayState = useTodayStore.getState();
  const localDate = input.localDate ?? todayState.selectedDateKey ?? getLocalDayString();
  const profile = authState.profile;
  const allowsCalorieTargets =
    input.allowsCalorieTargets ??
    (authState.allowsCalorieTargets && authState.safetyStatus !== 'blocked');
  const sensitiveMode = input.sensitiveMode ?? authState.sensitiveMode;
  const eatingDisorderHistory =
    input.eatingDisorderHistory ?? Boolean(profile?.eating_disorder_history);
  const baselineCalories = input.baselineCalories ?? todayState.calorieTarget;
  const goal: Goal = input.goal ?? profile?.goal ?? 'maintenance';
  const sex: Sex = input.sex ?? profile?.sex ?? 'other';

  const existingRows = await queryActiveUserRows('daily_checkins', input.userId);
  const existing = existingRows.find((r) => r.local_date === localDate);
  const history = mapDailyCheckinsToEngineHistory(existingRows);

  const evaluation = evaluateDailyCheckin({
    energy: input.energy,
    hunger: input.hunger,
    soreness: input.soreness,
    sleep: input.sleep ?? null,
    goal,
    sex,
    baselineCalories:
      allowsCalorieTargets && !sensitiveMode && !eatingDisorderHistory ? baselineCalories : null,
    allowsCalorieTargets,
    sensitiveMode,
    eatingDisorderHistory,
    flexDaysUsedInLast7Days: countRecentFlexDaysExcludingDate(history, localDate),
    priorConsecutiveHighHungerDays: countPriorConsecutiveHighHungerDays(history, localDate),
  });

  const ts = getNextIsoTimestamp();
  const row: LocalDailyCheckinRow = {
    id: existing?.id ?? generateUuid(),
    user_id: input.userId,
    local_date: localDate,
    energy_level: input.energy,
    hunger_level: input.hunger,
    soreness_level: input.soreness,
    sleep_quality: input.sleep ?? null,
    skipped: false,
    training_volume_reduction_percent: evaluation.training.volumeReductionPercent,
    training_adjustment_reason: evaluation.training.reason,
    baseline_calories: evaluation.caloriesAllowed ? evaluation.baselineCalories : null,
    adjusted_calories: evaluation.caloriesAllowed ? evaluation.adjustedCalories : null,
    calorie_delta: evaluation.caloriesAllowed ? evaluation.calorieDelta : 0,
    calorie_flex_undone: false,
    calorie_adjustment_reason: evaluation.caloriesAllowed ? evaluation.calorieReason : null,
    suggest_weekly_increase: evaluation.caloriesAllowed && evaluation.suggestWeeklyTargetIncrease,
    suggested_weekly_increase_kcal: evaluation.caloriesAllowed
      ? evaluation.suggestedWeeklyIncreaseKcal
      : null,
    created_at: existing?.created_at ?? ts,
    updated_at: ts,
    deleted_at: null,
  };

  await writeLocalRowAndEnqueue('daily_checkins', row, 'upsert');
  await loadAllUserActivityFromLocalDb(input.userId, localDate);
  triggerBackgroundFlush(input.userId);
  return row;
}

export async function undoDailyCheckinCalorieFlexOffline(
  userId: string,
  localDate: string = getLocalDayString(),
): Promise<LocalDailyCheckinRow | null> {
  const existingRows = await queryActiveUserRows('daily_checkins', userId);
  const existing = existingRows.find((r) => r.local_date === localDate);
  if (!existing) return null;

  const authState = useAuthStore.getState();
  const safeBaseline =
    authState.allowsCalorieTargets &&
    !authState.sensitiveMode &&
    !authState.profile?.eating_disorder_history
      ? existing.baseline_calories
      : null;

  const ts = getNextIsoTimestamp();
  const updated: LocalDailyCheckinRow = {
    ...existing,
    adjusted_calories: safeBaseline,
    calorie_delta: 0,
    calorie_flex_undone: true,
    calorie_adjustment_reason: null,
    updated_at: ts,
  };

  await writeLocalRowAndEnqueue('daily_checkins', updated, 'upsert');
  await loadAllUserActivityFromLocalDb(userId, localDate);
  triggerBackgroundFlush(userId);
  return updated;
}

export async function skipDailyCheckinOffline(
  userId: string,
  localDate: string = getLocalDayString(),
): Promise<LocalDailyCheckinRow> {
  const existingRows = await queryActiveUserRows('daily_checkins', userId);
  const existing = existingRows.find((r) => r.local_date === localDate);
  const ts = getNextIsoTimestamp();
  const row: LocalDailyCheckinRow = {
    id: existing?.id ?? generateUuid(),
    user_id: userId,
    local_date: localDate,
    energy_level: existing?.energy_level ?? 'ok',
    hunger_level: existing?.hunger_level ?? 'normal',
    soreness_level: existing?.soreness_level ?? 'none',
    sleep_quality: existing?.sleep_quality ?? null,
    skipped: true,
    training_volume_reduction_percent: 0,
    training_adjustment_reason: null,
    baseline_calories: null,
    adjusted_calories: null,
    calorie_delta: 0,
    calorie_flex_undone: false,
    calorie_adjustment_reason: null,
    suggest_weekly_increase: false,
    suggested_weekly_increase_kcal: null,
    created_at: existing?.created_at ?? ts,
    updated_at: ts,
    deleted_at: null,
  };

  await writeLocalRowAndEnqueue('daily_checkins', row, 'upsert');
  await loadAllUserActivityFromLocalDb(userId, localDate);
  triggerBackgroundFlush(userId);
  return row;
}

function safeParseJsonArray<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as T[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export interface UpsertDailyStepsResult {
  saved: boolean;
  needsConfirmation: boolean;
  existing?: LocalDailyActivityRow;
  entry?: StepLogEntry;
  row?: LocalDailyActivityRow;
}

/**
 * Saves strictly ONE daily_activity row per (user_id, day) through the offline sync engine.
 * Never silently overwrites a measured row ('health_connect' or 'healthkit') with a 'manual' row
 * unless `allowOverwriteMeasured` is explicitly true.
 */
export async function upsertDailyStepsOffline(input: {
  userId: string;
  steps: number;
  source: 'health_connect' | 'healthkit' | 'manual';
  day?: string;
  allowOverwriteMeasured?: boolean;
}): Promise<UpsertDailyStepsResult> {
  const day = (input.day ?? getLocalDayString()).slice(0, 10);
  const steps = Math.max(0, Math.round(input.steps));
  const existing = await getLocalDailyActivityByDay(input.userId, day);

  if (existing) {
    const existingMeasured =
      existing.source === 'health_connect' || existing.source === 'healthkit';
    if (existingMeasured && input.source === 'manual' && !input.allowOverwriteMeasured) {
      return {
        saved: false,
        needsConfirmation: true,
        existing,
      };
    }
  }

  const ts = getNextIsoTimestamp();
  const row: LocalDailyActivityRow = {
    id: existing?.id ?? generateUuid(),
    user_id: input.userId,
    day,
    steps,
    source: input.source,
    created_at: existing?.created_at ?? ts,
    updated_at: ts,
    deleted_at: null,
  };

  await writeLocalRowAndEnqueue('daily_activity', row, 'upsert');
  await loadAllUserActivityFromLocalDb(input.userId);
  triggerBackgroundFlush(input.userId);
  return {
    saved: true,
    needsConfirmation: false,
    entry: { day: row.day, steps: row.steps, source: row.source },
    row,
  };
}

/**
 * Writes a batch of measured daily step totals (e.g., 30 days from Health Connect)
 * into daily_activity as ONE row per day through the existing sync engine.
 */
export async function saveBatchMeasuredStepsOffline(input: {
  userId: string;
  days: ReadonlyArray<{ day: string; steps: number }>;
  source: 'health_connect' | 'healthkit';
  syncedAtIso?: string;
}): Promise<LocalDailyActivityRow[]> {
  const deduped = new Map<string, number>();
  for (const d of input.days) {
    const cleanDay = d.day.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDay)) continue;
    if (!Number.isFinite(d.steps) || d.steps < 0) continue;
    deduped.set(cleanDay, Math.round(d.steps));
  }

  const rows: LocalDailyActivityRow[] = [];
  for (const [day, steps] of deduped.entries()) {
    const existing = await getLocalDailyActivityByDay(input.userId, day);
    const ts = getNextIsoTimestamp();
    rows.push({
      id: existing?.id ?? generateUuid(),
      user_id: input.userId,
      day,
      steps,
      source: input.source,
      created_at: existing?.created_at ?? ts,
      updated_at: ts,
      deleted_at: null,
    });
  }

  if (rows.length > 0) {
    await writeLocalRowsAndEnqueue('daily_activity', rows);
  }
  const lastSynced = input.syncedAtIso ?? getNextIsoTimestamp();
  await setSyncMeta(`steps_last_synced_${input.userId}`, lastSynced);
  await loadAllUserActivityFromLocalDb(input.userId);
  if (rows.length > 0) {
    triggerBackgroundFlush(input.userId);
  }
  return rows;
}

export async function logStepsOffline(input: {
  userId: string;
  steps: number;
  source: 'health_connect' | 'healthkit' | 'manual';
  day?: string;
}): Promise<StepLogEntry> {
  const res = await upsertDailyStepsOffline({
    ...input,
    allowOverwriteMeasured: true,
  });
  return (
    res.entry ?? {
      day: (input.day ?? getLocalDayString()).slice(0, 10),
      steps: Math.max(0, Math.round(input.steps)),
      source: input.source,
    }
  );
}

export async function saveBodyMeasurementOffline(input: {
  userId: string;
  day?: string;
  waistCm?: number | null;
  chestCm?: number | null;
  armCm?: number | null;
  thighCm?: number | null;
  hipCm?: number | null;
}): Promise<BodyMeasurementEntry> {
  const day = input.day ?? getLocalDayString();
  const existing = safeParseJsonArray<BodyMeasurementEntry>(
    await getSyncMeta(`body_measurements_${input.userId}`),
  );
  const roundOpt = (v: number | null | undefined) =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v * 10) / 10 : null;
  const entry: BodyMeasurementEntry = {
    id: generateUuid(),
    day,
    waistCm: roundOpt(input.waistCm),
    chestCm: roundOpt(input.chestCm),
    armCm: roundOpt(input.armCm),
    thighCm: roundOpt(input.thighCm),
    hipCm: roundOpt(input.hipCm),
  };
  const updated = [entry, ...existing].slice(0, 100);
  await setSyncMeta(`body_measurements_${input.userId}`, JSON.stringify(updated));
  await loadAllUserActivityFromLocalDb(input.userId);
  return entry;
}

export async function toggleFinishedFoodDayOffline(
  userId: string,
  day: string,
  finished: boolean,
): Promise<string[]> {
  const clean = day.slice(0, 10);
  const existing = safeParseJsonArray<string>(await getSyncMeta(`finished_food_days_${userId}`));
  const next = finished
    ? Array.from(new Set([...existing, clean])).sort()
    : existing.filter((d) => d !== clean);
  await setSyncMeta(`finished_food_days_${userId}`, JSON.stringify(next));
  await loadAllUserActivityFromLocalDb(userId, clean);
  return next;
}

export async function saveDisplayNameOffline(userId: string, displayName: string): Promise<void> {
  const trimmed = displayName.trim();
  await setSyncMeta(`display_name_${userId}`, trimmed);
}

export async function getDisplayNameOffline(userId: string): Promise<string | null> {
  const raw = await getSyncMeta(`display_name_${userId}`);
  const trimmed = (raw ?? '').trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function deleteBodyMeasurementOffline(userId: string, id: string): Promise<void> {
  const existing = safeParseJsonArray<BodyMeasurementEntry>(
    await getSyncMeta(`body_measurements_${userId}`),
  );
  const next = existing.filter((m) => m.id !== id);
  await setSyncMeta(`body_measurements_${userId}`, JSON.stringify(next));
  await loadAllUserActivityFromLocalDb(userId);
}

/** Saves an on-device private progress photo reference (stored strictly locally, never uploaded to cloud). */
export async function savePrivatePhotoOffline(input: {
  userId: string;
  angle: 'front' | 'side' | 'back';
  uri: string;
  day?: string;
}): Promise<PrivatePhotoEntry> {
  const existing = safeParseJsonArray<PrivatePhotoEntry>(
    await getSyncMeta(`private_photos_${input.userId}`),
  );
  const entry: PrivatePhotoEntry = {
    id: generateUuid(),
    day: input.day ?? getLocalDayString(),
    angle: input.angle,
    uri: input.uri,
    createdAt: getNextIsoTimestamp(),
  };
  const updated = [entry, ...existing].slice(0, 60);
  await setSyncMeta(`private_photos_${input.userId}`, JSON.stringify(updated));
  await loadAllUserActivityFromLocalDb(input.userId);
  return entry;
}

export async function deletePrivatePhotoOffline(userId: string, id: string): Promise<void> {
  const existing = safeParseJsonArray<PrivatePhotoEntry>(
    await getSyncMeta(`private_photos_${userId}`),
  );
  const next = existing.filter((p) => p.id !== id);
  await setSyncMeta(`private_photos_${userId}`, JSON.stringify(next));
  await loadAllUserActivityFromLocalDb(userId);
}
