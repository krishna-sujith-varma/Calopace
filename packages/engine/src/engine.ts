/**
 * Calopace Deterministic Plan Engine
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

import type { HelplineResource } from './helplines';
import { loadHelplineConfig } from './helplines';

export type Sex = 'male' | 'female' | 'other';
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
  countryCode?: string;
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
  helplineResources?: HelplineResource[];
  sensitiveModeForced: boolean;
  allowsCalorieTargets: boolean;
  allowsWeightTargets: boolean;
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
  energyRating: 1 | 2 | 3 | 4 | 5;
  hungerRating: 1 | 2 | 3 | 4 | 5;
  sorenessRating: 1 | 2 | 3 | 4 | 5;
  adherencePercent: number;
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
  other: 1350,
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

export function calculateBmr(
  weightKg: number,
  heightCm: number,
  ageYears: number,
  sex: Sex,
): number {
  if (
    !Number.isFinite(weightKg) ||
    !Number.isFinite(heightCm) ||
    !Number.isFinite(ageYears) ||
    weightKg <= 0 ||
    heightCm <= 0 ||
    ageYears <= 0
  ) {
    throw new Error('Weight, height, and age must be positive numbers');
  }
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
  const sexOffset = sex === 'male' ? 5 : sex === 'female' ? -161 : -78;
  return Math.round(base + sexOffset);
}

export function calculateTdee(bmr: number, activityLevel: ActivityLevel): number {
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] ?? 1.2;
  return Math.round(bmr * multiplier);
}

export function calculateBmi(weightKg: number, heightCm: number): number {
  if (heightCm <= 0) return 0;
  const heightM = heightCm / 100;
  return parseFloat((weightKg / (heightM * heightM)).toFixed(1));
}

/**
 * Clinical and Safety Screening Guardrail.
 * Must run before computing or revealing any calorie or weight target.
 * Helpline resources come strictly from owner-supplied config/helplines.<country>.json.
 */
export function screen(profile: UserProfile, helplineOverride?: HelplineResource[]): ScreenResult {
  const flags: string[] = [];

  // Age Gate (18+)
  if (profile.ageYears < 18) {
    return {
      status: 'blocked',
      flags: ['under_18'],
      reason: 'Calopace is designed for adults aged 18 and older.',
      sensitiveModeForced: false,
      allowsCalorieTargets: false,
      allowsWeightTargets: false,
    };
  }

  // Eating Disorder History -> HARD BLOCK on calorie & weight targets + FORCE SENSITIVE MODE
  if (profile.flags?.eatingDisorderHistory) {
    const resources =
      helplineOverride ?? loadHelplineConfig(profile.countryCode ?? 'default').resources;
    return {
      status: 'blocked',
      flags: ['eating_disorder_history'],
      reason:
        'Because you reported a history of disordered eating, calorie, macro, and weight targets are withheld for your wellbeing. You can still log workouts, hydration, and daily steps safely.',
      sensitiveModeForced: true,
      allowsCalorieTargets: false,
      allowsWeightTargets: false,
      helplineResources: resources,
    };
  }

  // Pregnancy / Nursing -> HARD BLOCK on calorie & weight targets for ALL goals
  if (profile.flags?.pregnancyOrNursing) {
    return {
      status: 'blocked',
      flags: ['pregnancy_nursing'],
      reason:
        'Pregnancy or nursing requires personal nutritional guidance from your obstetrician or a registered dietitian. Calorie and weight targets are withheld.',
      sensitiveModeForced: false,
      allowsCalorieTargets: false,
      allowsWeightTargets: false,
    };
  }

  // BMI < 18.5 Seeking Fat Loss -> HARD BLOCK on calorie & weight targets
  const bmi = calculateBmi(profile.weightKg, profile.heightCm);
  if (bmi < 18.5 && profile.goal === 'fat_loss') {
    return {
      status: 'blocked',
      flags: ['underweight_deficit_attempt'],
      reason: `Your calculated BMI is ${bmi} (underweight). Restricting calories or setting weight-loss targets is clinically unsafe. Please consult a physician.`,
      sensitiveModeForced: false,
      allowsCalorieTargets: false,
      allowsWeightTargets: false,
    };
  }

  // Target weight gives BMI < 18.5 -> HARD BLOCK so UI asks for a healthier target
  if (
    profile.targetWeightKg !== undefined &&
    Number.isFinite(profile.targetWeightKg) &&
    profile.targetWeightKg > 0 &&
    calculateBmi(profile.targetWeightKg, profile.heightCm) < 18.5
  ) {
    return {
      status: 'blocked',
      flags: ['underweight_target'],
      reason:
        'The target weight you chose would result in an underweight BMI (< 18.5). Please choose a healthier target weight.',
      sensitiveModeForced: false,
      allowsCalorieTargets: false,
      allowsWeightTargets: false,
    };
  }

  // Caution checks
  if (profile.flags?.medicalConditions && profile.flags.medicalConditions.length > 0) {
    flags.push('medical_conditions');
  }
  if (profile.injuries && profile.injuries.length > 0) {
    flags.push('injuries_present');
  }
  if (profile.ageYears > 65) {
    flags.push('age_over_65');
  }
  if (bmi < 18.5) {
    flags.push('underweight_maintenance');
  } else if (bmi > 35) {
    flags.push('high_bmi_caution');
  }

  if (flags.length > 0) {
    const reason = flags.includes('age_over_65')
      ? 'At your age (> 65), please check with your doctor first before starting a new nutrition or training plan.'
      : 'Some health conditions or injury flags were noted. Conservative training targets advised.';
    return {
      status: 'caution',
      flags,
      reason,
      sensitiveModeForced: false,
      allowsCalorieTargets: true,
      allowsWeightTargets: true,
    };
  }

  return {
    status: 'cleared',
    flags: [],
    sensitiveModeForced: false,
    allowsCalorieTargets: true,
    allowsWeightTargets: true,
  };
}

/**
 * Computes macro gram allocations cleanly inside the deterministic engine.
 * - Uses BMI=25 reference weight when heightCm is given and BMI >= 30.
 * - Preserves a minimum carb budget and guarantees P*4 + C*4 + F*9 <= dailyCalories.
 */
export function allocateMacros(
  dailyCalories: number,
  weightKg: number,
  goal: Goal,
  heightCm?: number,
): { proteinGrams: number; carbsGrams: number; fatGrams: number } {
  const safeCalories =
    Number.isFinite(dailyCalories) && dailyCalories > 0 ? Math.round(dailyCalories) : 0;
  const safeWeight = Number.isFinite(weightKg) && weightKg > 0 ? weightKg : 0;

  let referenceWeightKg = safeWeight;
  if (heightCm && Number.isFinite(heightCm) && heightCm > 0) {
    const bmi = calculateBmi(safeWeight, heightCm);
    if (bmi >= 30) {
      const heightM = heightCm / 100;
      referenceWeightKg = Math.min(safeWeight, 25 * heightM * heightM);
    }
  }

  let proteinPerKg = 1.6;
  if (goal === 'fat_loss') {
    proteinPerKg = 2.0;
  } else if (goal === 'muscle_gain') {
    proteinPerKg = 1.8;
  }

  let proteinGrams = Math.round(referenceWeightKg * proteinPerKg);
  const minFatGrams = Math.round(referenceWeightKg * 0.6);
  const targetFatCalories = safeCalories * 0.25;
  const calculatedFatGrams = Math.round(targetFatCalories / 9);
  let fatGrams = Math.max(minFatGrams, calculatedFatGrams);

  // Reserve a minimum carbohydrate floor (up to 50g / 15% of dailyCalories)
  const minCarbGrams = safeCalories >= 4 ? Math.min(50, Math.floor((safeCalories * 0.15) / 4)) : 0;
  const maxProteinFatBudget = Math.max(0, safeCalories - minCarbGrams * 4);

  const currentPfCalories = proteinGrams * 4 + fatGrams * 9;
  if (currentPfCalories > maxProteinFatBudget && currentPfCalories > 0) {
    const scale = maxProteinFatBudget / currentPfCalories;
    proteinGrams = Math.floor(proteinGrams * scale);
    fatGrams = Math.floor(fatGrams * scale);
    while (
      proteinGrams * 4 + fatGrams * 9 > maxProteinFatBudget &&
      (proteinGrams > 0 || fatGrams > 0)
    ) {
      if (fatGrams > 0) fatGrams -= 1;
      else if (proteinGrams > 0) proteinGrams -= 1;
    }
  }

  const remainingCalories = Math.max(0, safeCalories - (proteinGrams * 4 + fatGrams * 9));
  const carbsGrams = Math.floor(remainingCalories / 4);

  return { proteinGrams, carbsGrams, fatGrams };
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
    // 0.5% body weight per week (~5.5 kcal/kg/day), capped at 25% of TDEE and 1000 kcal/day
    const bodyweightDeficit = Math.round((profile.weightKg * 0.005 * 7700) / 7);
    const maxTdeeDeficit = Math.round(tdee * 0.25);
    calorieDelta = -Math.min(bodyweightDeficit, maxTdeeDeficit, 1000);
  } else if (profile.goal === 'muscle_gain') {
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

  const { proteinGrams, carbsGrams, fatGrams } = allocateMacros(
    dailyCalories,
    profile.weightKg,
    profile.goal,
    profile.heightCm,
  );

  const rawWater = Math.round(profile.weightKg * WATER_ML_PER_KG);
  const waterMl = Math.max(MIN_WATER_ML, Math.min(MAX_WATER_ML, rawWater));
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

/** Alias preserving compatibility with computeTargets naming. */
export const computeTargets = calculateTargets;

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

  if (
    !Number.isFinite(previousWeightKg) ||
    previousWeightKg <= 0 ||
    !Number.isFinite(currentWeightKg) ||
    currentWeightKg <= 0 ||
    !Number.isFinite(previousCalories) ||
    previousCalories <= 0
  ) {
    const safeCalories =
      Number.isFinite(previousCalories) && previousCalories > 0
        ? Math.max(floor, Math.round(previousCalories))
        : floor;
    return {
      newCalories: safeCalories,
      calorieChange: 0,
      reason:
        'Baseline weight and calories must be positive numbers to adapt weekly targets. Maintaining safe floor.',
      isFloorEnforced: safeCalories === floor,
    };
  }

  const weightChangeKg = currentWeightKg - previousWeightKg;
  const percentWeightChange = (weightChangeKg / previousWeightKg) * 100;

  let calorieAdjustment = 0;
  let reason = 'Targets maintained. Progress is within optimal physiological range.';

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
      calorieAdjustment = 150;
      reason = `Weight dropped rapidly by ${Math.abs(percentWeightChange).toFixed(1)}%. Calories increased slightly to preserve muscle mass.`;
    } else if (percentWeightChange > -0.1 && adherencePercent >= 85) {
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
      calorieAdjustment = 100;
      reason = 'High hunger levels reported. Adding 100 kcal to improve dietary sustainability.';
    }
  } else if (goal === 'muscle_gain') {
    if (percentWeightChange > 0.6) {
      calorieAdjustment = -100;
      reason =
        'Weight gain pace exceeds 0.5% per week. Trimming surplus slightly to keep gains lean.';
    } else if (percentWeightChange < 0.1 && adherencePercent >= 85) {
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
    const newWeight = lastWeight + 2.5;
    return {
      exerciseId,
      suggestedWeightKg: newWeight,
      suggestedReps: targetRepRange.min,
      reason: `Hit all top reps (${targetRepRange.max}) in all sets. Progressive overload: +2.5 kg weight bump.`,
    };
  }

  if (lastReps < targetRepRange.min) {
    return {
      exerciseId,
      suggestedWeightKg: lastWeight,
      suggestedReps: targetRepRange.min,
      reason: `Build volume at ${lastWeight} kg until reaching ${targetRepRange.min} reps across all sets.`,
    };
  }

  return {
    exerciseId,
    suggestedWeightKg: lastWeight,
    suggestedReps: Math.min(targetRepRange.max, lastReps + 1),
    reason: `Maintain ${lastWeight} kg and aim for +1 rep on your sets.`,
  };
}
