/**
 * Calopace Zod Validation Schemas
 */

import { z } from 'zod';

export const SexSchema = z.enum(['male', 'female', 'other']);
export const GoalSchema = z.enum(['fat_loss', 'maintenance', 'muscle_gain']);
export const ActivityLevelSchema = z.enum([
  'sedentary',
  'light',
  'moderate',
  'very_active',
  'athlete',
]);

export const OnboardingStageASchema = z.object({
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  sex: SexSchema,
  heightCm: z
    .number()
    .min(90, 'Height must be at least 90 cm')
    .max(250, 'Height must be under 250 cm'),
  weightKg: z
    .number()
    .min(30, 'Weight must be at least 30 kg')
    .max(350, 'Weight must be under 350 kg'),
  goal: GoalSchema,
  targetWeightKg: z.number().min(30).max(350).optional(),
  activityLevel: ActivityLevelSchema,
  trainingDaysPerWeek: z.number().min(1).max(7).default(3),
  // Safety flags
  pregnancyOrNursing: z.boolean().default(false),
  eatingDisorderHistory: z.boolean().default(false),
  medicalConditions: z.array(z.string()).default([]),
  injuries: z.array(z.enum(['back', 'shoulder', 'knee', 'wrist', 'ankle'])).default([]),
});

export type OnboardingStageAInput = z.infer<typeof OnboardingStageASchema>;

export const FoodLogInputSchema = z.object({
  id: z.string().uuid(),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  foodId: z.string().uuid().optional().nullable(),
  foodName: z.string().min(1, 'Food name is required'),
  servingsLogged: z.number().positive(),
  servingUnit: z.string().min(1),
  servingGrams: z.number().positive(),
  calories: z.number().nonnegative(),
  proteinG: z.number().nonnegative(),
  carbsG: z.number().nonnegative(),
  fatG: z.number().nonnegative(),
  method: z.enum(['manual', 'barcode', 'photo', 'quick_add', 'ai_coach']),
});

export type FoodLogInput = z.infer<typeof FoodLogInputSchema>;

export const WaterLogInputSchema = z.object({
  id: z.string().uuid(),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amountMl: z.number().positive('Amount must be greater than 0'),
});

export type WaterLogInput = z.infer<typeof WaterLogInputSchema>;

export const StepLogInputSchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  steps: z.number().nonnegative(),
  source: z.enum(['health_connect', 'healthkit', 'manual']),
});

export const CardioLogInputSchema = z.object({
  id: z.string().uuid(),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  activityType: z.enum([
    'walking',
    'running',
    'treadmill',
    'cycling',
    'swimming',
    'rowing',
    'elliptical',
    'stair_climber',
    'jump_rope',
    'hiking',
    'hiit',
    'yoga',
    'pilates',
    'dance',
    'zumba',
    'martial_arts',
    'football',
    'cricket',
    'badminton',
    'basketball',
    'tennis',
    'sports',
    'strength',
    'other',
  ]),
  durationMinutes: z.number().int().positive().max(1440),
  distanceKm: z.number().nonnegative().max(500).nullable().optional(),
  estimatedCalories: z.number().int().nonnegative().max(10000),
  notes: z.string().max(400).nullable().optional(),
});

export type StepLogInput = z.infer<typeof StepLogInputSchema>;
