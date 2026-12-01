/**
 * Calopace Core Shared Types
 */

export type UUID = string;

export type Sex = 'male' | 'female' | 'other';
export type Goal = 'fat_loss' | 'maintenance' | 'muscle_gain';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very_active' | 'athlete';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type LoggingMethod = 'manual' | 'barcode' | 'photo' | 'quick_add';
export type StepSource = 'health_connect' | 'healthkit' | 'manual';
export type ConsentType = 'health_data' | 'ai_processing' | 'analytics';

export interface UserProfileEntity {
  id: UUID;
  date_of_birth: string;
  sex: Sex;
  height_cm: number;
  weight_kg: number;
  target_weight_kg?: number;
  goal: Goal;
  activity_level: ActivityLevel;
  training_days_per_week: number;
  sensitive_mode: boolean;
  is_onboarded: boolean;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface UserConsentEntity {
  id: UUID;
  user_id: UUID;
  consent_type: ConsentType;
  version: string;
  granted: boolean;
  granted_at: string;
  withdrawn_at?: string | null;
}

export interface UserTargetEntity {
  id: UUID;
  user_id: UUID;
  calories: number;
  protein_grams: number;
  carbs_grams: number;
  fat_grams: number;
  water_ml: number;
  step_goal: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface FoodEntity {
  id: UUID;
  name: string;
  brand?: string | null;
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

export interface FoodLogEntity {
  id: UUID;
  user_id: UUID;
  day: string; // YYYY-MM-DD
  meal_type: MealType;
  food_id?: UUID | null;
  food_name: string;
  servings_logged: number;
  serving_unit: string;
  serving_grams: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  method: LoggingMethod;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface WaterLogEntity {
  id: UUID;
  user_id: UUID;
  day: string; // YYYY-MM-DD
  amount_ml: number;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface DailyActivityEntity {
  id: UUID;
  user_id: UUID;
  day: string; // YYYY-MM-DD
  steps: number;
  source: StepSource;
  created_at: string;
  updated_at: string;
}

export interface WeightLogEntity {
  id: UUID;
  user_id: UUID;
  day: string; // YYYY-MM-DD
  weight_kg: number;
  waist_cm?: number | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface SyncPayload<T> {
  items: T[];
  lastSyncedAt?: string;
}

export interface SyncResult {
  syncedCount: number;
  conflictsResolved: number;
  failedCount: number;
}
