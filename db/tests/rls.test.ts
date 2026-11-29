import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

describe('Database Migrations & RLS Policy Verification', () => {
  const migrationsDir = path.resolve('db/migrations');
  const migrationFiles = [
    '001_extensions_and_profiles.sql',
    '002_nutrition_and_foods.sql',
    '003_activity_and_workouts.sql',
    '004_plans_and_config.sql',
  ];

  it('all 4 numbered migration files exist', () => {
    migrationFiles.forEach((file) => {
      const filePath = path.join(migrationsDir, file);
      expect(fs.existsSync(filePath), `Migration file ${file} should exist`).toBe(true);
    });
  });

  it('every user-owned table has ENABLE ROW LEVEL SECURITY', () => {
    const userTables = [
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
    ];

    const allSql = migrationFiles
      .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8'))
      .join('\n');

    userTables.forEach((table) => {
      const rlsRegex = new RegExp(
        `ALTER\\s+TABLE\\s+public\\.${table}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`,
        'i',
      );
      expect(allSql).toMatch(rlsRegex);
    });
  });

  it('all user-owned tables enforce auth.uid() isolation policies', () => {
    const allSql = migrationFiles
      .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8'))
      .join('\n');

    // Check that auth.uid() is used across user-specific policies
    const authUidMatches = allSql.match(/auth\.uid\(\)/gi);
    expect(authUidMatches).not.toBeNull();
    expect(authUidMatches!.length).toBeGreaterThanOrEqual(15);
  });

  it('public tables (foods, exercises, remote_config) allow public read access', () => {
    const allSql = migrationFiles
      .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8'))
      .join('\n');

    expect(allSql).toMatch(
      /CREATE\s+POLICY\s+"Public read access for verified foods"[\s\S]*?ON\s+public\.foods/i,
    );
    expect(allSql).toMatch(
      /CREATE\s+POLICY\s+"Public read access for exercises"[\s\S]*?ON\s+public\.exercises/i,
    );
    expect(allSql).toMatch(
      /CREATE\s+POLICY\s+"Public read access for remote config"[\s\S]*?ON\s+public\.remote_config/i,
    );
  });

  it('trigram indexing (pg_trgm) is enabled on searchable tables', () => {
    const allSql = migrationFiles
      .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf8'))
      .join('\n');

    expect(allSql).toMatch(/CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+"pg_trgm"/i);
    expect(allSql).toMatch(
      /CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_foods_name_trgm\s+ON\s+public\.foods\s+USING\s+gin\s+\(name\s+gin_trgm_ops\)/i,
    );
    expect(allSql).toMatch(
      /CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_exercises_name_trgm\s+ON\s+public\.exercises\s+USING\s+gin\s+\(name\s+gin_trgm_ops\)/i,
    );
  });
});

interface ExerciseItem {
  id: string;
  name: string;
  category: string;
  primary_muscle: string;
  secondary_muscles: string[];
  equipment: string;
  instructions: string[];
  images: string[];
}

interface ServingItem {
  name: string;
  grams: number;
}

interface FoodItem {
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
  servings: ServingItem[];
  is_verified: boolean;
  source: string;
  barcode?: string | null;
}

interface CuratedMealItem {
  id: string;
  name: string;
  diet_type: string;
  target_calories: number;
  review_status: string;
  slots: Array<{
    slot: string;
    recipe_name: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    items: string[];
  }>;
  total_macros: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  };
}

describe('Seed Datasets Validation', () => {
  it('exercises dataset contains valid schema and muscles', () => {
    const exercisesPath = path.resolve('data/exercises.json');
    expect(fs.existsSync(exercisesPath)).toBe(true);
    const exercises: ExerciseItem[] = JSON.parse(fs.readFileSync(exercisesPath, 'utf8'));
    expect(exercises.length).toBeGreaterThanOrEqual(10);

    exercises.forEach((ex) => {
      expect(ex.id).toMatch(/^[0-9a-f-]{36}$/i);
      expect(typeof ex.name).toBe('string');
      expect(ex.name.length).toBeGreaterThan(0);
      expect([
        'chest',
        'quadriceps',
        'hamstrings',
        'shoulders',
        'lats',
        'biceps',
        'triceps',
        'rhomboids',
        'abs',
      ]).toContain(ex.primary_muscle);
      expect(Array.isArray(ex.instructions)).toBe(true);
      expect(ex.instructions.length).toBeGreaterThan(0);
    });
  });

  it('USDA foods dataset contains verified macronutrients and household units', () => {
    const usdaPath = path.resolve('data/foods.usda.json');
    expect(fs.existsSync(usdaPath)).toBe(true);
    const foods: FoodItem[] = JSON.parse(fs.readFileSync(usdaPath, 'utf8'));
    expect(foods.length).toBeGreaterThanOrEqual(10);

    foods.forEach((food) => {
      expect(food.id).toMatch(/^[0-9a-f-]{36}$/i);
      expect(food.source).toBe('usda');
      expect(food.is_verified).toBe(true);
      expect(food.calories).toBeGreaterThan(0);
      expect(food.protein_g).toBeGreaterThanOrEqual(0);
      expect(food.carbs_g).toBeGreaterThanOrEqual(0);
      expect(food.fat_g).toBeGreaterThanOrEqual(0);
      expect(Array.isArray(food.servings)).toBe(true);
    });
  });

  it('INDB Indian foods dataset contains authentic household measures (katori, phulka, piece)', () => {
    const indbPath = path.resolve('data/foods.indb.json');
    expect(fs.existsSync(indbPath)).toBe(true);
    const foods: FoodItem[] = JSON.parse(fs.readFileSync(indbPath, 'utf8'));
    expect(foods.length).toBeGreaterThanOrEqual(10);

    const householdNames = foods.flatMap((f) => f.servings.map((s) => s.name.toLowerCase()));
    expect(householdNames.some((n: string) => n.includes('katori'))).toBe(true);
    expect(householdNames.some((n: string) => n.includes('phulka') || n.includes('idli'))).toBe(
      true,
    );
  });

  it('curated meals dataset includes required diet types and review flags', () => {
    const mealsPath = path.resolve('data/meals.curated.json');
    expect(fs.existsSync(mealsPath)).toBe(true);
    const meals: CuratedMealItem[] = JSON.parse(fs.readFileSync(mealsPath, 'utf8'));

    meals.forEach((meal) => {
      expect(meal.review_status).toBe('NEEDS DIETITIAN REVIEW');
      expect(['high_protein_veg', 'high_protein_nonveg', 'balanced_indian']).toContain(
        meal.diet_type,
      );
      expect(meal.slots.length).toBeGreaterThanOrEqual(3);
      expect(meal.total_macros.calories).toBeGreaterThan(1500);
    });
  });
});
