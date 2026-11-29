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
  is_verified: boolean;
  source: 'usda' | 'indb' | 'openfoodfacts' | 'custom';
  barcode?: string | null;
}

async function seed() {
  console.log('🚀 Starting Calopace Database Seeding...');
  console.log(`📡 Target Supabase URL: ${SUPABASE_URL}`);

  // 1. Seed Exercises
  const exercisesPath = path.resolve('data/exercises.json');
  if (fs.existsSync(exercisesPath)) {
    const exercises = JSON.parse(fs.readFileSync(exercisesPath, 'utf8'));
    console.log(`\n🏋️ Seeding ${exercises.length} exercises...`);
    const { data, error } = await supabase
      .from('exercises')
      .upsert(exercises, { onConflict: 'id' })
      .select('id');
    if (error) {
      console.error('❌ Failed to seed exercises:', error.message);
    } else {
      console.log(`✅ Upserted ${data?.length || exercises.length} exercises successfully.`);
    }
  }

  // 2. Seed Foods (USDA + INDB)
  const usdaPath = path.resolve('data/foods.usda.json');
  const indbPath = path.resolve('data/foods.indb.json');
  const allFoods: FoodSeed[] = [];

  if (fs.existsSync(usdaPath)) {
    const usdaFoods = JSON.parse(fs.readFileSync(usdaPath, 'utf8'));
    allFoods.push(...usdaFoods);
  }
  if (fs.existsSync(indbPath)) {
    const indbFoods = JSON.parse(fs.readFileSync(indbPath, 'utf8'));
    allFoods.push(...indbFoods);
  }

  if (allFoods.length > 0) {
    console.log(`\n🥗 Seeding ${allFoods.length} verified foods (USDA + INDB)...`);
    const { data, error } = await supabase
      .from('foods')
      .upsert(allFoods, { onConflict: 'id' })
      .select('id');
    if (error) {
      console.error('❌ Failed to seed foods:', error.message);
    } else {
      console.log(`✅ Upserted ${data?.length || allFoods.length} foods successfully.`);
    }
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
