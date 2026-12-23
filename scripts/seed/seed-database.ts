import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

dotenv.config();

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://amfgusrbqoxfgnzngpxv.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Error: SUPABASE_SERVICE_ROLE_KEY is required in .env');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

interface FoodSeed {
  id: string;
  fdc_id?: number;
  name: string;
  brand?: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g?: number;
  serving_size: number;
  serving_unit: string;
  servings?: Array<{ name: string; grams: number }>;
  cooking_state?: 'cooked' | 'raw' | 'as_is';
  is_verified: boolean;
  source: 'usda' | 'openfoodfacts' | 'custom';
  barcode?: string | null;
}

async function upsertInBatches<T extends Record<string, unknown>>(
  table: string,
  rows: T[],
  conflictCol: string,
  batchSize = 250,
): Promise<number> {
  let total = 0;
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const { error } = await supabase.from(table).upsert(chunk, { onConflict: conflictCol });
    if (error) {
      throw new Error(`Batch upsert failed on ${table} (offset ${i}): ${error.message}`);
    }
    total += chunk.length;
  }
  return total;
}

async function seed() {
  console.log('🚀 Starting Calopace Database Seeding...');
  console.log(`📡 Target Supabase URL: ${SUPABASE_URL}`);

  // 1. Seed full free-exercise-db exercises (876 public-domain exercises, images stored as URLs)
  const exercisesPath = path.resolve('data/exercises.json');
  if (fs.existsSync(exercisesPath)) {
    const exercises = JSON.parse(fs.readFileSync(exercisesPath, 'utf8')) as Array<
      Record<string, unknown>
    >;
    console.log(`\n🏋️ Seeding ${exercises.length} exercises (batched idempotent upserts)...`);
    const exCount = await upsertInBatches('exercises', exercises, 'id', 250);
    console.log(`✅ Upserted ${exCount} exercises successfully.`);
  }

  // 2. Remove unconfirmed INDB rows and seed USDA SR Legacy + Foundation Foods ONLY
  const { error: cleanupError } = await supabase.from('foods').delete().eq('source', 'indb');
  if (cleanupError) {
    console.warn('⚠️ Note cleaning previous indb rows:', cleanupError.message);
  }
  const usdaPath = path.resolve('data/foods.usda.json');
  const searchIndexPath = path.resolve('data/search-index.json');
  if (fs.existsSync(usdaPath)) {
    const rawUsdaFoods = JSON.parse(fs.readFileSync(usdaPath, 'utf8')) as FoodSeed[];
    let allowedIds: Set<string> | null = null;
    if (fs.existsSync(searchIndexPath)) {
      const idx = JSON.parse(fs.readFileSync(searchIndexPath, 'utf8')) as {
        items: Array<{ id: string }>;
      };
      allowedIds = new Set(idx.items.map((it) => it.id));
    }
    const quarantinedIds = allowedIds
      ? rawUsdaFoods.filter((f) => !allowedIds!.has(f.id)).map((f) => f.id)
      : [];
    if (quarantinedIds.length > 0) {
      await supabase.from('foods').delete().in('id', quarantinedIds);
      console.log(
        `🧹 Removed ${quarantinedIds.length} quality-gate-quarantined rows from public.foods.`,
      );
    }
    const usdaFoods = rawUsdaFoods
      .filter((f) => !allowedIds || allowedIds.has(f.id))
      .map((f) => ({ ...f, trust_level: 'verified' }));
    console.log(
      `\n🥗 Seeding ${usdaFoods.length} quality-gated USDA foods (SR Legacy + Foundation, NO INDB/CoFID/NCCDB)...`,
    );
    const foodCount = await upsertInBatches(
      'foods',
      usdaFoods as unknown as Array<Record<string, unknown>>,
      'id',
      250,
    );
    console.log(`✅ Upserted ${foodCount} verified USDA foods successfully.`);
  }

  // 3. Seed Remote Config
  const remoteConfigs = [
    {
      key: 'calorie_floors',
      value: { male: 1500, female: 1200, strictly_enforced: true },
      description:
        'Minimum daily calorie floors per clinical safety guidelines (male 1500 kcal, female 1200 kcal)',
    },
    {
      key: 'feature_flags',
      value: {
        ai_coach: true,
        photo_scan: true,
        sensitive_mode_available: true,
        offline_sync: true,
      },
      description: 'Master remote feature flags',
    },
    {
      key: 'quotas',
      value: {
        free_weekly_photo_scans: 3,
        free_daily_coach_messages: 5,
      },
      description: 'Free tier fair-use quotas',
    },
    {
      key: 'clinical_notice',
      value: {
        disclaimer:
          'Calopace is for informational fitness tracking only and does not provide medical diagnosis.',
        dietitian_review_pending: true,
      },
      description: 'Legal & clinical safety notice',
    },
  ];

  console.log(`\n⚙️ Seeding ${remoteConfigs.length} remote config settings...`);
  const { data: configData, error: configError } = await supabase
    .from('remote_config')
    .upsert(remoteConfigs, { onConflict: 'key' })
    .select('key');

  if (configError) {
    console.error('❌ Failed to seed remote config:', configError.message);
  } else {
    console.log(
      `✅ Upserted ${configData?.length || remoteConfigs.length} remote config entries successfully.`,
    );
  }

  console.log('\n✨ Database seeding completed successfully!\n');
}

seed().catch((err) => {
  console.error('Fatal error during seeding:', err);
  process.exit(1);
});
