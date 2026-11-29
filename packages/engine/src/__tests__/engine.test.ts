import { describe, it, expect } from 'vitest';
import {
  calculateBmr,
  calculateTdee,
  calculateBmi,
  screen,
  calculateTargets,
  adaptWeekly,
  nextTarget,
  CALORIE_FLOORS,
  UserProfile,
  CheckInInput,
  WorkoutSet,
} from '../engine.js';

describe('BMR Calculation (Mifflin-St Jeor)', () => {
  it('correctly calculates BMR for male (10W + 6.25H - 5A + 5)', () => {
    // 80kg, 180cm, 30yo male
    // 10*80 (800) + 6.25*180 (1125) - 5*30 (150) + 5 = 1780
    const bmr = calculateBmr(80, 180, 30, 'male');
    expect(bmr).toBe(1780);
  });

  it('correctly calculates BMR for female (10W + 6.25H - 5A - 161)', () => {
    // 60kg, 165cm, 28yo female
    // 10*60 (600) + 6.25*165 (1031.25) - 5*28 (140) - 161 = 1330.25 -> 1330
    const bmr = calculateBmr(60, 165, 28, 'female');
    expect(bmr).toBe(1330);
  });

  it('throws for invalid zero or negative measurements', () => {
    expect(() => calculateBmr(0, 170, 25, 'male')).toThrow();
    expect(() => calculateBmr(70, -170, 25, 'female')).toThrow();
    expect(() => calculateBmr(70, 170, 0, 'male')).toThrow();
  });
});

describe('TDEE Calculation', () => {
  it('scales BMR by activity multiplier', () => {
    const bmr = 1500;
    expect(calculateTdee(bmr, 'sedentary')).toBe(1800); // 1.2
    expect(calculateTdee(bmr, 'light')).toBe(2063); // 1.375
    expect(calculateTdee(bmr, 'moderate')).toBe(2325); // 1.55
    expect(calculateTdee(bmr, 'very_active')).toBe(2588); // 1.725
    expect(calculateTdee(bmr, 'athlete')).toBe(2850); // 1.9
  });
});

describe('BMI Calculation', () => {
  it('calculates BMI with 1 decimal precision', () => {
    // 70kg, 175cm -> 70 / (1.75^2) = 22.857 -> 22.9
    expect(calculateBmi(70, 175)).toBe(22.9);
  });

  it('returns 0 for non-positive height', () => {
    expect(calculateBmi(70, 0)).toBe(0);
  });
});

describe('Clinical Safety Screening Guardrails (screen)', () => {
  const baseProfile: UserProfile = {
    ageYears: 25,
    sex: 'male',
    heightCm: 175,
    weightKg: 75,
    goal: 'maintenance',
    activityLevel: 'moderate',
  };

  it('clears normal adult profile', () => {
    const res = screen(baseProfile);
    expect(res.status).toBe('cleared');
    expect(res.allowsCalorieTargets).toBe(true);
    expect(res.sensitiveModeForced).toBe(false);
  });

  it('blocks users under 18 years old', () => {
    const res = screen({ ...baseProfile, ageYears: 17 });
    expect(res.status).toBe('blocked');
    expect(res.flags).toContain('under_18');
    expect(res.allowsCalorieTargets).toBe(false);
  });

  it('blocks users with eating disorder history and forces sensitive mode', () => {
    const res = screen({
      ...baseProfile,
      flags: { eatingDisorderHistory: true },
    });
    expect(res.status).toBe('blocked');
    expect(res.flags).toContain('eating_disorder_history');
    expect(res.sensitiveModeForced).toBe(true);
    expect(res.allowsCalorieTargets).toBe(false);
    expect(res.helplineNumber).toBeDefined();
  });

  it('blocks underweight users (BMI < 18.5) seeking fat loss', () => {
    // 50kg, 175cm -> BMI ~ 16.3
    const res = screen({
      ...baseProfile,
      weightKg: 50,
      goal: 'fat_loss',
    });
    expect(res.status).toBe('blocked');
    expect(res.flags).toContain('underweight_deficit_attempt');
    expect(res.allowsCalorieTargets).toBe(false);
  });

  it('allows underweight users seeking maintenance or muscle gain with caution', () => {
    const res = screen({
      ...baseProfile,
      weightKg: 50,
      goal: 'muscle_gain',
    });
    expect(res.status).toBe('caution');
    expect(res.flags).toContain('underweight_maintenance');
    expect(res.allowsCalorieTargets).toBe(true);
  });

  it('blocks pregnancy or nursing users seeking fat loss', () => {
    const res = screen({
      ...baseProfile,
      sex: 'female',
      goal: 'fat_loss',
      flags: { pregnancyOrNursing: true },
    });
    expect(res.status).toBe('blocked');
    expect(res.flags).toContain('pregnancy_nursing_deficit');
    expect(res.allowsCalorieTargets).toBe(false);
  });

  it('flags caution for reported injuries or medical conditions', () => {
    const res = screen({
      ...baseProfile,
      injuries: ['knee', 'shoulder'],
      flags: { medicalConditions: ['hypertension'] },
    });
    expect(res.status).toBe('caution');
    expect(res.flags).toContain('injuries_present');
    expect(res.flags).toContain('medical_conditions');
    expect(res.allowsCalorieTargets).toBe(true);
  });
});

describe('Target Calculations (calculateTargets)', () => {
  it('calculates fat loss targets with deficit and protein priority', () => {
    const profile: UserProfile = {
      ageYears: 28,
      sex: 'male',
      heightCm: 180,
      weightKg: 85,
      goal: 'fat_loss',
      activityLevel: 'moderate',
    };
    const targets = calculateTargets(profile);
    expect(targets.dailyCalories).toBeLessThan(targets.tdee);
    expect(targets.calorieDelta).toBeLessThan(0);
    // Protein at 2.0g/kg for fat loss: 85 * 2 = 170g
    expect(targets.proteinGrams).toBe(170);
    // Hydration: 85 * 35 = 2975 ml
    expect(targets.waterMl).toBe(2975);
    expect(targets.dailySteps).toBe(10000);
  });

  it('enforces calorie floor for females (min 1,200 kcal)', () => {
    // Very small, older sedentary female with low TDEE
    const profile: UserProfile = {
      ageYears: 65,
      sex: 'female',
      heightCm: 145,
      weightKg: 42,
      goal: 'fat_loss',
      activityLevel: 'sedentary',
    };
    const targets = calculateTargets(profile);
    expect(targets.dailyCalories).toBe(CALORIE_FLOORS.female);
    expect(targets.isFloorEnforced).toBe(true);
  });

  it('enforces calorie floor for males (min 1,500 kcal)', () => {
    const profile: UserProfile = {
      ageYears: 65,
      sex: 'male',
      heightCm: 155,
      weightKg: 50,
      goal: 'fat_loss',
      activityLevel: 'sedentary',
    };
    const targets = calculateTargets(profile);
    expect(targets.dailyCalories).toBe(CALORIE_FLOORS.male);
    expect(targets.isFloorEnforced).toBe(true);
  });

  it('clamps water intake between MIN_WATER_ML and MAX_WATER_ML', () => {
    // Lightweight profile: 40kg -> 40 * 35 = 1400 ml -> clamped to 2000
    const lightProfile: UserProfile = {
      ageYears: 25,
      sex: 'female',
      heightCm: 155,
      weightKg: 40,
      goal: 'maintenance',
      activityLevel: 'light',
    };
    expect(calculateTargets(lightProfile).waterMl).toBe(2000);

    // Heavyweight profile: 150kg -> 150 * 35 = 5250 ml -> clamped to 4500
    const heavyProfile: UserProfile = {
      ageYears: 25,
      sex: 'male',
      heightCm: 195,
      weightKg: 150,
      goal: 'maintenance',
      activityLevel: 'light',
    };
    expect(calculateTargets(heavyProfile).waterMl).toBe(4500);
  });

  it('throws error when calculateTargets is invoked on blocked profile', () => {
    const blockedProfile: UserProfile = {
      ageYears: 16,
      sex: 'male',
      heightCm: 170,
      weightKg: 65,
      goal: 'fat_loss',
      activityLevel: 'moderate',
    };
    expect(() => calculateTargets(blockedProfile)).toThrow(/blocked profile/);
  });
});

describe('Weekly Adaptation Engine (adaptWeekly)', () => {
  const baseCheckIn: CheckInInput = {
    currentWeightKg: 80,
    previousWeightKg: 80,
    previousCalories: 2000,
    goal: 'fat_loss',
    sex: 'male',
    energyRating: 4,
    hungerRating: 3,
    sorenessRating: 2,
    adherencePercent: 90,
    daysSinceCheckIn: 7,
  };

  it('does not adjust calories if adherence is below 75%', () => {
    const res = adaptWeekly({ ...baseCheckIn, adherencePercent: 70 });
    expect(res.calorieChange).toBe(0);
    expect(res.newCalories).toBe(2000);
    expect(res.reason).toMatch(/Adherence was 70%/);
  });

  it('increases calories (+150 kcal) if fat loss exceeds 1.5% in a week', () => {
    // 80kg -> 78kg is -2kg (2.5% loss in a week, too rapid)
    const res = adaptWeekly({
      ...baseCheckIn,
      previousWeightKg: 80,
      currentWeightKg: 78,
    });
    expect(res.calorieChange).toBe(150);
    expect(res.newCalories).toBe(2150);
  });

  it('decreases calories (-100 kcal) if fat loss stalled and adherence is high', () => {
    // Weight remained exactly 80kg
    const res = adaptWeekly({
      ...baseCheckIn,
      previousWeightKg: 80,
      currentWeightKg: 80,
      adherencePercent: 90,
    });
    expect(res.calorieChange).toBe(-100);
    expect(res.newCalories).toBe(1900);
  });

  it('does not lower calories below the clinical floor on stalled fat loss', () => {
    const res = adaptWeekly({
      ...baseCheckIn,
      sex: 'male',
      previousCalories: 1520, // floor is 1500
      previousWeightKg: 80,
      currentWeightKg: 80,
    });
    expect(res.newCalories).toBe(1500);
    expect(res.isFloorEnforced).toBe(true);
  });

  it('decreases surplus if muscle gain exceeds 0.6% per week', () => {
    // 70kg -> 71kg is +1.4% (too fast gain)
    const res = adaptWeekly({
      ...baseCheckIn,
      goal: 'muscle_gain',
      previousCalories: 2500,
      previousWeightKg: 70,
      currentWeightKg: 71,
    });
    expect(res.calorieChange).toBe(-100);
    expect(res.newCalories).toBe(2400);
  });
});

describe('Progressive Overload Target Generator (nextTarget)', () => {
  it('increases weight by 2.5 kg when all top reps are achieved', () => {
    const sets: WorkoutSet[] = [
      { setNumber: 1, weightKg: 50, reps: 12 },
      { setNumber: 2, weightKg: 50, reps: 12 },
      { setNumber: 3, weightKg: 50, reps: 12 },
    ];
    const target = nextTarget('bench_press', sets, { min: 8, max: 12 });
    expect(target.suggestedWeightKg).toBe(52.5);
    expect(target.suggestedReps).toBe(8);
  });

  it('suggests rep increment when not all top reps are completed', () => {
    const sets: WorkoutSet[] = [
      { setNumber: 1, weightKg: 50, reps: 12 },
      { setNumber: 2, weightKg: 50, reps: 10 },
      { setNumber: 3, weightKg: 50, reps: 9 },
    ];
    const target = nextTarget('bench_press', sets, { min: 8, max: 12 });
    expect(target.suggestedWeightKg).toBe(50);
    expect(target.suggestedReps).toBe(10); // last reps was 9 -> +1
  });
});
