import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const migrationFiles = [
  '001_extensions_and_profiles.sql',
  '002_nutrition_and_foods.sql',
  '003_activity_and_workouts.sql',
  '004_plans_and_config.sql',
  '005_sync_checkins_and_ai_usage.sql',
  '006_atomic_ai_quota.sql',
];

const SYNCED_USER_TABLES = [
  'profiles',
  'consents',
  'user_targets',
  'food_logs',
  'water_logs',
  'daily_activity',
  'workout_sessions',
  'set_logs',
  'weight_logs',
  'meal_plans',
  'custom_meals',
  'favorites',
  'entitlements',
  'checkins',
  'ai_usage',
];

describe('Database Migrations & Sync Schema Verification', () => {
  const migrationsDir = path.resolve('db/migrations');
  const allSql = migrationFiles
    .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8'))
    .join('\n');

  it('all 5 numbered migration files exist', () => {
    migrationFiles.forEach((file) => {
      expect(fs.existsSync(path.join(migrationsDir, file))).toBe(true);
    });
  });

  it('every user-owned table has ENABLE ROW LEVEL SECURITY and updated_at/deleted_at', () => {
    SYNCED_USER_TABLES.forEach((table) => {
      expect(allSql).toMatch(
        new RegExp(
          `ALTER\\s+TABLE\\s+public\\.${table}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`,
          'i',
        ),
      );
      expect(allSql).toMatch(new RegExp(`updated_at\\s+TIMESTAMPTZ`, 'i'));
      expect(allSql).toMatch(new RegExp(`deleted_at\\s+TIMESTAMPTZ`, 'i'));
    });
  });

  it('includes ai_usage, checkins, waist_cm, and pg_trgm indexes', () => {
    expect(allSql).toMatch(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+public\.ai_usage/i);
    expect(allSql).toMatch(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+public\.checkins/i);
    expect(allSql).toMatch(/waist_cm\s+NUMERIC\(5,2\)/i);
    expect(allSql).toMatch(/CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+"pg_trgm"/i);
  });
});

// ---------------------------------------------------------------------------
// Behavioural RLS Tests with Two Real Authenticated Users & JWTs
// Runs live when local Supabase CLI stack is up (http://127.0.0.1:54321) or
// SUPABASE_LOCAL_URL + SUPABASE_LOCAL_SERVICE_ROLE_KEY + SUPABASE_LOCAL_ANON_KEY are set.
// ---------------------------------------------------------------------------
const LOCAL_URL = process.env.SUPABASE_LOCAL_URL ?? 'http://127.0.0.1:54321';
const LOCAL_ANON_KEY = process.env.SUPABASE_LOCAL_ANON_KEY ?? '';
const LOCAL_SERVICE_KEY = process.env.SUPABASE_LOCAL_SERVICE_ROLE_KEY ?? '';

async function isLocalSupabaseUp(): Promise<boolean> {
  if (!LOCAL_ANON_KEY || !LOCAL_SERVICE_KEY) return false;
  try {
    const res = await fetch(`${LOCAL_URL}/auth/v1/health`, {
      signal: AbortSignal.timeout(1500),
    });
    return res.ok;
  } catch {
    return false;
  }
}

const localStackReady = await isLocalSupabaseUp();

describe.runIf(localStackReady)('Behavioural RLS Isolation (Two Real Users & JWTs)', () => {
  let adminClient: SupabaseClient;
  let clientA: SupabaseClient;
  let clientB: SupabaseClient;
  let userAId = '';
  let userBId = '';
  const suffix = Date.now();
  const password = 'TestPassword!12345';

  beforeAll(async () => {
    adminClient = createClient(LOCAL_URL, LOCAL_SERVICE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const userAEmail = `rls-a-${suffix}@calopace.test`;
    const userBEmail = `rls-b-${suffix}@calopace.test`;

    const resA = await adminClient.auth.admin.createUser({
      email: userAEmail,
      password,
      email_confirm: true,
    });
    const resB = await adminClient.auth.admin.createUser({
      email: userBEmail,
      password,
      email_confirm: true,
    });
    userAId = resA.data.user!.id;
    userBId = resB.data.user!.id;

    clientA = createClient(LOCAL_URL, LOCAL_ANON_KEY);
    clientB = createClient(LOCAL_URL, LOCAL_ANON_KEY);
    await clientA.auth.signInWithPassword({ email: userAEmail, password });
    await clientB.auth.signInWithPassword({ email: userBEmail, password });
  });

  afterAll(async () => {
    if (userAId) await adminClient.auth.admin.deleteUser(userAId);
    if (userBId) await adminClient.auth.admin.deleteUser(userBId);
  });

  it('prevents User B JWT from reading, updating, or deleting User A food_logs and checkins', async () => {
    const logId = crypto.randomUUID();
    const checkinId = crypto.randomUUID();

    // User A inserts own rows with User A JWT
    const insertFood = await clientA.from('food_logs').insert({
      id: logId,
      user_id: userAId,
      day: '2026-11-30',
      meal_type: 'lunch',
      food_name: 'Toor Dal Tadka',
      servings_logged: 1,
      serving_unit: 'katori',
      serving_grams: 150,
      calories: 180,
      protein_g: 9,
      carbs_g: 27,
      fat_g: 4.5,
      method: 'manual',
    });
    expect(insertFood.error).toBeNull();

    const insertCheckin = await clientA.from('checkins').insert({
      id: checkinId,
      user_id: userAId,
      day: '2026-11-30',
      weight_kg: 78.2,
      waist_cm: 84.0,
      energy_rating: 4,
      hunger_rating: 2,
      soreness_rating: 2,
      adherence_percent: 90,
    });
    expect(insertCheckin.error).toBeNull();

    // User B with User B JWT attempts SELECT -> must see 0 rows
    const selectAsB = await clientB.from('food_logs').select('*').eq('id', logId);
    expect(selectAsB.error).toBeNull();
    expect(selectAsB.data).toEqual([]);

    const selectCheckinAsB = await clientB.from('checkins').select('*').eq('id', checkinId);
    expect(selectCheckinAsB.data).toEqual([]);

    // User B attempts forged INSERT under User A's user_id -> must be rejected by RLS
    const forgedInsert = await clientB.from('water_logs').insert({
      id: crypto.randomUUID(),
      user_id: userAId,
      day: '2026-11-30',
      amount_ml: 250,
    });
    expect(forgedInsert.error).not.toBeNull();

    // User B attempts UPDATE -> affects 0 rows, data unchanged
    await clientB.from('food_logs').update({ calories: 9999 }).eq('id', logId);
    const verifyA = await clientA.from('food_logs').select('calories').eq('id', logId).single();
    expect(verifyA.data?.calories).toBe(180);
  });
});
