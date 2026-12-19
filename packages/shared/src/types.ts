/**
 * Calopace Core Shared Types
 */

export type UUID = string;

export type Sex = 'male' | 'female' | 'other';
export type Goal = 'fat_loss' | 'maintenance' | 'muscle_gain';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very_active' | 'athlete';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type LoggingMethod = 'manual' | 'barcode' | 'photo' | 'quick_add' | 'ai_coach';
export type CookingState = 'cooked' | 'raw' | 'as_is';
export type FoodTrustLevel = 'verified' | 'recipe' | 'package' | 'user' | 'estimate';
export type DietType =
  'veg' | 'eggetarian' | 'non_veg' | 'vegan' | 'jain' | 'halal' | 'kosher' | 'pescatarian';
export type AllergenType =
  'peanuts' | 'tree_nuts' | 'dairy' | 'eggs' | 'gluten' | 'soy' | 'fish' | 'shellfish' | 'sesame';
export type WeightUnit = 'kg' | 'lb';
export type WeighInFrequency = 'daily' | 'weekly' | 'monthly' | 'when_remember';
export type ActivityIntensity = 'easy' | 'moderate' | 'vigorous';
export type CardioActivityType =
  | 'walking'
  | 'running'
  | 'treadmill'
  | 'cycling'
  | 'swimming'
  | 'rowing'
  | 'elliptical'
  | 'stair_climber'
  | 'jump_rope'
  | 'hiking'
  | 'hiit'
  | 'yoga'
  | 'pilates'
  | 'dance'
  | 'zumba'
  | 'martial_arts'
  | 'football'
  | 'cricket'
  | 'badminton'
  | 'basketball'
  | 'tennis'
  | 'sports'
  | 'strength'
  | 'other';
export type StepSource = 'health_connect' | 'healthkit' | 'manual';
export type ConsentType = 'health_data' | 'ai_processing' | 'analytics';

export type ScreeningStatus = 'ok' | 'caution' | 'blocked';
export type InjuryRegion = 'back' | 'shoulder' | 'knee' | 'wrist' | 'ankle';
export type TrainingExperience = 'beginner' | 'intermediate' | 'advanced';
export type WorkoutSplitId = 'full_body' | 'upper_lower' | 'ppl' | 'bro' | 'ppl_ul' | 'custom';

export interface UserProfileEntity {
  id: UUID;
  display_name?: string | null;
  date_of_birth: string;
  sex: Sex;
  height_cm: number;
  weight_kg: number;
  target_weight_kg?: number;
  goal: Goal;
  activity_level: ActivityLevel;
  training_days_per_week: number;
  training_experience: TrainingExperience;
  session_minutes: number;
  equipment: string[];
  selected_split: WorkoutSplitId;
  country_code?: string | null;
  diet_type?: DietType | null;
  halal_preference?: boolean;
  kosher_preference?: boolean;
  cuisines?: string[];
  allergens?: AllergenType[];
  weight_unit?: WeightUnit;
  weigh_in_frequency?: WeighInFrequency;
  weigh_in_day?: number;
  weigh_in_time?: string;
  reminder_enabled?: boolean;
  sensitive_mode: boolean;
  eating_disorder_history: boolean;
  pregnancy_or_nursing: boolean;
  medical_conditions: string[];
  injuries: InjuryRegion[];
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
  calories: number | null;
  protein_grams: number | null;
  carbs_grams: number | null;
  fat_grams: number | null;
  water_ml: number;
  step_goal: number;
  screening_status: ScreeningStatus;
  screening_reasons: string[];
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

export interface SearchIndexItem {
  id: string;
  d: string;
  vg: string;
  ct: 0 | 1;
  tr: 'v' | 'r';
  dt: 'vegan' | 'veg' | 'eggetarian' | 'non_veg';
  hk: number;
  cs: 'c' | 'r' | 'a';
  al: AllergenType[];
  cu: string[];
  ml: string[];
  rb?: 0 | 1;
}

export interface PrebuiltSearchIndexPayload {
  version: string;
  generatedAt: string;
  totalItems: number;
  commonTierCount: number;
  quarantinedCount: number;
  items: SearchIndexItem[];
  prefixBuckets: Record<string, number[]>;
  vocab: string[];
}
