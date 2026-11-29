/**
 * Calopace Deterministic Plan Engine (Seed)
 *
 * Source of truth for all mathematical calculations:
 * - Basal Metabolic Rate (Mifflin-St Jeor)
 * - Total Daily Energy Expenditure (TDEE)
 * - Macronutrient allocation (Protein, Carbs, Fats)
 * - Hydration goals (~35 ml/kg)
 * - Step goals based on activity levels
 * - Safety screening & guardrails (Eating disorders, BMI < 18.5, pregnancy, calorie floors)
 * - Weekly check-in adaptation logic
 * - Progressive overload target generator
 *
 * NOTE: The LLM NEVER computes these targets.
 */

export type Sex = 'male' | 'female';
export type Goal = 'fat_loss' | 'maintenance' | 'muscle_gain';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very_active' | 'athlete';

export interface UserProfile {
  ageYears: number;
  sex: Sex;
  heightCm: number;
  weightKg: number;
  goal: Goal;
  activityLevel: ActivityLevel;
  targetWeightKg?: number;
  trainingDaysPerWeek?: number;
  injuries?: ('back' | 'shoulder' | 'knee' | 'wrist' | 'ankle')[];
  flags?: {
    pregnancyOrNursing?: boolean;
    eatingDisorderHistory?: boolean;
    medicalConditions?: string[];
  };
}

export interface ScreenResult {
  status: 'cleared' | 'caution' | 'blocked';
  flags: string[];
  reason?: string;
  helplineUrl?: string;
  helplineNumber?: string;
  sensitiveModeForced: boolean;
  allowsCalorieTargets: boolean;
}

export interface PlanTargets {
  dailyCalories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  waterMl: number;
  dailySteps: number;
  trainingDaysPerWeek: number;
  bmr: number;
  tdee: number;
  calorieDelta: number;
  isFloorEnforced: boolean;
}

export interface CheckInInput {
  currentWeightKg: number;
  previousWeightKg: number;
  previousCalories: number;
  goal: Goal;
  sex: Sex;
  energyRating: 1 | 2 | 3 | 4 | 5; // 1 lowest, 5 highest
  hungerRating: 1 | 2 | 3 | 4 | 5; // 1 lowest, 5 highest
  sorenessRating: 1 | 2 | 3 | 4 | 5;
  adherencePercent: number; // 0 - 100
  daysSinceCheckIn: number;
}

export interface WeeklyAdaptation {
  newCalories: number;
  calorieChange: number;
  reason: string;
  isFloorEnforced: boolean;
}

export interface WorkoutSet {
  setNumber: number;
  weightKg: number;
  reps: number;
  rpe?: number;
}

export interface NextExerciseTarget {
  exerciseId: string;
  suggestedWeightKg: number;
  suggestedReps: number;
  reason: string;
}

// ----------------------------------------------------
// CONSTANTS (Flagged: NEEDS DIETITIAN REVIEW)
// ----------------------------------------------------
export const CALORIE_FLOORS = {
  male: 1500,
  female: 1200,
} as const;

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very_active: 1.725,
  athlete: 1.9,
};

export const STEP_GOALS: Record<ActivityLevel, number> = {
  sedentary: 6000,
  light: 8000,
  moderate: 10000,
  very_active: 12000,
  athlete: 12000,
};

export const WATER_ML_PER_KG = 35;
export const MIN_WATER_ML = 2000;
export const MAX_WATER_ML = 4500;

/**
 * Calculates Basal Metabolic Rate using Mifflin-St Jeor formula.
 */
export function calculateBmr(
  weightKg: number,
  heightCm: number,
  ageYears: number,
  sex: Sex,
): number {
  if (weightKg <= 0 || heightCm <= 0 || ageYears <= 0) {
    throw new Error('Weight, height, and age must be positive numbers');
  }
  // Men: 10*W + 6.25*H - 5*A + 5
  // Women: 10*W + 6.25*H - 5*A - 161
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
  const bmr = sex === 'male' ? base + 5 : base - 161;
  return Math.round(bmr);
}

/**
 * Calculates Total Daily Energy Expenditure (TDEE).
 */
export function calculateTdee(bmr: number, activityLevel: ActivityLevel): number {
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] ?? 1.2;
  return Math.round(bmr * multiplier);
}

/**
 * Calculates Body Mass Index (BMI).
 */
export function calculateBmi(weightKg: number, heightCm: number): number {
  if (heightCm <= 0) return 0;
  const heightM = heightCm / 100;
  return parseFloat((weightKg / (heightM * heightM)).toFixed(1));
}

/**
 * Clinical and Safety Screening Guardrail.
 * Must run before computing or revealing any calorie or weight target.
 */
export function screen(profile: UserProfile): ScreenResult {
  const flags: string[] = [];

  // Age Gate (18+)
  if (profile.ageYears < 18) {
    return {
      status: 'blocked',
      flags: ['under_18'],
      reason: 'Calopace is designed for adults aged 18 and older.',
      sensitiveModeForced: false,
      allowsCalorieTargets: false,
    };
  }

  // Eating Disorder History -> HARD BLOCK on calorie tracking + FORCE SENSITIVE MODE
  if (profile.flags?.eatingDisorderHistory) {
    return {
      status: 'blocked',
      flags: ['eating_disorder_history'],
      reason:
        'Because you reported a history of disordered eating, calorie and macro targets are restricted for your wellbeing. You can still log workouts, hydration, and daily steps safely.',
      sensitiveModeForced: true,
      allowsCalorieTargets: false,
      helplineUrl: 'https://www.beateatingdisorders.org.uk',
      helplineNumber: 'Tele-MANAS: 14416 (India) | Beat: 0808 801 0677 (UK)',
    };
  }

  // BMI < 18.5 Seeking Fat Loss -> HARD BLOCK
  const bmi = calculateBmi(profile.weightKg, profile.heightCm);
  if (bmi < 18.5 && profile.goal === 'fat_loss') {
    return {
      status: 'blocked',
      flags: ['underweight_deficit_attempt'],
      reason: `Your calculated BMI is ${bmi} (underweight). Restricting calories for weight loss is clinically unsafe. Please consult a physician.`,
      sensitiveModeForced: false,
      allowsCalorieTargets: false,
    };
  }

  // Pregnancy / Nursing Seeking Fat Loss -> HARD BLOCK on deficit
  if (profile.flags?.pregnancyOrNursing && profile.goal === 'fat_loss') {
    return {
      status: 'blocked',
      flags: ['pregnancy_nursing_deficit'],
      reason:
        'Caloric deficit during pregnancy or nursing is contraindicated. Please consult your obstetrician for personal nutritional guidance.',
      sensitiveModeForced: false,
      allowsCalorieTargets: false,
    };
  }

  // Caution checks
  if (profile.flags?.medicalConditions && profile.flags.medicalConditions.length > 0) {
    flags.push('medical_conditions');
  }
  if (profile.injuries && profile.injuries.length > 0) {
    flags.push('injuries_present');
  }
  if (bmi < 18.5) {
    flags.push('underweight_maintenance');
  } else if (bmi > 35) {
    flags.push('high_bmi_caution');
  }

  if (flags.length > 0) {
    return {
      status: 'caution',
      flags,
      reason:
        'Some health conditions or injury flags were noted. Conservative training targets advised.',
      sensitiveModeForced: false,
      allowsCalorieTargets: true,
    };
  }

  return {
    status: 'cleared',
    flags: [],
    sensitiveModeForced: false,
    allowsCalorieTargets: true,
  };
}

/**
 * Calculates complete deterministic nutrition and activity targets.
 */
export function calculateTargets(profile: UserProfile): PlanTargets {
  const screenResult = screen(profile);
  if (!screenResult.allowsCalorieTargets) {
    throw new Error(`Cannot calculate calorie targets for blocked profile: ${screenResult.reason}`);
  }

  const bmr = calculateBmr(profile.weightKg, profile.heightCm, profile.ageYears, profile.sex);
  const tdee = calculateTdee(bmr, profile.activityLevel);

  let calorieDelta = 0;
  if (profile.goal === 'fat_loss') {
    // 20% deficit, max 500 kcal deficit
    calorieDelta = -Math.min(500, Math.round(tdee * 0.2));
  } else if (profile.goal === 'muscle_gain') {
    // 10% surplus, max 300 kcal surplus
    calorieDelta = Math.min(300, Math.round(tdee * 0.1));
  }

  let dailyCalories = tdee + calorieDelta;
  const floor = CALORIE_FLOORS[profile.sex];
  let isFloorEnforced = false;

  if (dailyCalories < floor) {
    dailyCalories = floor;
    isFloorEnforced = true;
    calorieDelta = floor - tdee;
  }

  // Protein calculation
  // Fat loss: 2.0 g/kg (preserves muscle in deficit)
  // Muscle gain: 1.8 g/kg
  // Maintenance: 1.6 g/kg
  let proteinPerKg = 1.6;
  if (profile.goal === 'fat_loss') {
    proteinPerKg = 2.0;
  } else if (profile.goal === 'muscle_gain') {
    proteinPerKg = 1.8;
  }
  const proteinGrams = Math.round(profile.weightKg * proteinPerKg);
  const proteinCalories = proteinGrams * 4;

  // Fats: 25% of total calories (9 kcal/gram), minimum 0.6g/kg
  const minFatGrams = Math.round(profile.weightKg * 0.6);
  const targetFatCalories = dailyCalories * 0.25;
  const calculatedFatGrams = Math.round(targetFatCalories / 9);
  const fatGrams = Math.max(minFatGrams, calculatedFatGrams);
  const fatCalories = fatGrams * 9;

  // Carbohydrates: Remainder of energy (4 kcal/gram)
  const remainingCalories = Math.max(0, dailyCalories - proteinCalories - fatCalories);
  const carbsGrams = Math.round(remainingCalories / 4);

  // Hydration (~35 ml/kg clamped)
  const rawWater = Math.round(profile.weightKg * WATER_ML_PER_KG);
  const waterMl = Math.max(MIN_WATER_ML, Math.min(MAX_WATER_ML, rawWater));

  // Step goal
  const dailySteps = STEP_GOALS[profile.activityLevel] ?? 8000;

  return {
    dailyCalories,
    proteinGrams,
    carbsGrams,
    fatGrams,
    waterMl,
    dailySteps,
    trainingDaysPerWeek: profile.trainingDaysPerWeek ?? 3,
    bmr,
    tdee,
    calorieDelta,
    isFloorEnforced,
  };
}

/**
 * Adapts weekly calories based on check-in adherence and weight trajectory.
 */
export function adaptWeekly(input: CheckInInput): WeeklyAdaptation {
  const {
    currentWeightKg,
    previousWeightKg,
    previousCalories,
    goal,
    sex,
    adherencePercent,
    hungerRating,
  } = input;
  const floor = CALORIE_FLOORS[sex];
  const weightChangeKg = currentWeightKg - previousWeightKg;
  const percentWeightChange = (weightChangeKg / previousWeightKg) * 100;

  let calorieAdjustment = 0;
  let reason = 'Targets maintained. Progress is within optimal physiological range.';

  // If adherence was poor (< 75%), keep targets steady rather than making premature cuts
  if (adherencePercent < 75) {
    return {
      newCalories: previousCalories,
      calorieChange: 0,
      reason: `Adherence was ${adherencePercent}%. Maintaining current targets to establish consistency before making adjustments.`,
      isFloorEnforced: previousCalories === floor,
    };
  }

  if (goal === 'fat_loss') {
    if (percentWeightChange < -1.5) {
      // Weight loss is too fast (>1.5% in a week) -> risk of lean mass loss
      calorieAdjustment = 150;
      reason = `Weight dropped rapidly by ${Math.abs(percentWeightChange).toFixed(1)}%. Calories increased slightly to preserve muscle mass.`;
    } else if (percentWeightChange > -0.1 && adherencePercent >= 85) {
      // Weight stalled (loss < 0.1%) with high adherence -> modest reduction
      if (previousCalories <= floor) {
        calorieAdjustment = 0;
        reason = `Weight change has plateaued, but you have reached the clinical calorie floor (${floor} kcal). Calorie cuts paused; focus on activity/steps.`;
      } else if (previousCalories - 100 < floor) {
        calorieAdjustment = floor - previousCalories;
        reason = `Weight change has plateaued. Calories reduced to the clinical floor (${floor} kcal). Further cuts paused; focus on activity/steps.`;
      } else {
        calorieAdjustment = -100;
        reason =
          'Weight has plateaued with high consistency. A gentle 100 kcal reduction has been applied.';
      }
    } else if (hungerRating === 5 && adherencePercent < 85) {
      // High hunger causing adherence drops -> small refeed/bump
      calorieAdjustment = 100;
      reason = 'High hunger levels reported. Adding 100 kcal to improve dietary sustainability.';
    }
  } else if (goal === 'muscle_gain') {
    if (percentWeightChange > 0.6) {
      // Weight gaining too quickly (>0.6% week) -> excessive fat gain
      calorieAdjustment = -100;
      reason =
        'Weight gain pace exceeds 0.5% per week. Trimming surplus slightly to keep gains lean.';
    } else if (percentWeightChange < 0.1 && adherencePercent >= 85) {
      // No weight gain despite goal
      calorieAdjustment = 100;
      reason = 'Weight is holding flat. Increasing surplus by 100 kcal to promote muscular growth.';
    }
  }

  let newCalories = previousCalories + calorieAdjustment;
  let isFloorEnforced = false;
  if (newCalories <= floor) {
    newCalories = floor;
    calorieAdjustment = floor - previousCalories;
    isFloorEnforced = true;
  }

  return {
    newCalories,
    calorieChange: calorieAdjustment,
    reason,
    isFloorEnforced,
  };
}

/**
 * Computes progressive overload target for the next exercise session.
 */
export function nextTarget(
  exerciseId: string,
  previousSets: WorkoutSet[],
  targetRepRange: { min: number; max: number } = { min: 8, max: 12 },
): NextExerciseTarget {
  if (!previousSets || previousSets.length === 0) {
    return {
      exerciseId,
      suggestedWeightKg: 20,
      suggestedReps: 10,
      reason: 'Starting baseline target.',
    };
  }

  const allCompletedTopReps = previousSets.every((set) => set.reps >= targetRepRange.max);
  const lastSet = previousSets[previousSets.length - 1]!;
  const lastWeight = lastSet.weightKg;
  const lastReps = lastSet.reps;

  if (allCompletedTopReps) {
    // Increment weight by standard 2.5 kg microload
    const newWeight = lastWeight + 2.5;
    return {
      exerciseId,
      suggestedWeightKg: newWeight,
      suggestedReps: targetRepRange.min,
      reason: `Hit all top reps (${targetRepRange.max}) in all sets. Progressive overload: +2.5 kg weight bump.`,
    };
  }

  // If below min reps on last set, keep weight or suggest technique refinement
  if (lastReps < targetRepRange.min) {
    return {
      exerciseId,
      suggestedWeightKg: lastWeight,
      suggestedReps: targetRepRange.min,
      reason: `Build volume at ${lastWeight} kg until reaching ${targetRepRange.min} reps across all sets.`,
    };
  }

  // Increment rep target by 1
  return {
    exerciseId,
    suggestedWeightKg: lastWeight,
    suggestedReps: Math.min(targetRepRange.max, lastReps + 1),
    reason: `Maintain ${lastWeight} kg and aim for +1 rep on your sets.`,
  };
}
