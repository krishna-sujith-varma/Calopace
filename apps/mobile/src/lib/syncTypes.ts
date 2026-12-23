import type { CardioActivityType, CookingState, LoggingMethod, MealType } from '@calopace/shared';
import type {
  DailyEnergyLevel,
  DailyHungerLevel,
  DailySleepQuality,
  DailySorenessLevel,
} from '@calopace/engine';

export type SyncTableName =
  | 'workout_sessions'
  | 'food_logs'
  | 'water_logs'
  | 'weight_logs'
  | 'checkins'
  | 'daily_checkins'
  | 'set_logs'
  | 'custom_meals'
  | 'favorites'
  | 'cardio_logs'
  | 'daily_activity';

/** Ordered so parent workout_sessions always flush before child set_logs. */
export const SYNC_TABLE_FLUSH_ORDER: readonly SyncTableName[] = [
  'workout_sessions',
  'food_logs',
  'water_logs',
  'weight_logs',
  'checkins',
  'daily_checkins',
  'set_logs',
  'custom_meals',
  'favorites',
  'cardio_logs',
  'daily_activity',
] as const;

export type SyncOperation = 'upsert' | 'delete';
export type SyncQueueStatus = 'pending' | 'failed';
export type OverallSyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export type UiMealSlot = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
export type UiFoodMethod =
  'Manual log' | 'Household measure' | 'Photo scan verified' | 'AI Coach' | 'AI Coach swap';

export interface LocalFoodLogRow {
  id: string;
  user_id: string;
  day: string;
  meal_type: MealType;
  food_id: string | null;
  food_name: string;
  servings_logged: number;
  serving_unit: string;
  serving_grams: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  method: LoggingMethod;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface LocalWaterLogRow {
  id: string;
  user_id: string;
  day: string;
  amount_ml: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface LocalWeightLogRow {
  id: string;
  user_id: string;
  day: string;
  weight_kg: number;
  waist_cm: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface LocalCheckinRow {
  id: string;
  user_id: string;
  day: string;
  weight_kg: number | null;
  waist_cm: number | null;
  energy_rating: number;
  hunger_rating: number;
  soreness_rating: number;
  adherence_percent: number;
  previous_calories: number | null;
  proposed_calories: number | null;
  accepted: boolean;
  reason: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface LocalDailyCheckinRow {
  id: string;
  user_id: string;
  local_date: string;
  energy_level: DailyEnergyLevel;
  hunger_level: DailyHungerLevel;
  soreness_level: DailySorenessLevel;
  sleep_quality: DailySleepQuality | null;
  skipped: boolean;
  training_volume_reduction_percent: number;
  training_adjustment_reason: string | null;
  baseline_calories: number | null;
  adjusted_calories: number | null;
  calorie_delta: number;
  calorie_flex_undone: boolean;
  calorie_adjustment_reason: string | null;
  suggest_weekly_increase: boolean;
  suggested_weekly_increase_kcal: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface LocalWorkoutSessionRow {
  id: string;
  user_id: string;
  name: string;
  started_at: string;
  completed_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface LocalSetLogRow {
  id: string;
  session_id: string;
  user_id: string;
  exercise_id: string;
  set_number: number;
  weight_kg: number;
  reps: number;
  rpe: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CustomMealIngredientSpec {
  food_id: string | null;
  name: string;
  grams: number;
  serving_unit: string;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  fiber_per_100g: number;
}

export interface CustomMealPayload {
  kind: 'meal' | 'recipe' | 'custom_food';
  servings: number;
  items: CustomMealIngredientSpec[];
  cookingState?: CookingState;
  servingName?: string;
  servingGrams?: number;
}

export interface LocalCardioLogRow {
  id: string;
  user_id: string;
  day: string;
  activity_type: CardioActivityType;
  duration_minutes: number;
  distance_km: number | null;
  estimated_calories: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface LocalDailyActivityRow {
  id: string;
  user_id: string;
  day: string;
  steps: number;
  source: 'health_connect' | 'healthkit' | 'manual';
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface LocalCustomMealRow {
  id: string;
  user_id: string;
  name: string;
  ingredients_json: string;
  total_calories: number;
  total_protein: number;
  total_carbs: number;
  total_fat: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface LocalFavoriteRow {
  id: string;
  user_id: string;
  item_type: 'food' | 'exercise' | 'meal';
  item_id: string;
  metadata_json: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface SyncQueueItemRow {
  id: string;
  user_id: string;
  table_name: SyncTableName;
  record_id: string;
  operation: SyncOperation;
  payload_json: string;
  client_updated_at: string;
  status: SyncQueueStatus;
  attempts: number;
  next_retry_at: string;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Generates an RFC 4122 v4 UUID compatible with PostgreSQL UUID columns and Hermes/Jest. */
export function generateUuid(): string {
  const gCrypto = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (gCrypto && typeof gCrypto.randomUUID === 'function') {
    return gCrypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (gCrypto && typeof gCrypto.getRandomValues === 'function') {
    gCrypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/** Formats local calendar date as YYYY-MM-DD for daily log scoping. */
export function getLocalDayString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Shifts a YYYY-MM-DD date string by deltaDays using UTC calendar arithmetic. */
export function shiftDayString(day: string, deltaDays: number): string {
  const [y, m, d] = day.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m || !d) return day;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

let lastMonotonicMs = 0;

/** Returns a strictly non-decreasing ISO timestamp to keep LWW ordering deterministic. */
export function getNextIsoTimestamp(explicitIso?: string): string {
  if (explicitIso) return explicitIso;
  const now = Date.now();
  const nextMs = now <= lastMonotonicMs ? lastMonotonicMs + 1 : now;
  lastMonotonicMs = nextMs;
  return new Date(nextMs).toISOString();
}

export function mapUiMealSlotToDb(slot: UiMealSlot): MealType {
  switch (slot) {
    case 'Breakfast':
      return 'breakfast';
    case 'Lunch':
      return 'lunch';
    case 'Dinner':
      return 'dinner';
    case 'Snack':
      return 'snack';
  }
}

export function mapDbMealTypeToUi(mealType: string): UiMealSlot {
  switch (mealType) {
    case 'breakfast':
      return 'Breakfast';
    case 'lunch':
      return 'Lunch';
    case 'dinner':
      return 'Dinner';
    default:
      return 'Snack';
  }
}

export function mapUiMethodToDb(method: UiFoodMethod): LoggingMethod {
  switch (method) {
    case 'Photo scan verified':
      return 'photo';
    case 'AI Coach':
    case 'AI Coach swap':
      return 'ai_coach';
    case 'Household measure':
      return 'quick_add';
    case 'Manual log':
    default:
      return 'manual';
  }
}

export function mapDbMethodToUi(method: string): UiFoodMethod {
  switch (method) {
    case 'photo':
      return 'Photo scan verified';
    case 'ai_coach':
      return 'AI Coach';
    case 'quick_add':
      return 'Household measure';
    case 'barcode':
    case 'manual':
    default:
      return 'Manual log';
  }
}

export function formatTimeHhMm(isoString: string): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '00:00';
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export interface WeightTrendSummary {
  currentTrendKg: number | null;
  previousTrendKg: number | null;
  latestWeightKg: number | null;
  recent7DayCount: number;
  prior7DayCount: number;
}

/**
 * Computes 7-day rolling weight averages for adaptWeekly from persisted weight_logs.
 * Falls back cleanly to earlier entries or baseline weight when fewer than 14 days exist.
 */
export function computeWeeklyTrendWeights(
  entries: ReadonlyArray<{ day: string; weightKg: number }>,
  fallbackWeightKg: number | null,
  referenceDay: string = getLocalDayString(),
): WeightTrendSummary {
  if (entries.length === 0) {
    return {
      currentTrendKg: fallbackWeightKg,
      previousTrendKg: fallbackWeightKg,
      latestWeightKg: fallbackWeightKg,
      recent7DayCount: 0,
      prior7DayCount: 0,
    };
  }

  const sorted = [...entries].sort((a, b) => a.day.localeCompare(b.day));
  const latestWeightKg = sorted[sorted.length - 1]!.weightKg;

  const recentStart = shiftDayString(referenceDay, -6);
  const priorStart = shiftDayString(referenceDay, -13);
  const priorEnd = shiftDayString(referenceDay, -7);

  const recentEntries = sorted.filter((e) => e.day >= recentStart && e.day <= referenceDay);
  const priorEntries = sorted.filter((e) => e.day >= priorStart && e.day <= priorEnd);

  const avg = (items: ReadonlyArray<{ weightKg: number }>): number => {
    const sum = items.reduce((acc, item) => acc + item.weightKg, 0);
    return Math.round((sum / items.length) * 100) / 100;
  };

  const currentTrendKg =
    recentEntries.length > 0 ? avg(recentEntries) : (latestWeightKg ?? fallbackWeightKg);

  let previousTrendKg: number | null = null;
  if (priorEntries.length > 0) {
    previousTrendKg = avg(priorEntries);
  } else {
    const olderEntries = sorted.filter((e) => e.day < recentStart);
    if (olderEntries.length > 0) {
      previousTrendKg = avg(olderEntries);
    } else if (sorted.length >= 2) {
      previousTrendKg = sorted[0]!.weightKg;
    } else {
      previousTrendKg = fallbackWeightKg ?? currentTrendKg;
    }
  }

  return {
    currentTrendKg,
    previousTrendKg,
    latestWeightKg,
    recent7DayCount: recentEntries.length,
    prior7DayCount: priorEntries.length,
  };
}
