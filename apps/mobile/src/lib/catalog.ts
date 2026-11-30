import indbFoods from '../../../../data/foods.indb.json';
import usdaFoods from '../../../../data/foods.usda.json';
import exercisesData from '../../../../data/exercises.json';
import { supabase } from './supabase';

export interface FoodServingOption {
  name: string;
  grams: number;
}

export interface FoodCatalogItem {
  id: string;
  name: string;
  brand: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  serving_size: number;
  serving_unit: string;
  servings: FoodServingOption[];
  is_verified: boolean;
  source: 'indb' | 'usda' | string;
  barcode: string | null;
}

export interface ExerciseCatalogItem {
  id: string;
  name: string;
  category: string;
  primary_muscle: string;
  secondary_muscles: string[];
  equipment: string;
  instructions: string[];
}

export const LOCAL_FOOD_CATALOG: FoodCatalogItem[] = [
  ...(indbFoods as FoodCatalogItem[]),
  ...(usdaFoods as FoodCatalogItem[]),
];

export const LOCAL_EXERCISE_CATALOG: ExerciseCatalogItem[] = exercisesData as ExerciseCatalogItem[];

/**
 * Searches verified INDB & USDA foods.
 * Queries Supabase first when seeded, falling back seamlessly to local verified catalog.
 */
export async function searchFoods(query: string): Promise<FoodCatalogItem[]> {
  const trimmed = query.trim().toLowerCase();

  try {
    let qb = supabase.from('foods').select('*').limit(15);
    if (trimmed.length > 0) {
      qb = qb.ilike('name', `%${trimmed}%`);
    }
    const { data, error } = await qb;
    if (!error && data && data.length > 0) {
      return data as FoodCatalogItem[];
    }
  } catch {
    // Offline or unseeded fallback handled below
  }

  if (!trimmed) {
    return LOCAL_FOOD_CATALOG.slice(0, 12);
  }

  return LOCAL_FOOD_CATALOG.filter(
    (item) =>
      item.name.toLowerCase().includes(trimmed) ||
      item.brand.toLowerCase().includes(trimmed) ||
      item.source.toLowerCase().includes(trimmed),
  );
}

/**
 * Scales per-100g nutrition values to a selected household serving weight.
 */
export function scaleFoodNutrition(food: FoodCatalogItem, grams: number) {
  const base = food.serving_size || 100;
  const factor = grams / base;
  return {
    calories: Math.round(food.calories * factor),
    protein: Math.round(food.protein_g * factor * 10) / 10,
    carbs: Math.round(food.carbs_g * factor * 10) / 10,
    fat: Math.round(food.fat_g * factor * 10) / 10,
    fiber: Math.round((food.fiber_g ?? 0) * factor * 10) / 10,
  };
}

/**
 * Fetches verified exercises from Supabase with local curated fallback.
 */
export async function getExercises(muscleFilter?: string): Promise<ExerciseCatalogItem[]> {
  try {
    let qb = supabase.from('exercises').select('*').limit(30);
    if (muscleFilter && muscleFilter !== 'all') {
      qb = qb.eq('primary_muscle', muscleFilter);
    }
    const { data, error } = await qb;
    if (!error && data && data.length > 0) {
      return data as ExerciseCatalogItem[];
    }
  } catch {
    // Offline fallback
  }

  if (!muscleFilter || muscleFilter === 'all') {
    return LOCAL_EXERCISE_CATALOG;
  }
  return LOCAL_EXERCISE_CATALOG.filter((ex) => ex.primary_muscle === muscleFilter);
}
