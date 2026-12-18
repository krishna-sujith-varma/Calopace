import 'dotenv/config';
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
  '007_rls_and_security_hardening.sql',
  '008_nullable_blocked_targets_and_safety_flags.sql',
  '009_training_experience_and_split.sql',
  '010_ai_coach_food_log_method.sql',
  '011_cooking_state_cardio_and_exercises.sql',
  '012_harden_cardio_logs_anon_revoke.sql',
  '013_diet_cuisines_allergens_and_trust.sql',
  '014_local_date_on_logs.sql',
  '015_user_timezone_local_date.sql',
  '016_daily_checkins.sql',
  '017_weigh_in_cadence.sql',
];

const USER_TABLES = [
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
  'daily_checkins',
  'cardio_logs',
  'user_foods',
  'ai_usage',
] as const;

const CATALOG_TABLES = ['foods', 'exercises', 'remote_config'] as const;

describe('Database Migrations & Sync Schema Verification', () => {
  const migrationsDir = path.resolve('db/migrations');
  const allSql = migrationFiles
    .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8'))
    .join('\n');

  it('all numbered migration files exist', () => {
    migrationFiles.forEach((file) => {
      expect(fs.existsSync(path.join(migrationsDir, file))).toBe(true);
    });
  });

  it('every user-owned table has ENABLE ROW LEVEL SECURITY and updated_at/deleted_at', () => {
    USER_TABLES.forEach((table) => {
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

  it('includes ai_usage, checkins, waist_cm, pg_trgm indexes, 007 hardening, and 008 nullable blocked targets & safety flags', () => {
    expect(allSql).toMatch(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+public\.ai_usage/i);
    expect(allSql).toMatch(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+public\.checkins/i);
    expect(allSql).toMatch(/waist_cm\s+NUMERIC\(5,2\)/i);
    expect(allSql).toMatch(/CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+"pg_trgm"/i);
    expect(allSql).toMatch(/WITH\s+CHECK\s+\(auth\.uid\(\)\s*=\s*id\)/i);
    expect(allSql).toMatch(/SET\s+search_path\s*=\s*public/i);
    expect(allSql).toMatch(/ALTER\s+COLUMN\s+calories\s+DROP\s+NOT\s+NULL/i);
    expect(allSql).toMatch(/screening_status\s+TEXT/i);
    expect(allSql).toMatch(/eating_disorder_history\s+BOOLEAN/i);
    expect(allSql).toMatch(/pregnancy_or_nursing\s+BOOLEAN/i);
    expect(allSql).toMatch(/medical_conditions\s+TEXT\[\]/i);
    expect(allSql).toMatch(/injuries\s+TEXT\[\]/i);
    expect(allSql).toMatch(/training_experience\s+TEXT/i);
    expect(allSql).toMatch(/session_minutes\s+INT/i);
    expect(allSql).toMatch(/equipment\s+TEXT\[\]/i);
    expect(allSql).toMatch(/selected_split\s+TEXT/i);
    expect(allSql).toMatch(/'ai_coach'/i);
    expect(allSql).toMatch(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+public\.cardio_logs/i);
    expect(allSql).toMatch(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+public\.user_foods/i);
    expect(allSql).toMatch(/cooking_state/i);
    expect(allSql).toMatch(/trust_level/i);
    expect(allSql).toMatch(/country_code\s+TEXT/i);
    expect(allSql).toMatch(/diet_type\s+TEXT/i);
    expect(allSql).toMatch(/allergens\s+TEXT\[\]/i);
    expect(allSql).toMatch(/weight_unit\s+TEXT/i);
  });
});

// ---------------------------------------------------------------------------
// Live Behavioural RLS + Account Deletion Tests (Two Users + Anon)
// Uses local stack if SUPABASE_LOCAL_* is set, otherwise DEV project from .env.
// Skipped ONLY in CI when no database secrets exist.
// ---------------------------------------------------------------------------
const TARGET_URL =
  process.env.SUPABASE_LOCAL_URL ??
  process.env.SUPABASE_URL ??
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  '';
const ANON_KEY =
  process.env.SUPABASE_LOCAL_ANON_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
const SERVICE_KEY =
  process.env.SUPABASE_LOCAL_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const liveDbConfigured = Boolean(TARGET_URL && ANON_KEY && SERVICE_KEY);
const skipOnlyInCI = process.env.CI === 'true' && !liveDbConfigured;

describe.skipIf(skipOnlyInCI)(
  'Live Behavioural RLS Isolation (User A, User B, Anon) & Account Deletion',
  { timeout: 60000 },
  () => {
    let adminClient: SupabaseClient;
    let anonClient: SupabaseClient;
    let clientA: SupabaseClient;
    let clientB: SupabaseClient;
    let userAId = '';
    let userBId = '';
    let sampleExerciseId = '';
    let sampleFoodId = '';
    const suffix = Date.now();
    const password = 'TestPassword!12345';

    beforeAll(async () => {
      expect(liveDbConfigured).toBe(true);

      adminClient = createClient(TARGET_URL, SERVICE_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      anonClient = createClient(TARGET_URL, ANON_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      const userAEmail = `rls-a-${suffix}@calopace.test`;
      const userBEmail = `rls-b-${suffix}@calopace.test`;

      const resA = await adminClient.auth.admin.createUser({
        email: userAEmail,
        password,
        email_confirm: true,
      });
      expect(resA.error).toBeNull();
      userAId = resA.data.user!.id;

      const resB = await adminClient.auth.admin.createUser({
        email: userBEmail,
        password,
        email_confirm: true,
      });
      expect(resB.error).toBeNull();
      userBId = resB.data.user!.id;

      clientA = createClient(TARGET_URL, ANON_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      clientB = createClient(TARGET_URL, ANON_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      const signInA = await clientA.auth.signInWithPassword({ email: userAEmail, password });
      expect(signInA.error).toBeNull();
      const signInB = await clientB.auth.signInWithPassword({ email: userBEmail, password });
      expect(signInB.error).toBeNull();

      const exRes = await adminClient.from('exercises').select('id').limit(1).single();
      expect(exRes.error).toBeNull();
      sampleExerciseId = exRes.data!.id as string;

      const foodRes = await adminClient.from('foods').select('id').limit(1).single();
      expect(foodRes.error).toBeNull();
      sampleFoodId = foodRes.data!.id as string;
    }, 60000);

    afterAll(async () => {
      if (userAId) await adminClient.auth.admin.deleteUser(userAId);
      if (userBId) await adminClient.auth.admin.deleteUser(userBId);
    }, 60000);

    it('read-only catalog tables (foods, exercises, remote_config) allow SELECT, block writes, and remote_config holds zero secrets', async () => {
      for (const tbl of CATALOG_TABLES) {
        const readAnon = await anonClient.from(tbl).select('*').limit(5);
        expect(readAnon.error).toBeNull();
        expect(readAnon.data && readAnon.data.length).toBeGreaterThan(0);

        const readA = await clientA.from(tbl).select('*').limit(5);
        expect(readA.error).toBeNull();
        expect(readA.data && readA.data.length).toBeGreaterThan(0);
      }

      // Confirm remote_config contains only public app flags/floors and zero secrets
      const rc = await adminClient.from('remote_config').select('key, value');
      expect(rc.error).toBeNull();
      const serialized = JSON.stringify(rc.data ?? []).toLowerCase();
      expect(serialized).not.toMatch(/secret|password|service_role|api_key|token|sb_/);

      // Authenticated and anon writes to catalog tables must fail
      const writeFoodA = await clientA.from('foods').insert({
        name: 'Tamper Food',
        calories: 100,
        protein_g: 5,
        carbs_g: 10,
        fat_g: 2,
        source: 'custom',
      });
      expect(writeFoodA.error).not.toBeNull();

      const writeExAnon = await anonClient.from('exercises').insert({
        name: 'Tamper Exercise',
        category: 'strength',
        primary_muscle: 'chest',
        equipment: 'body only',
      });
      expect(writeExAnon.error).not.toBeNull();

      const writeConfigA = await clientA.from('remote_config').insert({
        key: `tamper_${suffix}`,
        value: { evil: true },
      });
      expect(writeConfigA.error).not.toBeNull();

      const updateConfigA = await clientA
        .from('remote_config')
        .update({ value: { hacked: true } })
        .eq('key', 'quotas');
      expect(updateConfigA.error).not.toBeNull();

      const delFoodB = await clientB.from('foods').delete().eq('id', sampleFoodId);
      expect(delFoodB.error).not.toBeNull();
    });

    it('anon role is explicitly denied SELECT and INSERT on ALL 15 user tables', async () => {
      for (const tbl of USER_TABLES) {
        const selAnon = await anonClient.from(tbl).select('*').limit(1);
        expect(selAnon.error, `Expected anon SELECT error on ${tbl}`).not.toBeNull();

        const insAnon = await anonClient
          .from(tbl)
          .insert({ [tbl === 'profiles' ? 'id' : 'user_id']: userAId } as never);
        expect(insAnon.error, `Expected anon INSERT error on ${tbl}`).not.toBeNull();
      }
    });

    it('prevents User B from reading, forged-inserting, updating, or deleting User A data across all 13 client-writable user tables', async () => {
      const sessionAId = crypto.randomUUID();
      const ids = {
        profiles: userAId,
        consents: crypto.randomUUID(),
        user_targets: crypto.randomUUID(),
        food_logs: crypto.randomUUID(),
        water_logs: crypto.randomUUID(),
        daily_activity: crypto.randomUUID(),
        workout_sessions: sessionAId,
        set_logs: crypto.randomUUID(),
        weight_logs: crypto.randomUUID(),
        meal_plans: crypto.randomUUID(),
        custom_meals: crypto.randomUUID(),
        favorites: crypto.randomUUID(),
        checkins: crypto.randomUUID(),
        cardio_logs: crypto.randomUUID(),
        user_foods: crypto.randomUUID(),
      };

      const ownerCol = (tbl: string) => (tbl === 'profiles' ? 'id' : 'user_id');

      const seedRows: Array<{
        table: keyof typeof ids;
        row: Record<string, unknown>;
        updatePatch: Record<string, unknown>;
      }> = [
        {
          table: 'profiles',
          row: {
            id: userAId,
            date_of_birth: '1995-04-12',
            sex: 'male',
            height_cm: 178,
            weight_kg: 80,
            goal: 'fat_loss',
            activity_level: 'moderate',
          },
          updatePatch: { weight_kg: 99 },
        },
        {
          table: 'consents',
          row: {
            id: ids.consents,
            user_id: userAId,
            consent_type: 'health_data',
            version: '1.0',
            granted: true,
          },
          updatePatch: { granted: false },
        },
        {
          table: 'user_targets',
          row: {
            id: ids.user_targets,
            user_id: userAId,
            calories: 2100,
            protein_grams: 160,
            carbs_grams: 210,
            fat_grams: 65,
            water_ml: 2800,
            step_goal: 10000,
          },
          updatePatch: { calories: 9999 },
        },
        {
          table: 'food_logs',
          row: {
            id: ids.food_logs,
            user_id: userAId,
            day: '2026-12-01',
            meal_type: 'lunch',
            food_id: sampleFoodId,
            food_name: 'Toor Dal Tadka',
            servings_logged: 1,
            serving_unit: 'katori',
            serving_grams: 150,
            calories: 180,
            protein_g: 9,
            carbs_g: 27,
            fat_g: 4.5,
            method: 'manual',
          },
          updatePatch: { calories: 9999 },
        },
        {
          table: 'water_logs',
          row: {
            id: ids.water_logs,
            user_id: userAId,
            day: '2026-12-01',
            amount_ml: 500,
          },
          updatePatch: { amount_ml: 9999 },
        },
        {
          table: 'daily_activity',
          row: {
            id: ids.daily_activity,
            user_id: userAId,
            day: '2026-12-01',
            steps: 8500,
            source: 'manual',
          },
          updatePatch: { steps: 99999 },
        },
        {
          table: 'workout_sessions',
          row: {
            id: sessionAId,
            user_id: userAId,
            name: 'Upper Body A',
            started_at: new Date().toISOString(),
          },
          updatePatch: { name: 'Hacked Session' },
        },
        {
          table: 'set_logs',
          row: {
            id: ids.set_logs,
            session_id: sessionAId,
            user_id: userAId,
            exercise_id: sampleExerciseId,
            set_number: 1,
            weight_kg: 40,
            reps: 10,
          },
          updatePatch: { reps: 99 },
        },
        {
          table: 'weight_logs',
          row: {
            id: ids.weight_logs,
            user_id: userAId,
            day: '2026-12-01',
            weight_kg: 80.2,
            waist_cm: 84.5,
          },
          updatePatch: { weight_kg: 50 },
        },
        {
          table: 'meal_plans',
          row: {
            id: ids.meal_plans,
            user_id: userAId,
            day: '2026-12-01',
            slot: 'breakfast',
            recipe_name: 'Poha with Peanuts',
            macros: { kcal: 320, protein_g: 8 },
          },
          updatePatch: { recipe_name: 'Tampered' },
        },
        {
          table: 'custom_meals',
          row: {
            id: ids.custom_meals,
            user_id: userAId,
            name: 'Post-workout Shake',
            ingredients: [{ name: 'Whey', grams: 30 }],
            total_calories: 220,
            total_protein: 25,
            total_carbs: 15,
            total_fat: 4,
          },
          updatePatch: { total_calories: 9999 },
        },
        {
          table: 'favorites',
          row: {
            id: ids.favorites,
            user_id: userAId,
            item_type: 'food',
            item_id: sampleFoodId,
          },
          updatePatch: { metadata: { hacked: true } },
        },
        {
          table: 'checkins',
          row: {
            id: ids.checkins,
            user_id: userAId,
            day: '2026-12-01',
            weight_kg: 79.8,
            waist_cm: 84.0,
            energy_rating: 4,
            hunger_rating: 2,
            soreness_rating: 2,
            adherence_percent: 90,
          },
          updatePatch: { adherence_percent: 1 },
        },
        {
          table: 'cardio_logs',
          row: {
            id: ids.cardio_logs,
            user_id: userAId,
            day: '2026-12-01',
            activity_type: 'running',
            duration_minutes: 30,
            distance_km: 5.0,
            estimated_calories: 290,
          },
          updatePatch: { duration_minutes: 99 },
        },
        {
          table: 'user_foods',
          row: {
            id: ids.user_foods,
            user_id: userAId,
            name: 'Grandma Homemade Pongal Private',
            calories: 145,
            protein_g: 4.5,
            carbs_g: 22,
            fat_g: 4,
            fiber_g: 2,
            serving_size: 100,
            serving_unit: 'g',
            cooking_state: 'cooked',
            allergens: ['dairy'],
            trust_level: 'user',
          },
          updatePatch: { calories: 160 },
        },
      ];

      for (const item of seedRows) {
        // 1. User A inserts own row
        const insA = await clientA.from(item.table).insert(item.row);
        expect(insA.error, `Insert A failed on ${item.table}: ${insA.error?.message}`).toBeNull();

        // 2. User B SELECT -> 0 rows
        const selB = await clientB.from(item.table).select('*').eq('id', ids[item.table]);
        expect(selB.error).toBeNull();
        expect(selB.data, `User B saw User A row in ${item.table}`).toEqual([]);

        // 3. User B forged INSERT targeting User A's id/user_id -> rejected
        const forgedRow = {
          ...item.row,
          ...(item.table === 'profiles'
            ? { id: userAId }
            : { id: crypto.randomUUID(), user_id: userAId }),
        };
        const insB = await clientB.from(item.table).insert(forgedRow);
        expect(insB.error, `Forged insert succeeded on ${item.table}`).not.toBeNull();

        // 4. User B UPDATE on User A row -> 0 rows returned/affected
        const updB = await clientB
          .from(item.table)
          .update(item.updatePatch)
          .eq('id', ids[item.table])
          .select('*');
        expect(updB.data ?? [], `User B updated User A row in ${item.table}`).toEqual([]);

        // 5. User B DELETE on User A row -> 0 rows deleted, User A still sees row
        const delB = await clientB.from(item.table).delete().eq('id', ids[item.table]).select('*');
        expect(delB.data ?? [], `User B deleted User A row in ${item.table}`).toEqual([]);

        const verifyA = await clientA
          .from(item.table)
          .select(ownerCol(item.table))
          .eq('id', ids[item.table]);
        expect(verifyA.data?.length, `User A lost row on ${item.table}`).toBe(1);
      }

      // Verify Migration 007 profiles WITH CHECK: User B cannot reassign own profile id to User A's id
      const insertOwnB = await clientB.from('profiles').insert({
        id: userBId,
        date_of_birth: '1992-01-01',
        sex: 'other',
        height_cm: 170,
        weight_kg: 68,
        goal: 'maintenance',
        activity_level: 'light',
      });
      expect(insertOwnB.error).toBeNull();

      const hijackProfileId = await clientB
        .from('profiles')
        .update({ id: userAId })
        .eq('id', userBId);
      expect(hijackProfileId.error).not.toBeNull();
    });

    it('isolates server-managed user tables (entitlements, ai_usage) between User A, User B, and client writes', async () => {
      const entInsAdmin = await adminClient
        .from('entitlements')
        .insert({ user_id: userAId, tier: 'pro' })
        .select('id')
        .single();
      expect(entInsAdmin.error).toBeNull();

      const aiInsAdmin = await adminClient
        .from('ai_usage')
        .insert({ user_id: userAId, feature: 'ai_coach' })
        .select('id')
        .single();
      expect(aiInsAdmin.error).toBeNull();

      // User A can read own rows; User B sees 0 rows
      const entA = await clientA.from('entitlements').select('*').eq('user_id', userAId);
      expect(entA.data?.length).toBe(1);
      const entB = await clientB.from('entitlements').select('*').eq('user_id', userAId);
      expect(entB.data).toEqual([]);

      const aiA = await clientA.from('ai_usage').select('*').eq('user_id', userAId);
      expect(aiA.data?.length).toBe(1);
      const aiB = await clientB.from('ai_usage').select('*').eq('user_id', userAId);
      expect(aiB.data).toEqual([]);

      // Clients cannot escalate entitlements or tamper with ai_usage directly
      const entWriteA = await clientA
        .from('entitlements')
        .insert({ user_id: userAId, tier: 'pro' });
      expect(entWriteA.error).not.toBeNull();

      const aiWriteA = await clientA
        .from('ai_usage')
        .insert({ user_id: userAId, feature: 'photo_scan' });
      expect(aiWriteA.error).not.toBeNull();
    });

    it('enforces Migration 008 nullable blocked targets (NULL allowed, 0 rejected) and isolates persisted safety flags under RLS', async () => {
      const updProfileA = await clientA
        .from('profiles')
        .update({
          eating_disorder_history: true,
          pregnancy_or_nursing: false,
          medical_conditions: ['thyroid'],
          injuries: ['knee'],
          sensitive_mode: true,
        })
        .eq('id', userAId);
      expect(updProfileA.error).toBeNull();

      const readProfileB = await clientB.from('profiles').select('*').eq('id', userAId);
      expect(readProfileB.data).toEqual([]);

      const blockedNullInsert = await clientA
        .from('user_targets')
        .insert({
          user_id: userAId,
          calories: null,
          protein_grams: null,
          carbs_grams: null,
          fat_grams: null,
          water_ml: 2400,
          step_goal: 8000,
          screening_status: 'blocked',
          screening_reasons: ['eating_disorder_history'],
          is_active: true,
        })
        .select('id, calories, screening_status, screening_reasons')
        .single();
      expect(blockedNullInsert.error).toBeNull();
      expect(blockedNullInsert.data?.calories).toBeNull();
      expect(blockedNullInsert.data?.screening_status).toBe('blocked');
      expect(blockedNullInsert.data?.screening_reasons).toEqual(['eating_disorder_history']);

      const zeroBlockedReject = await clientA.from('user_targets').insert({
        user_id: userAId,
        calories: 0,
        protein_grams: 0,
        carbs_grams: 0,
        fat_grams: 0,
        water_ml: 2400,
        step_goal: 8000,
        screening_status: 'blocked',
        screening_reasons: ['eating_disorder_history'],
        is_active: false,
      });
      expect(zeroBlockedReject.error).not.toBeNull();

      const zeroOkReject = await clientA.from('user_targets').insert({
        user_id: userAId,
        calories: 0,
        protein_grams: 100,
        carbs_grams: 100,
        fat_grams: 50,
        water_ml: 2400,
        step_goal: 8000,
        screening_status: 'ok',
        screening_reasons: [],
        is_active: false,
      });
      expect(zeroOkReject.error).not.toBeNull();

      const readTargetsB = await clientB
        .from('user_targets')
        .select('id, screening_status')
        .eq('user_id', userAId);
      expect(readTargetsB.data).toEqual([]);

      // Migration 009 training experience, session minutes, equipment & split choice + Migration 013 diet/cuisine/country/weight_unit under RLS
      const trainUpdA = await clientA
        .from('profiles')
        .update({
          training_experience: 'intermediate',
          session_minutes: 45,
          equipment: ['dumbbell', 'bench'],
          selected_split: 'upper_lower',
          country_code: null,
          diet_type: 'halal',
          halal_preference: true,
          cuisines: ['middle_eastern', 'south_asian'],
          allergens: ['peanuts'],
          weight_unit: 'lb',
          weigh_in_frequency: 'weekly',
          weigh_in_day: 1,
          weigh_in_time: '07:30',
          reminder_enabled: true,
        })
        .eq('id', userAId)
        .select(
          'training_experience, session_minutes, equipment, selected_split, country_code, diet_type, halal_preference, cuisines, allergens, weight_unit, weigh_in_frequency, weigh_in_day, weigh_in_time, reminder_enabled',
        )
        .single();
      expect(trainUpdA.error).toBeNull();
      expect(trainUpdA.data?.training_experience).toBe('intermediate');
      expect(trainUpdA.data?.session_minutes).toBe(45);
      expect(trainUpdA.data?.equipment).toEqual(['dumbbell', 'bench']);
      expect(trainUpdA.data?.selected_split).toBe('upper_lower');
      expect(trainUpdA.data?.country_code).toBeNull();
      expect(trainUpdA.data?.diet_type).toBe('halal');
      expect(trainUpdA.data?.halal_preference).toBe(true);
      expect(trainUpdA.data?.cuisines).toEqual(['middle_eastern', 'south_asian']);
      expect(trainUpdA.data?.allergens).toEqual(['peanuts']);
      expect(trainUpdA.data?.weight_unit).toBe('lb');
      expect(trainUpdA.data?.weigh_in_frequency).toBe('weekly');
      expect(trainUpdA.data?.weigh_in_day).toBe(1);
      expect(trainUpdA.data?.weigh_in_time).toBe('07:30');
      expect(trainUpdA.data?.reminder_enabled).toBe(true);

      // Invalid weigh_in_frequency rejected by CHECK constraint
      const badFreqA = await clientA
        .from('profiles')
        .update({ weigh_in_frequency: 'hourly' })
        .eq('id', userAId);
      expect(badFreqA.error).not.toBeNull();

      // Invalid split value rejected by CHECK constraint
      const badSplitA = await clientA
        .from('profiles')
        .update({ selected_split: 'invalid_split' })
        .eq('id', userAId);
      expect(badSplitA.error).not.toBeNull();

      // User B cannot read User A training prefs
      const readTrainB = await clientB
        .from('profiles')
        .select('training_experience, selected_split')
        .eq('id', userAId);
      expect(readTrainB.data).toEqual([]);

      // Migration 010: food_logs accepts method = 'ai_coach' under RLS
      const aiFoodRes = await clientA.from('food_logs').insert({
        id: crypto.randomUUID(),
        user_id: userAId,
        day: '2026-12-02',
        meal_type: 'lunch',
        food_id: sampleFoodId,
        food_name: 'Toor Dal Tadka',
        servings_logged: 1,
        serving_unit: '1 standard katori',
        serving_grams: 150,
        calories: 180,
        protein_g: 9,
        carbs_g: 27,
        fat_g: 4.5,
        method: 'ai_coach',
      });
      expect(aiFoodRes.error).toBeNull();

      // Migration 016: daily_checkins strict RLS (own access OK, cross-user & anon denied)
      const dcId = crypto.randomUUID();
      const dcInsA = await clientA.from('daily_checkins').insert({
        id: dcId,
        user_id: userAId,
        local_date: '2026-12-18',
        energy_level: 'low',
        hunger_level: 'high',
        soreness_level: 'high',
        sleep_quality: 'poor',
        training_volume_reduction_percent: 30,
        calorie_delta: 0,
      });
      expect(dcInsA.error).toBeNull();

      const dcReadB = await clientB.from('daily_checkins').select('*').eq('id', dcId);
      expect(dcReadB.data).toEqual([]);

      const dcAnon = await anonClient.from('daily_checkins').select('*').eq('id', dcId);
      expect(dcAnon.error).not.toBeNull();
    });

    it('Account Deletion Cascade: creates user with data in ALL 15 user tables, deletes account, and verifies 0 rows remain anywhere', async () => {
      const delEmail = `rls-del-${suffix}@calopace.test`;
      const created = await adminClient.auth.admin.createUser({
        email: delEmail,
        password,
        email_confirm: true,
      });
      expect(created.error).toBeNull();
      const delUserId = created.data.user!.id;

      const delClient = createClient(TARGET_URL, ANON_KEY, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const signedIn = await delClient.auth.signInWithPassword({ email: delEmail, password });
      expect(signedIn.error).toBeNull();

      const sessionId = crypto.randomUUID();
      const insertions: Array<{
        table: string;
        client: SupabaseClient;
        row: Record<string, unknown>;
      }> = [
        {
          table: 'profiles',
          client: delClient,
          row: {
            id: delUserId,
            date_of_birth: '1990-06-15',
            sex: 'female',
            height_cm: 165,
            weight_kg: 62,
            goal: 'fat_loss',
            activity_level: 'light',
          },
        },
        {
          table: 'consents',
          client: delClient,
          row: { user_id: delUserId, consent_type: 'health_data', version: '1.0', granted: true },
        },
        {
          table: 'user_targets',
          client: delClient,
          row: {
            user_id: delUserId,
            calories: 1650,
            protein_grams: 124,
            carbs_grams: 165,
            fat_grams: 55,
            water_ml: 2170,
            step_goal: 8000,
          },
        },
        {
          table: 'food_logs',
          client: delClient,
          row: {
            id: crypto.randomUUID(),
            user_id: delUserId,
            day: '2026-12-01',
            meal_type: 'dinner',
            food_id: sampleFoodId,
            food_name: 'Roti',
            servings_logged: 2,
            serving_unit: 'roti',
            serving_grams: 80,
            calories: 240,
            protein_g: 7,
            carbs_g: 46,
            fat_g: 3,
            method: 'manual',
          },
        },
        {
          table: 'water_logs',
          client: delClient,
          row: { id: crypto.randomUUID(), user_id: delUserId, day: '2026-12-01', amount_ml: 350 },
        },
        {
          table: 'daily_activity',
          client: delClient,
          row: { user_id: delUserId, day: '2026-12-01', steps: 7200, source: 'health_connect' },
        },
        {
          table: 'workout_sessions',
          client: delClient,
          row: {
            id: sessionId,
            user_id: delUserId,
            name: 'Full Body',
            started_at: new Date().toISOString(),
          },
        },
        {
          table: 'set_logs',
          client: delClient,
          row: {
            id: crypto.randomUUID(),
            session_id: sessionId,
            user_id: delUserId,
            exercise_id: sampleExerciseId,
            set_number: 1,
            weight_kg: 25,
            reps: 12,
          },
        },
        {
          table: 'weight_logs',
          client: delClient,
          row: { id: crypto.randomUUID(), user_id: delUserId, day: '2026-12-01', weight_kg: 62 },
        },
        {
          table: 'meal_plans',
          client: delClient,
          row: {
            id: crypto.randomUUID(),
            user_id: delUserId,
            day: '2026-12-01',
            slot: 'lunch',
            recipe_name: 'Dal Chawal',
            macros: { kcal: 480 },
          },
        },
        {
          table: 'custom_meals',
          client: delClient,
          row: {
            id: crypto.randomUUID(),
            user_id: delUserId,
            name: 'Overnight Oats',
            ingredients: [],
            total_calories: 350,
            total_protein: 18,
            total_carbs: 48,
            total_fat: 9,
          },
        },
        {
          table: 'favorites',
          client: delClient,
          row: { user_id: delUserId, item_type: 'food', item_id: sampleFoodId },
        },
        {
          table: 'entitlements',
          client: adminClient,
          row: { user_id: delUserId, tier: 'free' },
        },
        {
          table: 'checkins',
          client: delClient,
          row: {
            id: crypto.randomUUID(),
            user_id: delUserId,
            day: '2026-12-01',
            weight_kg: 62,
            energy_rating: 4,
            hunger_rating: 3,
            soreness_rating: 2,
            adherence_percent: 85,
          },
        },
        {
          table: 'daily_checkins',
          client: delClient,
          row: {
            id: crypto.randomUUID(),
            user_id: delUserId,
            local_date: '2026-12-18',
            energy_level: 'ok',
            hunger_level: 'high',
            soreness_level: 'none',
            sleep_quality: 'ok',
            training_volume_reduction_percent: 0,
            calorie_delta: 110,
          },
        },
        {
          table: 'cardio_logs',
          client: delClient,
          row: {
            id: crypto.randomUUID(),
            user_id: delUserId,
            day: '2026-12-01',
            activity_type: 'walking',
            duration_minutes: 40,
            distance_km: 3.5,
            estimated_calories: 175,
          },
        },
        {
          table: 'user_foods',
          client: delClient,
          row: {
            id: crypto.randomUUID(),
            user_id: delUserId,
            name: 'Delete Cascade Custom Food',
            calories: 210,
            protein_g: 12,
            carbs_g: 24,
            fat_g: 7,
            trust_level: 'user',
          },
        },
        {
          table: 'ai_usage',
          client: adminClient,
          row: { user_id: delUserId, feature: 'photo_scan' },
        },
      ];

      expect(insertions).toHaveLength(USER_TABLES.length);
      for (const item of insertions) {
        const res = await item.client.from(item.table).insert(item.row);
        expect(
          res.error,
          `Setup insert failed for ${item.table}: ${res.error?.message}`,
        ).toBeNull();
      }

      // Confirm >= 1 row exists in ALL 15 user tables before deletion
      for (const tbl of USER_TABLES) {
        const col = tbl === 'profiles' ? 'id' : 'user_id';
        const before = await adminClient
          .from(tbl)
          .select('*', { count: 'exact', head: true })
          .eq(col, delUserId);
        expect(before.error).toBeNull();
        expect(before.count, `Missing pre-delete row in ${tbl}`).toBeGreaterThanOrEqual(1);
      }

      // Delete account via Supabase Auth admin API (same cascade path as DELETE /v1/account)
      const delRes = await adminClient.auth.admin.deleteUser(delUserId);
      expect(delRes.error).toBeNull();

      // Verify ZERO rows remain across ALL 15 user tables
      for (const tbl of USER_TABLES) {
        const col = tbl === 'profiles' ? 'id' : 'user_id';
        const after = await adminClient
          .from(tbl)
          .select('*', { count: 'exact', head: true })
          .eq(col, delUserId);
        expect(after.error).toBeNull();
        expect(after.count, `Residual rows left in ${tbl} after account deletion`).toBe(0);
      }
    });
  },
);
