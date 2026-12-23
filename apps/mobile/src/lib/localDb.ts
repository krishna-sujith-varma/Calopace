import * as SQLite from 'expo-sqlite';
import { dbCategoryForCardioActivity, type CardioActivityType } from '@calopace/engine';
import {
  SYNC_TABLE_FLUSH_ORDER,
  getNextIsoTimestamp,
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
  type SyncOperation,
  type SyncQueueItemRow,
  type SyncTableName,
} from './syncTypes';
import { setActiveSearchEngineKind } from './searchIndex';

export const LOCAL_DB_NAME = 'calopace.db';

export interface TableRowMap {
  food_logs: LocalFoodLogRow;
  water_logs: LocalWaterLogRow;
  weight_logs: LocalWeightLogRow;
  checkins: LocalCheckinRow;
  daily_checkins: LocalDailyCheckinRow;
  workout_sessions: LocalWorkoutSessionRow;
  set_logs: LocalSetLogRow;
  custom_meals: LocalCustomMealRow;
  favorites: LocalFavoriteRow;
  cardio_logs: LocalCardioLogRow;
  daily_activity: LocalDailyActivityRow;
}

const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS food_logs (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  meal_type TEXT NOT NULL,
  food_id TEXT,
  food_name TEXT NOT NULL,
  servings_logged REAL NOT NULL DEFAULT 1.0,
  serving_unit TEXT NOT NULL,
  serving_grams REAL NOT NULL,
  calories INTEGER NOT NULL,
  protein_g REAL NOT NULL,
  carbs_g REAL NOT NULL,
  fat_g REAL NOT NULL,
  fiber_g REAL NOT NULL DEFAULT 0,
  method TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_local_food_logs_user_day
  ON food_logs (user_id, day, deleted_at);

CREATE TABLE IF NOT EXISTS water_logs (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  amount_ml INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_local_water_logs_user_day
  ON water_logs (user_id, day, deleted_at);

CREATE TABLE IF NOT EXISTS weight_logs (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  weight_kg REAL NOT NULL,
  waist_cm REAL,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_local_weight_logs_user_day
  ON weight_logs (user_id, day, deleted_at);

CREATE TABLE IF NOT EXISTS checkins (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  weight_kg REAL,
  waist_cm REAL,
  energy_rating INTEGER NOT NULL,
  hunger_rating INTEGER NOT NULL,
  soreness_rating INTEGER NOT NULL,
  adherence_percent INTEGER NOT NULL,
  previous_calories INTEGER,
  proposed_calories INTEGER,
  accepted INTEGER NOT NULL DEFAULT 0,
  reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_local_checkins_user_day
  ON checkins (user_id, day, deleted_at);

CREATE TABLE IF NOT EXISTS daily_checkins (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  energy_level TEXT NOT NULL,
  hunger_level TEXT NOT NULL,
  soreness_level TEXT NOT NULL,
  sleep_quality TEXT,
  skipped INTEGER NOT NULL DEFAULT 0,
  training_volume_reduction_percent INTEGER NOT NULL DEFAULT 0,
  training_adjustment_reason TEXT,
  baseline_calories INTEGER,
  adjusted_calories INTEGER,
  calorie_delta INTEGER NOT NULL DEFAULT 0,
  calorie_flex_undone INTEGER NOT NULL DEFAULT 0,
  calorie_adjustment_reason TEXT,
  suggest_weekly_increase INTEGER NOT NULL DEFAULT 0,
  suggested_weekly_increase_kcal INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_local_daily_checkins_user_date
  ON daily_checkins (user_id, local_date, deleted_at);

CREATE TABLE IF NOT EXISTS workout_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_local_workout_sessions_user
  ON workout_sessions (user_id, started_at, deleted_at);

CREATE TABLE IF NOT EXISTS set_logs (
  id TEXT PRIMARY KEY NOT NULL,
  session_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  exercise_id TEXT NOT NULL,
  set_number INTEGER NOT NULL,
  weight_kg REAL NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL,
  rpe REAL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_local_set_logs_user_session
  ON set_logs (user_id, session_id, deleted_at);

CREATE TABLE IF NOT EXISTS custom_meals (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  ingredients_json TEXT NOT NULL,
  total_calories INTEGER NOT NULL,
  total_protein REAL NOT NULL,
  total_carbs REAL NOT NULL,
  total_fat REAL NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_local_custom_meals_user
  ON custom_meals (user_id, deleted_at);

CREATE TABLE IF NOT EXISTS favorites (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  item_type TEXT NOT NULL,
  item_id TEXT NOT NULL,
  metadata_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_local_favorites_user
  ON favorites (user_id, item_type, item_id, deleted_at);

CREATE TABLE IF NOT EXISTS cardio_logs (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  activity_type TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL,
  distance_km REAL,
  estimated_calories INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_local_cardio_logs_user_day
  ON cardio_logs (user_id, day, deleted_at);

CREATE TABLE IF NOT EXISTS daily_activity (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  steps INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL CHECK (source IN ('health_connect', 'healthkit', 'manual')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  UNIQUE (user_id, day)
);
CREATE INDEX IF NOT EXISTS idx_local_daily_activity_user_day
  ON daily_activity (user_id, day, deleted_at);

CREATE TABLE IF NOT EXISTS sync_queue (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  operation TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  client_updated_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  next_retry_at TEXT NOT NULL,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, table_name, record_id)
);
CREATE INDEX IF NOT EXISTS idx_sync_queue_user_due
  ON sync_queue (user_id, status, next_retry_at);

CREATE TABLE IF NOT EXISTS sync_meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS packaged_foods_cache (
  barcode TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  calories_per_100g REAL NOT NULL,
  protein_per_100g REAL NOT NULL,
  carbs_per_100g REAL NOT NULL,
  fat_per_100g REAL NOT NULL,
  fiber_per_100g REAL NOT NULL,
  serving_size REAL NOT NULL,
  serving_unit TEXT NOT NULL,
  attribution TEXT NOT NULL,
  cached_at TEXT NOT NULL
);
`;

const TABLE_COLUMNS: Record<SyncTableName, readonly string[]> = {
  food_logs: [
    'id',
    'user_id',
    'day',
    'meal_type',
    'food_id',
    'food_name',
    'servings_logged',
    'serving_unit',
    'serving_grams',
    'calories',
    'protein_g',
    'carbs_g',
    'fat_g',
    'fiber_g',
    'method',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  water_logs: ['id', 'user_id', 'day', 'amount_ml', 'created_at', 'updated_at', 'deleted_at'],
  weight_logs: [
    'id',
    'user_id',
    'day',
    'weight_kg',
    'waist_cm',
    'notes',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  checkins: [
    'id',
    'user_id',
    'day',
    'weight_kg',
    'waist_cm',
    'energy_rating',
    'hunger_rating',
    'soreness_rating',
    'adherence_percent',
    'previous_calories',
    'proposed_calories',
    'accepted',
    'reason',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  daily_checkins: [
    'id',
    'user_id',
    'local_date',
    'energy_level',
    'hunger_level',
    'soreness_level',
    'sleep_quality',
    'skipped',
    'training_volume_reduction_percent',
    'training_adjustment_reason',
    'baseline_calories',
    'adjusted_calories',
    'calorie_delta',
    'calorie_flex_undone',
    'calorie_adjustment_reason',
    'suggest_weekly_increase',
    'suggested_weekly_increase_kcal',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  workout_sessions: [
    'id',
    'user_id',
    'name',
    'started_at',
    'completed_at',
    'notes',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  set_logs: [
    'id',
    'session_id',
    'user_id',
    'exercise_id',
    'set_number',
    'weight_kg',
    'reps',
    'rpe',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  custom_meals: [
    'id',
    'user_id',
    'name',
    'ingredients_json',
    'total_calories',
    'total_protein',
    'total_carbs',
    'total_fat',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  favorites: [
    'id',
    'user_id',
    'item_type',
    'item_id',
    'metadata_json',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  cardio_logs: [
    'id',
    'user_id',
    'day',
    'activity_type',
    'duration_minutes',
    'distance_km',
    'estimated_calories',
    'notes',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  daily_activity: [
    'id',
    'user_id',
    'day',
    'steps',
    'source',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
};

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
let dbOperationChain: Promise<void> = Promise.resolve();

/** Opens and initializes the singleton local SQLite database with schema + indexes. */
export async function getLocalDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(LOCAL_DB_NAME);
      await db.execAsync(SCHEMA_SQL);
      // Probe SQLite FTS5 availability cleanly (supported on Android/iOS Expo SQLite; falls back to prebuilt prefix index in Node/tests)
      try {
        await db.execAsync(
          `CREATE VIRTUAL TABLE IF NOT EXISTS foods_fts USING fts5(food_id UNINDEXED, display_name, raw_name, aliases, tokenize='unicode61 remove_diacritics 2');`,
        );
        setActiveSearchEngineKind('fts5');
      } catch {
        setActiveSearchEngineKind('prebuilt_prefix');
      }
      return db;
    })();
  }
  return dbPromise;
}

/** Serializes database operations so Android transactions never interleave on the shared handle. */
async function withDbLock<R>(fn: (db: SQLite.SQLiteDatabase) => Promise<R>): Promise<R> {
  const run = dbOperationChain.then(async () => {
    const db = await getLocalDatabase();
    return fn(db);
  });
  dbOperationChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

type SqliteRunner = Pick<
  SQLite.SQLiteDatabase,
  'runAsync' | 'execAsync' | 'getFirstAsync' | 'getAllAsync'
>;

async function runExclusiveDbTransaction(
  task: (txn: SqliteRunner) => Promise<void>,
): Promise<void> {
  await withDbLock(async (db) => {
    if (typeof db.withExclusiveTransactionAsync === 'function') {
      await db.withExclusiveTransactionAsync(async (txn) => {
        await task(txn);
      });
    } else {
      await db.withTransactionAsync(async () => {
        await task(db);
      });
    }
  });
}

/** Closes the SQLite handle cleanly (useful for simulated force-close restarts in tests). */
export async function closeLocalDatabase(): Promise<void> {
  await dbOperationChain.catch(() => undefined);
  if (!dbPromise) return;
  const current = dbPromise;
  dbPromise = null;
  try {
    const db = await current;
    await db.closeAsync();
  } catch {
    // Ignore close errors when handle is already closed
  }
}

function normalizeCheckinRow(raw: Record<string, unknown>): LocalCheckinRow {
  return {
    id: String(raw.id),
    user_id: String(raw.user_id),
    day: String(raw.day),
    weight_kg: raw.weight_kg !== null && raw.weight_kg !== undefined ? Number(raw.weight_kg) : null,
    waist_cm: raw.waist_cm !== null && raw.waist_cm !== undefined ? Number(raw.waist_cm) : null,
    energy_rating: Number(raw.energy_rating),
    hunger_rating: Number(raw.hunger_rating),
    soreness_rating: Number(raw.soreness_rating),
    adherence_percent: Number(raw.adherence_percent),
    previous_calories:
      raw.previous_calories !== null && raw.previous_calories !== undefined
        ? Number(raw.previous_calories)
        : null,
    proposed_calories:
      raw.proposed_calories !== null && raw.proposed_calories !== undefined
        ? Number(raw.proposed_calories)
        : null,
    accepted: Boolean(Number(raw.accepted ?? 0) || raw.accepted === true),
    reason: raw.reason !== null && raw.reason !== undefined ? String(raw.reason) : null,
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
    deleted_at:
      raw.deleted_at !== null && raw.deleted_at !== undefined ? String(raw.deleted_at) : null,
  };
}

function normalizeDailyCheckinRow(raw: Record<string, unknown>): LocalDailyCheckinRow {
  return {
    id: String(raw.id),
    user_id: String(raw.user_id),
    local_date: String(raw.local_date),
    energy_level: String(raw.energy_level) as LocalDailyCheckinRow['energy_level'],
    hunger_level: String(raw.hunger_level) as LocalDailyCheckinRow['hunger_level'],
    soreness_level: String(raw.soreness_level) as LocalDailyCheckinRow['soreness_level'],
    sleep_quality:
      raw.sleep_quality !== null && raw.sleep_quality !== undefined
        ? (String(raw.sleep_quality) as NonNullable<LocalDailyCheckinRow['sleep_quality']>)
        : null,
    skipped: Boolean(Number(raw.skipped ?? 0) || raw.skipped === true),
    training_volume_reduction_percent: Number(raw.training_volume_reduction_percent ?? 0),
    training_adjustment_reason:
      raw.training_adjustment_reason !== null && raw.training_adjustment_reason !== undefined
        ? String(raw.training_adjustment_reason)
        : null,
    baseline_calories:
      raw.baseline_calories !== null && raw.baseline_calories !== undefined
        ? Number(raw.baseline_calories)
        : null,
    adjusted_calories:
      raw.adjusted_calories !== null && raw.adjusted_calories !== undefined
        ? Number(raw.adjusted_calories)
        : null,
    calorie_delta: Number(raw.calorie_delta ?? 0),
    calorie_flex_undone: Boolean(
      Number(raw.calorie_flex_undone ?? 0) || raw.calorie_flex_undone === true,
    ),
    calorie_adjustment_reason:
      raw.calorie_adjustment_reason !== null && raw.calorie_adjustment_reason !== undefined
        ? String(raw.calorie_adjustment_reason)
        : null,
    suggest_weekly_increase: Boolean(
      Number(raw.suggest_weekly_increase ?? 0) || raw.suggest_weekly_increase === true,
    ),
    suggested_weekly_increase_kcal:
      raw.suggested_weekly_increase_kcal !== null &&
      raw.suggested_weekly_increase_kcal !== undefined
        ? Number(raw.suggested_weekly_increase_kcal)
        : null,
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
    deleted_at:
      raw.deleted_at !== null && raw.deleted_at !== undefined ? String(raw.deleted_at) : null,
  };
}

function toSqliteBindValues<T extends SyncTableName>(
  table: T,
  row: TableRowMap[T],
): Array<string | number | null> {
  const cols = TABLE_COLUMNS[table];
  const rec = row as unknown as Record<string, unknown>;
  return cols.map((col) => {
    const val = rec[col];
    if (val === undefined || val === null) return null;
    if (typeof val === 'boolean') return val ? 1 : 0;
    if (typeof val === 'number' || typeof val === 'string') return val;
    return String(val);
  });
}

/** Converts a local SQLite row into a clean Supabase upsert payload matching Postgres columns. */
export function buildSupabasePayload<T extends SyncTableName>(
  table: T,
  row: TableRowMap[T],
): Record<string, unknown> {
  if (table === 'food_logs') {
    const food = row as LocalFoodLogRow;
    return {
      id: food.id,
      user_id: food.user_id,
      day: food.day,
      meal_type: food.meal_type,
      food_id:
        food.food_id &&
        (food.food_id.startsWith('11000000-') || food.food_id.startsWith('f0000001-'))
          ? food.food_id
          : null,
      food_name: food.food_name,
      servings_logged: food.servings_logged,
      serving_unit: food.serving_unit,
      serving_grams: food.serving_grams,
      calories: Math.round(food.calories),
      protein_g: food.protein_g,
      carbs_g: food.carbs_g,
      fat_g: food.fat_g,
      method: food.method,
      created_at: food.created_at,
      updated_at: food.updated_at,
      deleted_at: food.deleted_at,
    };
  }
  if (table === 'checkins') {
    const c = row as LocalCheckinRow;
    return {
      ...c,
      accepted: Boolean(c.accepted),
    };
  }
  if (table === 'daily_checkins') {
    const dc = row as LocalDailyCheckinRow;
    return {
      ...dc,
      skipped: Boolean(dc.skipped),
      calorie_flex_undone: Boolean(dc.calorie_flex_undone),
      suggest_weekly_increase: Boolean(dc.suggest_weekly_increase),
    };
  }
  if (table === 'custom_meals') {
    const meal = row as LocalCustomMealRow;
    let parsedIngredients: unknown = {};
    try {
      parsedIngredients = JSON.parse(meal.ingredients_json);
    } catch {
      parsedIngredients = {};
    }
    return {
      id: meal.id,
      user_id: meal.user_id,
      name: meal.name,
      ingredients: parsedIngredients,
      total_calories: Math.round(meal.total_calories),
      total_protein: meal.total_protein,
      total_carbs: meal.total_carbs,
      total_fat: meal.total_fat,
      created_at: meal.created_at,
      updated_at: meal.updated_at,
      deleted_at: meal.deleted_at,
    };
  }
  if (table === 'favorites') {
    const fav = row as LocalFavoriteRow;
    let parsedMeta: unknown = null;
    try {
      parsedMeta = fav.metadata_json ? JSON.parse(fav.metadata_json) : null;
    } catch {
      parsedMeta = null;
    }
    return {
      id: fav.id,
      user_id: fav.user_id,
      item_type: fav.item_type,
      item_id: fav.item_id,
      metadata: parsedMeta,
      created_at: fav.created_at,
      updated_at: fav.updated_at,
      deleted_at: fav.deleted_at,
    };
  }
  if (table === 'cardio_logs') {
    const cardio = row as LocalCardioLogRow;
    return {
      ...(cardio as unknown as Record<string, unknown>),
      activity_type: dbCategoryForCardioActivity(cardio.activity_type as CardioActivityType),
    };
  }
  return { ...(row as unknown as Record<string, unknown>) };
}

function buildUpsertSql(table: SyncTableName): string {
  const cols = TABLE_COLUMNS[table];
  const placeholders = cols.map(() => '?').join(', ');
  const updateAssignments = cols
    .filter((c) => c !== 'id' && c !== 'user_id' && c !== 'created_at')
    .map((c) => `${c} = excluded.${c}`)
    .join(', ');
  return `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders}) ON CONFLICT(id) DO UPDATE SET ${updateAssignments}`;
}

export function compareIsoTimestamps(a: string, b: string): number {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (Number.isFinite(ta) && Number.isFinite(tb)) {
    return ta - tb;
  }
  return a.localeCompare(b);
}

/**
 * Persists a local mutation and enqueues it in sync_queue inside a single SQLite transaction.
 * Deduplicates rapid offline updates to the same (user_id, table_name, record_id).
 */
export async function writeLocalRowsAndEnqueue<T extends SyncTableName>(
  table: T,
  rows: ReadonlyArray<TableRowMap[T]>,
  operation?: SyncOperation,
): Promise<void> {
  if (rows.length === 0) return;
  const sql = buildUpsertSql(table);
  const queueSql = `INSERT INTO sync_queue (
         id, user_id, table_name, record_id, operation, payload_json,
         client_updated_at, status, attempts, next_retry_at, last_error, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?, NULL, ?, ?)
       ON CONFLICT(user_id, table_name, record_id) DO UPDATE SET
         operation = excluded.operation,
         payload_json = excluded.payload_json,
         client_updated_at = excluded.client_updated_at,
         status = 'pending',
         next_retry_at = excluded.next_retry_at,
         last_error = NULL,
         updated_at = excluded.updated_at`;

  await runExclusiveDbTransaction(async (txn) => {
    for (const row of rows) {
      const op: SyncOperation = operation ?? (row.deleted_at ? 'delete' : 'upsert');
      const values = toSqliteBindValues(table, row);
      const remotePayload = buildSupabasePayload(table, row);
      const queueId = `${table}:${row.id}`;
      const nowIso = row.updated_at;
      await txn.runAsync(sql, values);
      await txn.runAsync(queueSql, [
        queueId,
        row.user_id,
        table,
        row.id,
        op,
        JSON.stringify(remotePayload),
        row.updated_at,
        nowIso,
        nowIso,
        nowIso,
      ]);
    }
  });
}

export async function writeLocalRowAndEnqueue<T extends SyncTableName>(
  table: T,
  row: TableRowMap[T],
  operation: SyncOperation = row.deleted_at ? 'delete' : 'upsert',
): Promise<void> {
  await writeLocalRowsAndEnqueue(table, [row], operation);
}

async function updateDeletedAtAndEnqueue<T extends SyncTableName>(
  table: T,
  userId: string,
  recordId: string,
  deletedAt: string | null,
  timestampIso?: string,
): Promise<boolean> {
  const existing = await withDbLock((db) =>
    db.getFirstAsync<Record<string, unknown>>(
      `SELECT * FROM ${table} WHERE id = ? AND user_id = ?`,
      [recordId, userId],
    ),
  );
  if (!existing) return false;

  const ts = getNextIsoTimestamp(timestampIso);
  const parsed =
    table === 'checkins'
      ? (normalizeCheckinRow(existing) as unknown as TableRowMap[T])
      : table === 'daily_checkins'
        ? (normalizeDailyCheckinRow(existing) as unknown as TableRowMap[T])
        : (existing as unknown as TableRowMap[T]);
  const updated: TableRowMap[T] = {
    ...parsed,
    updated_at: ts,
    deleted_at: deletedAt,
  };
  await writeLocalRowAndEnqueue(table, updated, deletedAt ? 'delete' : 'upsert');
  return true;
}

/**
 * Applies a soft delete (deleted_at) locally using LWW timestamp ordering and queues sync.
 */
export async function softDeleteLocalRowAndEnqueue<T extends SyncTableName>(
  table: T,
  userId: string,
  recordId: string,
  deletedAtIso?: string,
): Promise<boolean> {
  const ts = getNextIsoTimestamp(deletedAtIso);
  return updateDeletedAtAndEnqueue(table, userId, recordId, ts, ts);
}

/**
 * Restores a previously soft-deleted row (for Undo actions) and queues LWW upsert.
 */
export async function restoreSoftDeletedRowAndEnqueue<T extends SyncTableName>(
  table: T,
  userId: string,
  recordId: string,
): Promise<boolean> {
  return updateDeletedAtAndEnqueue(table, userId, recordId, null);
}

/**
 * Merges a remote row from Supabase into local SQLite using Last-Write-Wins (updated_at).
 * Returns 'applied' when remote overwrote or inserted locally, 'kept_local' when local was newer.
 */
export async function mergeRemoteRowLww<T extends SyncTableName>(
  table: T,
  userId: string,
  rawRemote: Record<string, unknown>,
): Promise<'applied' | 'kept_local'> {
  if (String(rawRemote.user_id ?? '') !== userId) {
    return 'kept_local';
  }

  const recordId = String(rawRemote.id);
  const existing = await withDbLock((db) =>
    db.getFirstAsync<Record<string, unknown>>(
      table === 'food_logs'
        ? `SELECT id, updated_at, fiber_g FROM ${table} WHERE id = ? AND user_id = ?`
        : `SELECT id, updated_at FROM ${table} WHERE id = ? AND user_id = ?`,
      [recordId, userId],
    ),
  );

  const remoteUpdatedAt = String(rawRemote.updated_at ?? rawRemote.created_at ?? '');
  if (existing) {
    const localUpdatedAt = String(existing.updated_at ?? '');
    if (compareIsoTimestamps(localUpdatedAt, remoteUpdatedAt) > 0) {
      return 'kept_local';
    }
  }

  const normalized: Record<string, unknown> = { ...rawRemote };
  if (table === 'food_logs' && normalized.fiber_g === undefined) {
    normalized.fiber_g = existing?.fiber_g ?? 0;
  }
  if (table === 'checkins') {
    normalized.accepted = Boolean(normalized.accepted);
  }
  if (table === 'daily_checkins') {
    normalized.skipped = Boolean(normalized.skipped);
    normalized.calorie_flex_undone = Boolean(normalized.calorie_flex_undone);
    normalized.suggest_weekly_increase = Boolean(normalized.suggest_weekly_increase);
  }
  if (table === 'custom_meals' && normalized.ingredients_json === undefined) {
    normalized.ingredients_json = JSON.stringify(rawRemote.ingredients ?? {});
  }
  if (table === 'favorites' && normalized.metadata_json === undefined) {
    normalized.metadata_json =
      rawRemote.metadata !== undefined && rawRemote.metadata !== null
        ? JSON.stringify(rawRemote.metadata)
        : null;
  }

  const sql = buildUpsertSql(table);
  const values = toSqliteBindValues(table, normalized as unknown as TableRowMap[T]);

  await runExclusiveDbTransaction(async (txn) => {
    await txn.runAsync(sql, values);
    await txn.runAsync(
      `DELETE FROM sync_queue
       WHERE user_id = ? AND table_name = ? AND record_id = ? AND client_updated_at <= ?`,
      [userId, table, recordId, remoteUpdatedAt],
    );
  });

  return 'applied';
}

/** Reads active rows for one user from a local table (never returning deleted or other users' rows). */
export async function queryActiveUserRows<T extends SyncTableName>(
  table: T,
  userId: string,
  options?: { day?: string; orderBy?: string },
): Promise<Array<TableRowMap[T]>> {
  const conditions = ['user_id = ?', 'deleted_at IS NULL'];
  const params: Array<string | number> = [userId];
  if (options?.day) {
    conditions.push(table === 'daily_checkins' ? 'local_date = ?' : 'day = ?');
    params.push(options.day);
  }
  const orderClause = options?.orderBy ? ` ORDER BY ${options.orderBy}` : '';
  const rows = await withDbLock((db) =>
    db.getAllAsync<Record<string, unknown>>(
      `SELECT * FROM ${table} WHERE ${conditions.join(' AND ')}${orderClause}`,
      params,
    ),
  );
  if (table === 'checkins') {
    return rows.map((r) => normalizeCheckinRow(r)) as Array<TableRowMap[T]>;
  }
  if (table === 'daily_checkins') {
    return rows.map((r) => normalizeDailyCheckinRow(r)) as Array<TableRowMap[T]>;
  }
  return rows as unknown as Array<TableRowMap[T]>;
}

/** Reads all rows (including soft-deleted) for one user from a local table. */
export async function queryAllUserRows<T extends SyncTableName>(
  table: T,
  userId: string,
): Promise<Array<TableRowMap[T]>> {
  const rows = await withDbLock((db) =>
    db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${table} WHERE user_id = ?`, [userId]),
  );
  if (table === 'checkins') {
    return rows.map((r) => normalizeCheckinRow(r)) as Array<TableRowMap[T]>;
  }
  if (table === 'daily_checkins') {
    return rows.map((r) => normalizeDailyCheckinRow(r)) as Array<TableRowMap[T]>;
  }
  return rows as unknown as Array<TableRowMap[T]>;
}

/** Batch-reads active rows across all synced tables in ONE lock acquisition for fast hydration. */
export async function queryActiveActivitySnapshotBatch(
  userId: string,
  todayDay: string,
): Promise<{
  allFoodRows: TableRowMap['food_logs'][];
  waterRows: TableRowMap['water_logs'][];
  weightRows: TableRowMap['weight_logs'][];
  checkinRows: TableRowMap['checkins'][];
  dailyCheckinRows: TableRowMap['daily_checkins'][];
  sessionRows: TableRowMap['workout_sessions'][];
  setRows: TableRowMap['set_logs'][];
  customMealRows: TableRowMap['custom_meals'][];
  favoriteRows: TableRowMap['favorites'][];
  cardioRows: TableRowMap['cardio_logs'][];
  dailyActivityRows: TableRowMap['daily_activity'][];
}> {
  return withDbLock(async (db) => {
    const [
      allFoodRows,
      waterRows,
      weightRows,
      rawCheckins,
      rawDailyCheckins,
      sessionRows,
      setRows,
      customMealRows,
      favoriteRows,
      cardioRows,
      dailyActivityRows,
    ] = await Promise.all([
      db.getAllAsync<TableRowMap['food_logs']>(
        `SELECT * FROM food_logs WHERE user_id = ? AND deleted_at IS NULL ORDER BY created_at DESC`,
        [userId],
      ),
      db.getAllAsync<TableRowMap['water_logs']>(
        `SELECT * FROM water_logs WHERE user_id = ? AND deleted_at IS NULL AND day = ? ORDER BY created_at DESC`,
        [userId, todayDay],
      ),
      db.getAllAsync<TableRowMap['weight_logs']>(
        `SELECT * FROM weight_logs WHERE user_id = ? AND deleted_at IS NULL ORDER BY day ASC, created_at ASC`,
        [userId],
      ),
      db.getAllAsync<Record<string, unknown>>(
        `SELECT * FROM checkins WHERE user_id = ? AND deleted_at IS NULL ORDER BY day DESC, created_at DESC`,
        [userId],
      ),
      db.getAllAsync<Record<string, unknown>>(
        `SELECT * FROM daily_checkins WHERE user_id = ? AND deleted_at IS NULL ORDER BY local_date DESC, created_at DESC`,
        [userId],
      ),
      db.getAllAsync<TableRowMap['workout_sessions']>(
        `SELECT * FROM workout_sessions WHERE user_id = ? AND deleted_at IS NULL ORDER BY started_at DESC`,
        [userId],
      ),
      db.getAllAsync<TableRowMap['set_logs']>(
        `SELECT * FROM set_logs WHERE user_id = ? AND deleted_at IS NULL ORDER BY set_number ASC, created_at ASC`,
        [userId],
      ),
      db.getAllAsync<TableRowMap['custom_meals']>(
        `SELECT * FROM custom_meals WHERE user_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC`,
        [userId],
      ),
      db.getAllAsync<TableRowMap['favorites']>(
        `SELECT * FROM favorites WHERE user_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC`,
        [userId],
      ),
      db.getAllAsync<TableRowMap['cardio_logs']>(
        `SELECT * FROM cardio_logs WHERE user_id = ? AND deleted_at IS NULL ORDER BY day DESC, created_at DESC`,
        [userId],
      ),
      db.getAllAsync<TableRowMap['daily_activity']>(
        `SELECT * FROM daily_activity WHERE user_id = ? AND deleted_at IS NULL ORDER BY day ASC`,
        [userId],
      ),
    ]);
    return {
      allFoodRows,
      waterRows,
      weightRows,
      checkinRows: rawCheckins.map(normalizeCheckinRow),
      dailyCheckinRows: rawDailyCheckins.map(normalizeDailyCheckinRow),
      sessionRows,
      setRows,
      customMealRows,
      favoriteRows,
      cardioRows,
      dailyActivityRows,
    };
  });
}

export async function getTotalPendingQueueCount(userId: string): Promise<number> {
  const row = await withDbLock((db) =>
    db.getFirstAsync<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM sync_queue WHERE user_id = ?`, [
      userId,
    ]),
  );
  return Number(row?.cnt ?? 0);
}

export async function getDueQueueItems(
  userId: string,
  nowIso: string,
  forceAll = false,
): Promise<SyncQueueItemRow[]> {
  const rows = await withDbLock((db) =>
    forceAll
      ? db.getAllAsync<SyncQueueItemRow>(
          `SELECT * FROM sync_queue WHERE user_id = ? ORDER BY client_updated_at ASC`,
          [userId],
        )
      : db.getAllAsync<SyncQueueItemRow>(
          `SELECT * FROM sync_queue WHERE user_id = ? AND next_retry_at <= ? ORDER BY client_updated_at ASC`,
          [userId, nowIso],
        ),
  );

  const orderIndex = new Map<SyncTableName, number>(
    SYNC_TABLE_FLUSH_ORDER.map((tbl, idx) => [tbl, idx]),
  );
  return [...rows].sort((a, b) => {
    const rankDiff = (orderIndex.get(a.table_name) ?? 99) - (orderIndex.get(b.table_name) ?? 99);
    if (rankDiff !== 0) return rankDiff;
    return compareIsoTimestamps(a.client_updated_at, b.client_updated_at);
  });
}

export async function markQueueItemSyncedIfUnchanged(
  userId: string,
  tableName: SyncTableName,
  recordId: string,
  pushedUpdatedAt: string,
): Promise<void> {
  await withDbLock((db) =>
    db.runAsync(
      `DELETE FROM sync_queue
       WHERE user_id = ? AND table_name = ? AND record_id = ? AND client_updated_at = ?`,
      [userId, tableName, recordId, pushedUpdatedAt],
    ),
  );
}

export async function markQueueItemFailedWithBackoff(
  userId: string,
  tableName: SyncTableName,
  recordId: string,
  attempts: number,
  nextRetryAtIso: string,
  errorMessage: string,
): Promise<void> {
  const nowIso = new Date().toISOString();
  await withDbLock((db) =>
    db.runAsync(
      `UPDATE sync_queue
       SET status = 'failed',
           attempts = ?,
           next_retry_at = ?,
           last_error = ?,
           updated_at = ?
       WHERE user_id = ? AND table_name = ? AND record_id = ?`,
      [attempts, nextRetryAtIso, errorMessage.slice(0, 400), nowIso, userId, tableName, recordId],
    ),
  );
}

export async function getSyncMeta(key: string): Promise<string | null> {
  const row = await withDbLock((db) =>
    db.getFirstAsync<{ value: string }>(`SELECT value FROM sync_meta WHERE key = ?`, [key]),
  );
  return row?.value ?? null;
}

export async function setSyncMeta(key: string, value: string): Promise<void> {
  await withDbLock((db) =>
    db.runAsync(
      `INSERT INTO sync_meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [key, value],
    ),
  );
}

/** Wipes EVERY row across all local tables, sync_queue, and sync_meta on sign-out or user switch. */
export async function wipeLocalDatabase(): Promise<void> {
  await runExclusiveDbTransaction(async (txn) => {
    for (const table of SYNC_TABLE_FLUSH_ORDER) {
      await txn.runAsync(`DELETE FROM ${table}`);
    }
    await txn.runAsync('DELETE FROM sync_queue');
    await txn.runAsync('DELETE FROM sync_meta');
  });
}

/** Diagnostic count of total rows across all local user data tables (for isolation verification). */
export async function getLocalDatabaseRowCounts(): Promise<Record<string, number>> {
  return withDbLock(async (db) => {
    const counts: Record<string, number> = {};
    for (const table of [...SYNC_TABLE_FLUSH_ORDER, 'sync_queue', 'sync_meta']) {
      const row = await db.getFirstAsync<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM ${table}`);
      counts[table] = Number(row?.cnt ?? 0);
    }
    return counts;
  });
}

export interface PackagedFoodCacheRow {
  barcode: string;
  name: string;
  brand: string;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  fiber_per_100g: number;
  serving_size: number;
  serving_unit: string;
  attribution: string;
  cached_at: string;
}

/** Caches a packaged food ONLY when the user logs it (separate from verified foods). */
export async function upsertPackagedFoodCache(
  item: Omit<PackagedFoodCacheRow, 'cached_at'>,
): Promise<void> {
  const nowIso = new Date().toISOString();
  await withDbLock((db) =>
    db.runAsync(
      `INSERT INTO packaged_foods_cache (
         barcode, name, brand, calories_per_100g, protein_per_100g, carbs_per_100g,
         fat_per_100g, fiber_per_100g, serving_size, serving_unit, attribution, cached_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(barcode) DO UPDATE SET
         name = excluded.name,
         brand = excluded.brand,
         calories_per_100g = excluded.calories_per_100g,
         protein_per_100g = excluded.protein_per_100g,
         carbs_per_100g = excluded.carbs_per_100g,
         fat_per_100g = excluded.fat_per_100g,
         fiber_per_100g = excluded.fiber_per_100g,
         serving_size = excluded.serving_size,
         serving_unit = excluded.serving_unit,
         attribution = excluded.attribution,
         cached_at = excluded.cached_at`,
      [
        item.barcode,
        item.name,
        item.brand,
        item.calories_per_100g,
        item.protein_per_100g,
        item.carbs_per_100g,
        item.fat_per_100g,
        item.fiber_per_100g,
        item.serving_size,
        item.serving_unit,
        item.attribution,
        nowIso,
      ],
    ),
  );
}

export async function getCachedPackagedFood(barcode: string): Promise<PackagedFoodCacheRow | null> {
  return withDbLock(async (db) => {
    const row = await db.getFirstAsync<PackagedFoodCacheRow>(
      'SELECT * FROM packaged_foods_cache WHERE barcode = ?',
      [barcode],
    );
    return row ?? null;
  });
}

export async function getLocalDailyActivityByDay(
  userId: string,
  day: string,
): Promise<LocalDailyActivityRow | null> {
  return withDbLock(async (db) => {
    const row = await db.getFirstAsync<LocalDailyActivityRow>(
      'SELECT * FROM daily_activity WHERE user_id = ? AND day = ? AND deleted_at IS NULL',
      [userId, day.slice(0, 10)],
    );
    return row ?? null;
  });
}

export async function getLocalDailyActivityForUser(
  userId: string,
): Promise<LocalDailyActivityRow[]> {
  return withDbLock(async (db) => {
    return db.getAllAsync<LocalDailyActivityRow>(
      'SELECT * FROM daily_activity WHERE user_id = ? AND deleted_at IS NULL ORDER BY day ASC',
      [userId],
    );
  });
}
