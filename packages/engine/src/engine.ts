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
  rpeCapped?: boolean;
  reason: string;
}

export const DEFAULT_PROGRESSION_RPE_CAP = 9.0; // NEEDS TRAINER REVIEW
export const RPE_FRIENDLY_EXPLANATION =
  'RPE 1–10 measures set effort: RPE 8 means you could still do about 2 good reps.';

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

/**
 * Double progression with an RPE cap (NEEDS TRAINER REVIEW).
 * Only bumps load (+2.5 kg) when all sets hit repHi cleanly at or below rpeCap.
 */
export function nextTarget(
  exerciseId: string,
  previousSets: WorkoutSet[],
  targetRepRange: { min: number; max: number } = { min: 8, max: 12 },
  rpeCap: number = DEFAULT_PROGRESSION_RPE_CAP,
): NextExerciseTarget {
  if (!previousSets || previousSets.length === 0) {
    return {
      exerciseId,
      suggestedWeightKg: 20,
      suggestedReps: Math.min(targetRepRange.max, Math.max(targetRepRange.min, 10)),
      rpeCapped: false,
      reason: 'Starting baseline target.',
    };
  }

  const allCompletedTopReps = previousSets.every((set) => set.reps >= targetRepRange.max);
  const lastSet = previousSets[previousSets.length - 1]!;
  const lastWeight = lastSet.weightKg;
  const lastReps = lastSet.reps;
  const recordedRpes = previousSets
    .map((s) => s.rpe)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const peakRpe = recordedRpes.length > 0 ? Math.max(...recordedRpes) : null;

  if (peakRpe !== null && peakRpe > rpeCap) {
    return {
      exerciseId,
      suggestedWeightKg: lastWeight,
      suggestedReps: Math.max(targetRepRange.min, Math.min(targetRepRange.max, lastReps)),
      rpeCapped: true,
      reason: `Peak RPE (${peakRpe}) topped your ${rpeCap} RPE cap. Keep ${lastWeight} kg controlled under RPE ${rpeCap} before adding weight.`,
    };
  }

  if (allCompletedTopReps) {
    const newWeight = lastWeight + 2.5;
    return {
      exerciseId,
      suggestedWeightKg: newWeight,
      suggestedReps: targetRepRange.min,
      rpeCapped: false,
      reason: `Hit all top reps (${targetRepRange.max}) at or below RPE ${rpeCap}. Progressive overload: +2.5 kg weight bump.`,
    };
  }

  if (lastReps < targetRepRange.min) {
    return {
      exerciseId,
      suggestedWeightKg: lastWeight,
      suggestedReps: targetRepRange.min,
      rpeCapped: false,
      reason: `Build volume at ${lastWeight} kg until reaching ${targetRepRange.min} reps across all sets.`,
    };
  }

  return {
    exerciseId,
    suggestedWeightKg: lastWeight,
    suggestedReps: Math.min(targetRepRange.max, lastReps + 1),
    rpeCapped: false,
    reason: `Maintain ${lastWeight} kg and aim for +1 rep on your sets.`,
  };
}

// ---------------------------------------------------------------------------
// Daily Check-in Rules (NEEDS DIETITIAN REVIEW / NEEDS TRAINER REVIEW)
// ---------------------------------------------------------------------------

export type DailyEnergyLevel = 'low' | 'ok' | 'high';
export type DailyHungerLevel = 'low' | 'normal' | 'high';
export type DailySorenessLevel = 'none' | 'some' | 'high';
export type DailySleepQuality = 'poor' | 'ok' | 'good';

export interface DailyCheckinHistoryEntry {
  localDate: string;
  energy: DailyEnergyLevel;
  hunger: DailyHungerLevel;
  soreness: DailySorenessLevel;
  sleep?: DailySleepQuality | null;
  skipped?: boolean;
  calorieDelta: number;
  calorieFlexUndone?: boolean;
}

export interface DailyCheckinEvaluationInput {
  energy: DailyEnergyLevel;
  hunger: DailyHungerLevel;
  soreness: DailySorenessLevel;
  sleep?: DailySleepQuality | null;
  goal: Goal;
  sex: Sex;
  baselineCalories: number | null;
  allowsCalorieTargets: boolean;
  sensitiveMode: boolean;
  eatingDisorderHistory: boolean;
  /** Flex days already applied (calorieDelta > 0 and not undone) in the prior 6 days. */
  flexDaysUsedInLast7Days: number;
  /** Consecutive high-hunger non-skipped check-in days immediately preceding today. */
  priorConsecutiveHighHungerDays: number;
  /** Optional flex ratio; defaults to 0.05 (+5%) and is hard-capped at 0.10 (+10%). */
  requestedFlexRatio?: number;
  /** Whether today's calorie flex has been undone by the user. */
  calorieFlexUndone?: boolean;
}

export interface DailyCheckinTrainingGuidance {
  shouldAdjust: boolean;
  suggestLighterOrDifferentMuscles: boolean;
  suggestShortenSession: boolean;
  volumeReductionPercent: number;
  volumeMultiplier: number;
  reason: string | null;
}

export interface DailyCheckinEvaluation {
  training: DailyCheckinTrainingGuidance;
  caloriesAllowed: boolean;
  baselineCalories: number | null;
  adjustedCalories: number | null;
  calorieDelta: number;
  flexApplied: boolean;
  flexBlockedByWeeklyLimit: boolean;
  calorieFloorEnforced: boolean;
  targetBannerText: string | null;
  calorieReason: string | null;
  consecutiveHighHungerDays: number;
  suggestWeeklyTargetIncrease: boolean;
  suggestedWeeklyIncreaseKcal: number | null;
  weeklyIncreaseSuggestionText: string | null;
}

export const DAILY_CHECKIN_DEFAULT_FLEX_RATIO = 0.05; // +5% (NEEDS DIETITIAN REVIEW)
export const DAILY_CHECKIN_MAX_FLEX_RATIO = 0.1; // +10% daily cap (NEEDS DIETITIAN REVIEW)
export const DAILY_CHECKIN_MAX_FLEX_DAYS_PER_7 = 3; // At most 3 flex days in any 7 days (NEEDS DIETITIAN REVIEW)

function formatNumberEnUs(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

function shiftYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map((v) => Number.parseInt(v, 10));
  if (!y || !m || !d) return ymd;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Counts prior flex days in the 7-day rolling window ending on `targetLocalDate`
 * (covering [targetLocalDate - 6, targetLocalDate - 1]), excluding undone entries.
 */
export function countRecentFlexDaysExcludingDate(
  history: readonly DailyCheckinHistoryEntry[],
  targetLocalDate: string,
): number {
  const windowStart = shiftYmd(targetLocalDate, -6);
  const uniqueDates = new Set<string>();
  for (const row of history) {
    if (
      !row.skipped &&
      row.localDate >= windowStart &&
      row.localDate < targetLocalDate &&
      row.calorieDelta > 0 &&
      !row.calorieFlexUndone
    ) {
      uniqueDates.add(row.localDate);
    }
  }
  return uniqueDates.size;
}

/**
 * Counts consecutive daily check-in days immediately preceding `targetLocalDate`
 * where hunger was reported as `high`.
 */
export function countPriorConsecutiveHighHungerDays(
  history: readonly DailyCheckinHistoryEntry[],
  targetLocalDate: string,
): number {
  const byDate = new Map<string, DailyCheckinHistoryEntry>();
  for (const row of history) {
    if (row.localDate < targetLocalDate && !row.skipped) {
      byDate.set(row.localDate, row);
    }
  }
  let streak = 0;
  for (let offset = 1; offset <= 14; offset += 1) {
    const dayKey = shiftYmd(targetLocalDate, -offset);
    const entry = byDate.get(dayKey);
    if (!entry || entry.hunger !== 'high') break;
    streak += 1;
  }
  return streak;
}

/**
 * Evaluates a daily check-in cleanly inside the deterministic engine (NEEDS DIETITIAN REVIEW).
 * - Training: high soreness -> lighter day / different muscles (-25 to -30% volume);
 *   low energy or poor sleep -> ~20% volume reduction or shorter session; never forces increases.
 * - Calories: only when allowed & no ED history; +5% flex (max +10%) in deficit on high hunger,
 *   capped at 3 flex days in any 7 days, respecting clinical floors & leaving baseline intact;
 *   3 high-hunger days in a row -> suggests +100..+150 kcal via weekly check-in confirmation.
 * - Blocked / ED / sensitive / null-target users get NO calorie adjustments and NO calorie wording.
 */
export function evaluateDailyCheckin(input: DailyCheckinEvaluationInput): DailyCheckinEvaluation {
  const {
    energy,
    hunger,
    soreness,
    sleep,
    goal,
    sex,
    baselineCalories,
    allowsCalorieTargets,
    sensitiveMode,
    eatingDisorderHistory,
    flexDaysUsedInLast7Days,
    priorConsecutiveHighHungerDays,
    requestedFlexRatio,
    calorieFlexUndone,
  } = input;

  // 1. Immediate training guidance (never uses calorie or weight wording)
  const lowRecovery = energy === 'low' || sleep === 'poor';
  let training: DailyCheckinTrainingGuidance;
  if (soreness === 'high') {
    const reductionPercent = lowRecovery ? 30 : 25;
    training = {
      shouldAdjust: true,
      suggestLighterOrDifferentMuscles: true,
      suggestShortenSession: lowRecovery,
      volumeReductionPercent: reductionPercent,
      volumeMultiplier: Number((1 - reductionPercent / 100).toFixed(2)),
      reason:
        'High soreness today — consider a lighter day or training different muscles and reduce volume by 25–30%.',
    };
  } else if (lowRecovery) {
    training = {
      shouldAdjust: true,
      suggestLighterOrDifferentMuscles: false,
      suggestShortenSession: true,
      volumeReductionPercent: 20,
      volumeMultiplier: 0.8,
      reason:
        energy === 'low' && sleep === 'poor'
          ? 'Low energy and poor sleep today — reduce volume by ~20% or keep the session shorter.'
          : energy === 'low'
            ? 'Low energy today — reduce volume by ~20% or shorten your session.'
            : 'Poor sleep noted — reduce volume by ~20% or shorten your session.',
    };
  } else {
    training = {
      shouldAdjust: false,
      suggestLighterOrDifferentMuscles: false,
      suggestShortenSession: false,
      volumeReductionPercent: 0,
      volumeMultiplier: 1,
      reason: null,
    };
  }

  const consecutiveHighHungerDays =
    hunger === 'high' ? Math.max(0, Math.floor(priorConsecutiveHighHungerDays)) + 1 : 0;

  // 2. Strict safety gate for calorie logic: blocked / ED / sensitive / null-target see ZERO calorie adjustments or wording
  const caloriesAllowed =
    allowsCalorieTargets &&
    !sensitiveMode &&
    !eatingDisorderHistory &&
    baselineCalories !== null &&
    Number.isFinite(baselineCalories) &&
    baselineCalories > 0;

  if (!caloriesAllowed) {
    return {
      training,
      caloriesAllowed: false,
      baselineCalories: null,
      adjustedCalories: null,
      calorieDelta: 0,
      flexApplied: false,
      flexBlockedByWeeklyLimit: false,
      calorieFloorEnforced: false,
      targetBannerText: null,
      calorieReason: null,
      consecutiveHighHungerDays,
      suggestWeeklyTargetIncrease: false,
      suggestedWeeklyIncreaseKcal: null,
      weeklyIncreaseSuggestionText: null,
    };
  }

  const floor = CALORIE_FLOORS[sex];
  const rawBaseline = Math.round(baselineCalories);
  const calorieFloorEnforced = rawBaseline < floor;
  const safeBaseline = Math.max(floor, rawBaseline);

  let adjustedCalories = safeBaseline;
  let calorieDelta = 0;
  let flexApplied = false;
  let flexBlockedByWeeklyLimit = false;
  let targetBannerText: string | null = null;
  let calorieReason: string | null = null;

  const isInDeficit = goal === 'fat_loss';
  if (hunger === 'high' && isInDeficit) {
    if (calorieFlexUndone) {
      calorieDelta = 0;
      adjustedCalories = safeBaseline;
      flexApplied = false;
      calorieReason = 'Daily calorie flex undone; back to your planned baseline.';
    } else if (flexDaysUsedInLast7Days >= DAILY_CHECKIN_MAX_FLEX_DAYS_PER_7) {
      flexBlockedByWeeklyLimit = true;
      calorieDelta = 0;
      adjustedCalories = safeBaseline;
      calorieReason =
        'You have already used 3 higher-hunger flex days in the past 7 days, so today stays at your baseline.';
    } else {
      const clampedRatio = Math.min(
        DAILY_CHECKIN_MAX_FLEX_RATIO,
        Math.max(
          DAILY_CHECKIN_DEFAULT_FLEX_RATIO,
          Number.isFinite(requestedFlexRatio)
            ? (requestedFlexRatio as number)
            : DAILY_CHECKIN_DEFAULT_FLEX_RATIO,
        ),
      );
      const maxDailyCapTotal = Math.round(safeBaseline * (1 + DAILY_CHECKIN_MAX_FLEX_RATIO));
      const maxDelta = Math.max(0, maxDailyCapTotal - safeBaseline);
      const rawDelta = Math.round(safeBaseline * clampedRatio);
      calorieDelta = Math.min(rawDelta, maxDelta);
      adjustedCalories = Math.max(floor, safeBaseline + calorieDelta);
      flexApplied = calorieDelta > 0;
      if (flexApplied) {
        targetBannerText = `Today's target ${formatNumberEnUs(adjustedCalories)} kcal (+${formatNumberEnUs(calorieDelta)}, higher hunger)`;
        calorieReason = `Added +${formatNumberEnUs(calorieDelta)} kcal (+${Math.round((calorieDelta / safeBaseline) * 100)}%) for higher hunger today; your baseline target stays unchanged.`;
      }
    }
  }

  let suggestWeeklyTargetIncrease = false;
  let suggestedWeeklyIncreaseKcal: number | null = null;
  let weeklyIncreaseSuggestionText: string | null = null;

  if (isInDeficit && hunger === 'high' && consecutiveHighHungerDays >= 3) {
    suggestWeeklyTargetIncrease = true;
    const rawSuggestion = Math.round((safeBaseline * 0.05) / 25) * 25;
    suggestedWeeklyIncreaseKcal = Math.min(150, Math.max(100, rawSuggestion));
    weeklyIncreaseSuggestionText = `High hunger 3 days in a row — consider confirming a lasting +${suggestedWeeklyIncreaseKcal} kcal adjustment in your weekly check-in.`;
  }

  return {
    training,
    caloriesAllowed: true,
    baselineCalories: safeBaseline,
    adjustedCalories,
    calorieDelta,
    flexApplied,
    flexBlockedByWeeklyLimit,
    calorieFloorEnforced,
    targetBannerText,
    calorieReason,
    consecutiveHighHungerDays,
    suggestWeeklyTargetIncrease,
    suggestedWeeklyIncreaseKcal,
    weeklyIncreaseSuggestionText,
  };
}

// ---------------------------------------------------------------------------
// Weigh-in Cadence & Reminder Rules (NEEDS DIETITIAN REVIEW)
// ---------------------------------------------------------------------------

export type WeighInFrequency = 'daily' | 'weekly' | 'monthly' | 'when_remember';

export interface WeighInCadenceAdaptationInput {
  frequency: WeighInFrequency;
  entries: ReadonlyArray<{ day: string; weightKg: number }>;
  referenceDay: string;
  previousCalories: number | null;
  goal: Goal;
  sex: Sex;
  energyRating: 1 | 2 | 3 | 4 | 5;
  hungerRating: 1 | 2 | 3 | 4 | 5;
  sorenessRating: 1 | 2 | 3 | 4 | 5;
  adherencePercent: number;
  allowsCalorieTargets: boolean;
  allowsWeightTargets: boolean;
  sensitiveMode: boolean;
  eatingDisorderHistory: boolean;
  daysSinceLastAdaptation?: number;
}

export interface WeighInCadenceAdaptationResult {
  mode: 'blocked' | 'waiting_for_data' | 'auto_eligible' | 'suggestion_only';
  eligibleForAdjustment: boolean;
  isSuggestionOnly: boolean;
  newCalories: number | null;
  calorieChange: number;
  reason: string | null;
  isFloorEnforced: boolean;
}

function diffDaysUtc(laterYmd: string, earlierYmd: string): number {
  const [y1, m1, d1] = laterYmd.split('-').map((v) => Number.parseInt(v, 10));
  const [y2, m2, d2] = earlierYmd.split('-').map((v) => Number.parseInt(v, 10));
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t1 - t2) / 86_400_000);
}

function avgWeight(items: ReadonlyArray<{ weightKg: number }>): number {
  return (
    Math.round((items.reduce((sum, item) => sum + item.weightKg, 0) / items.length) * 100) / 100
  );
}

/**
 * Adapts calories according to the user's chosen weigh-in cadence (NEEDS DIETITIAN REVIEW):
 * - Daily: weekly adjustment from 7-day rolling averages
 * - Weekly: every 14 days with >= 3 weigh-ins over 14 days
 * - Monthly: suggestion only (>= 2 weigh-ins >= 28 days apart), capped at +/- 3%
 * - Never weakens clinical floors; strictly withheld for blocked/ED-history/sensitive users.
 */
export function adaptByWeighInCadence(
  input: WeighInCadenceAdaptationInput,
): WeighInCadenceAdaptationResult {
  const {
    frequency,
    entries,
    referenceDay,
    previousCalories,
    goal,
    sex,
    energyRating,
    hungerRating,
    sorenessRating,
    adherencePercent,
    allowsCalorieTargets,
    allowsWeightTargets,
    sensitiveMode,
    eatingDisorderHistory,
    daysSinceLastAdaptation,
  } = input;

  if (
    !allowsCalorieTargets ||
    !allowsWeightTargets ||
    sensitiveMode ||
    eatingDisorderHistory ||
    previousCalories === null ||
    !Number.isFinite(previousCalories) ||
    previousCalories <= 0
  ) {
    return {
      mode: 'blocked',
      eligibleForAdjustment: false,
      isSuggestionOnly: false,
      newCalories: null,
      calorieChange: 0,
      reason: null,
      isFloorEnforced: false,
    };
  }

  const floor = CALORIE_FLOORS[sex];
  const safeBaseline = Math.max(floor, Math.round(previousCalories));
  const sorted = entries
    .filter((e) => Number.isFinite(e.weightKg) && e.weightKg > 0 && e.day <= referenceDay)
    .sort((a, b) => a.day.localeCompare(b.day));

  if (frequency === 'daily') {
    if (daysSinceLastAdaptation !== undefined && daysSinceLastAdaptation < 7) {
      return {
        mode: 'waiting_for_data',
        eligibleForAdjustment: false,
        isSuggestionOnly: false,
        newCalories: safeBaseline,
        calorieChange: 0,
        reason: 'Daily weighers review targets once every 7 days.',
        isFloorEnforced: safeBaseline === floor,
      };
    }
    const recentStart = shiftYmd(referenceDay, -6);
    const priorStart = shiftYmd(referenceDay, -13);
    const priorEnd = shiftYmd(referenceDay, -7);
    const recent = sorted.filter((e) => e.day >= recentStart);
    const prior = sorted.filter((e) => e.day >= priorStart && e.day <= priorEnd);
    if (recent.length === 0 || (prior.length === 0 && sorted.length < 2)) {
      return {
        mode: 'waiting_for_data',
        eligibleForAdjustment: false,
        isSuggestionOnly: false,
        newCalories: safeBaseline,
        calorieChange: 0,
        reason: 'Log weigh-ins across this week and last week to calculate a reliable 7-day trend.',
        isFloorEnforced: safeBaseline === floor,
      };
    }
    const currentKg = avgWeight(recent);
    const prevKg = prior.length > 0 ? avgWeight(prior) : sorted[0]!.weightKg;
    const adapted = adaptWeekly({
      currentWeightKg: currentKg,
      previousWeightKg: prevKg,
      previousCalories: safeBaseline,
      goal,
      sex,
      energyRating,
      hungerRating,
      sorenessRating,
      adherencePercent,
      daysSinceCheckIn: 7,
    });
    return {
      mode: 'auto_eligible',
      eligibleForAdjustment: true,
      isSuggestionOnly: false,
      newCalories: adapted.newCalories,
      calorieChange: adapted.calorieChange,
      reason: adapted.reason,
      isFloorEnforced: adapted.isFloorEnforced,
    };
  }

  if (frequency === 'weekly') {
    const win14Start = shiftYmd(referenceDay, -13);
    const entries14 = sorted.filter((e) => e.day >= win14Start);
    if (
      entries14.length < 3 ||
      (daysSinceLastAdaptation !== undefined && daysSinceLastAdaptation < 14)
    ) {
      return {
        mode: 'waiting_for_data',
        eligibleForAdjustment: false,
        isSuggestionOnly: false,
        newCalories: safeBaseline,
        calorieChange: 0,
        reason:
          'Weekly weigh-ins adjust every 14 days once at least 3 weigh-ins are logged over 14 days.',
        isFloorEnforced: safeBaseline === floor,
      };
    }
    const recentStart = shiftYmd(referenceDay, -6);
    const recent7 = entries14.filter((e) => e.day >= recentStart);
    const prior7 = entries14.filter((e) => e.day < recentStart);
    const mid = Math.max(1, Math.floor(entries14.length / 2));
    const currentKg = recent7.length > 0 ? avgWeight(recent7) : avgWeight(entries14.slice(mid));
    const prevKg = prior7.length > 0 ? avgWeight(prior7) : avgWeight(entries14.slice(0, mid));
    const adapted = adaptWeekly({
      currentWeightKg: currentKg,
      previousWeightKg: prevKg,
      previousCalories: safeBaseline,
      goal,
      sex,
      energyRating,
      hungerRating,
      sorenessRating,
      adherencePercent,
      daysSinceCheckIn: 14,
    });
    return {
      mode: 'auto_eligible',
      eligibleForAdjustment: true,
      isSuggestionOnly: false,
      newCalories: adapted.newCalories,
      calorieChange: adapted.calorieChange,
      reason: adapted.reason,
      isFloorEnforced: adapted.isFloorEnforced,
    };
  }

  if (frequency === 'monthly') {
    if (sorted.length < 2) {
      return {
        mode: 'waiting_for_data',
        eligibleForAdjustment: false,
        isSuggestionOnly: true,
        newCalories: safeBaseline,
        calorieChange: 0,
        reason:
          'Monthly weigh-ins require at least 2 weigh-ins spaced 28+ days apart before suggesting a change.',
        isFloorEnforced: safeBaseline === floor,
      };
    }
    const earliest = sorted[0]!;
    const latest = sorted[sorted.length - 1]!;
    const spanDays = diffDaysUtc(latest.day, earliest.day);
    if (spanDays < 28 || (daysSinceLastAdaptation !== undefined && daysSinceLastAdaptation < 28)) {
      return {
        mode: 'waiting_for_data',
        eligibleForAdjustment: false,
        isSuggestionOnly: true,
        newCalories: safeBaseline,
        calorieChange: 0,
        reason:
          'Monthly weigh-ins require at least 2 weigh-ins spaced 28+ days apart before suggesting a change.',
        isFloorEnforced: safeBaseline === floor,
      };
    }
    const adapted = adaptWeekly({
      currentWeightKg: latest.weightKg,
      previousWeightKg: earliest.weightKg,
      previousCalories: safeBaseline,
      goal,
      sex,
      energyRating,
      hungerRating,
      sorenessRating,
      adherencePercent,
      daysSinceCheckIn: spanDays,
    });
    const maxDelta = Math.round(safeBaseline * 0.03);
    const cappedDelta = Math.max(-maxDelta, Math.min(maxDelta, adapted.calorieChange));
    let finalCalories = safeBaseline + cappedDelta;
    let floorEnforced = adapted.isFloorEnforced;
    if (finalCalories < floor) {
      finalCalories = floor;
      floorEnforced = true;
    }
    const actualDelta = finalCalories - safeBaseline;
    return {
      mode: 'suggestion_only',
      eligibleForAdjustment: true,
      isSuggestionOnly: true,
      newCalories: finalCalories,
      calorieChange: actualDelta,
      reason: `Suggestion only (monthly trend, capped at 3%): ${adapted.reason}`,
      isFloorEnforced: floorEnforced,
    };
  }

  // 'when_remember': gentle suggestion only when enough spaced data exists
  const win14 = sorted.filter((e) => e.day >= shiftYmd(referenceDay, -13));
  if (win14.length < 3) {
    return {
      mode: 'waiting_for_data',
      eligibleForAdjustment: false,
      isSuggestionOnly: true,
      newCalories: safeBaseline,
      calorieChange: 0,
      reason: 'Log weigh-ins whenever it suits you — suggestions appear once a trend forms.',
      isFloorEnforced: safeBaseline === floor,
    };
  }
  const mid = Math.max(1, Math.floor(win14.length / 2));
  const adapted = adaptWeekly({
    currentWeightKg: avgWeight(win14.slice(mid)),
    previousWeightKg: avgWeight(win14.slice(0, mid)),
    previousCalories: safeBaseline,
    goal,
    sex,
    energyRating,
    hungerRating,
    sorenessRating,
    adherencePercent,
    daysSinceCheckIn: 14,
  });
  return {
    mode: 'suggestion_only',
    eligibleForAdjustment: true,
    isSuggestionOnly: true,
    newCalories: adapted.newCalories,
    calorieChange: adapted.calorieChange,
    reason: `Suggestion only: ${adapted.reason}`,
    isFloorEnforced: adapted.isFloorEnforced,
  };
}

export interface WeighInDueInput {
  frequency: WeighInFrequency;
  weighInDay: number; // 0 (Sun) - 6 (Sat) for weekly, 1 - 31 for monthly
  weighInTime: string; // 'HH:MM'
  currentLocalDate: string; // YYYY-MM-DD
  currentTimeHhMm?: string; // 'HH:MM'
  loggedWeightDates: readonly string[];
  allowsWeightTargets: boolean;
  sensitiveMode: boolean;
  eatingDisorderHistory: boolean;
  skippedForDate?: string | null;
  snoozedUntilIso?: string | null;
  nowIso?: string;
}

export interface WeighInDueResult {
  showCard: boolean;
  isDue: boolean;
  isOverdue: boolean;
  message: string | null;
}

/**
 * Ensures weigh-in reminder times never fire inside quiet hours (22:00 - 07:00).
 */
export function normalizeReminderTimeOutsideQuietHours(hhmm: string): {
  hour: number;
  minute: number;
  adjustedForQuietHours: boolean;
} {
  const [hRaw, mRaw] = hhmm.split(':').map((n) => Number.parseInt(n, 10));
  const hour = Number.isFinite(hRaw) ? Math.max(0, Math.min(23, hRaw!)) : 7;
  const minute = Number.isFinite(mRaw) ? Math.max(0, Math.min(59, mRaw!)) : 30;
  if (hour >= 22 || hour < 7) {
    return { hour: 7, minute: 30, adjustedForQuietHours: true };
  }
  return { hour, minute, adjustedForQuietHours: false };
}

/**
 * Determines whether the quiet "Log weight" card should appear on Today.
 * Never shows for blocked, eating-disorder-history, sensitive-mode, or 'when_remember' users,
 * and never uses shaming copy for missed weigh-ins.
 */
export function evaluateWeighInDue(input: WeighInDueInput): WeighInDueResult {
  const {
    frequency,
    weighInDay,
    weighInTime,
    currentLocalDate,
    currentTimeHhMm = '09:00',
    loggedWeightDates,
    allowsWeightTargets,
    sensitiveMode,
    eatingDisorderHistory,
    skippedForDate,
    snoozedUntilIso,
    nowIso = new Date().toISOString(),
  } = input;

  if (!allowsWeightTargets || sensitiveMode || eatingDisorderHistory) {
    return { showCard: false, isDue: false, isOverdue: false, message: null };
  }

  if (frequency === 'when_remember') {
    return { showCard: false, isDue: false, isOverdue: false, message: null };
  }

  if (skippedForDate === currentLocalDate) {
    return { showCard: false, isDue: false, isOverdue: false, message: null };
  }

  if (snoozedUntilIso && Date.parse(snoozedUntilIso) > Date.parse(nowIso)) {
    return { showCard: false, isDue: false, isOverdue: false, message: null };
  }

  if (loggedWeightDates.includes(currentLocalDate)) {
    return { showCard: false, isDue: false, isOverdue: false, message: null };
  }

  const [y, m, d] = currentLocalDate.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m || !d) {
    return { showCard: false, isDue: false, isOverdue: false, message: null };
  }
  const todayUtc = new Date(Date.UTC(y, m - 1, d));
  const todayWeekday = todayUtc.getUTCDay(); // 0=Sun..6=Sat

  if (frequency === 'daily') {
    const pastReminder = currentTimeHhMm >= weighInTime;
    if (!pastReminder) {
      return { showCard: false, isDue: false, isOverdue: false, message: null };
    }
    return {
      showCard: true,
      isDue: true,
      isOverdue: false,
      message: 'Quick daily weigh-in when you are ready.',
    };
  }

  if (frequency === 'weekly') {
    const scheduledWeekday = Math.max(0, Math.min(6, Math.round(weighInDay)));
    const deltaDays = (todayWeekday - scheduledWeekday + 7) % 7;
    const lastScheduledDate = shiftYmd(currentLocalDate, -deltaDays);
    const loggedThisCycle = loggedWeightDates.some((dt) => dt >= lastScheduledDate);
    if (loggedThisCycle) {
      return { showCard: false, isDue: false, isOverdue: false, message: null };
    }
    if (deltaDays === 0 && currentTimeHhMm < weighInTime) {
      return { showCard: false, isDue: false, isOverdue: false, message: null };
    }
    const isOverdue = deltaDays > 0;
    return {
      showCard: true,
      isDue: true,
      isOverdue,
      message: isOverdue
        ? 'Log your weekly weight when convenient — missed days simply move to the next cycle.'
        : 'Weekly weigh-in day.',
    };
  }

  // Monthly: scheduled day of month (clamped to month's days)
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const clampedTargetDay = Math.max(1, Math.min(daysInMonth, Math.round(weighInDay || 1)));
  if (d < clampedTargetDay) {
    return { showCard: false, isDue: false, isOverdue: false, message: null };
  }
  const scheduledDateThisMonth = `${y}-${String(m).padStart(2, '0')}-${String(clampedTargetDay).padStart(2, '0')}`;
  const loggedThisMonthCycle = loggedWeightDates.some((dt) => dt >= scheduledDateThisMonth);
  if (loggedThisMonthCycle) {
    return { showCard: false, isDue: false, isOverdue: false, message: null };
  }
  if (d === clampedTargetDay && currentTimeHhMm < weighInTime) {
    return { showCard: false, isDue: false, isOverdue: false, message: null };
  }
  const isOverdue = d > clampedTargetDay;
  return {
    showCard: true,
    isDue: true,
    isOverdue,
    message: isOverdue
      ? 'Monthly check-in weight when ready — no pressure.'
      : 'Monthly weigh-in day.',
  };
}
