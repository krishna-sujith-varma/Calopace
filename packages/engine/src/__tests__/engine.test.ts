import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  calculateBmr,
  calculateTdee,
  calculateBmi,
  screen,
  calculateTargets,
  computeTargets,
  allocateMacros,
  adaptWeekly,
  nextTarget,
  CALORIE_FLOORS,
  UserProfile,
  CheckInInput,
  WorkoutSet,
} from '../engine';
import { loadHelplineConfig } from '../helplines';
import * as seedEngine from '../../../../seed/engine';

describe('Seed Engine Parity Verification', () => {
  it('matches all core mathematical functions exported by /seed/engine.ts', () => {
    const sample: UserProfile = {
      ageYears: 28,
      sex: 'male',
      heightCm: 180,
      weightKg: 82,
      goal: 'fat_loss',
      activityLevel: 'moderate',
    };
    expect(calculateBmr(80, 180, 30, 'male')).toBe(seedEngine.calculateBmr(80, 180, 30, 'male'));
    expect(calculateTdee(1780, 'moderate')).toBe(seedEngine.calculateTdee(1780, 'moderate'));
    expect(calculateBmi(82, 180)).toBe(seedEngine.calculateBmi(82, 180));
    const engineTargets = calculateTargets(sample);
    const seedTargets = seedEngine.calculateTargets(sample);
    expect(engineTargets.dailyCalories).toBe(seedTargets.dailyCalories);
    expect(engineTargets.bmr).toBe(seedTargets.bmr);
    expect(engineTargets.tdee).toBe(seedTargets.tdee);
    expect(engineTargets.proteinGrams).toBe(seedTargets.proteinGrams);
    expect(engineTargets.fatGrams).toBe(seedTargets.fatGrams);
    expect(engineTargets.waterMl).toBe(seedTargets.waterMl);
    expect(engineTargets.dailySteps).toBe(seedTargets.dailySteps);
    expect(Math.abs(engineTargets.carbsGrams - seedTargets.carbsGrams)).toBeLessThanOrEqual(1);
    expect(computeTargets(sample)).toEqual(engineTargets);
    expect(
      adaptWeekly({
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
      }),
    ).toEqual(
      seedEngine.adaptWeekly({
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
      }),
    );
    expect(nextTarget('bench', [{ setNumber: 1, weightKg: 40, reps: 12 }])).toEqual(
      seedEngine.nextTarget('bench', [{ setNumber: 1, weightKg: 40, reps: 12 }]),
    );
  });
});

describe('BMR Calculation (Mifflin-St Jeor)', () => {
  it('correctly calculates BMR for male (10W + 6.25H - 5A + 5)', () => {
    expect(calculateBmr(80, 180, 30, 'male')).toBe(1780);
  });

  it('correctly calculates BMR for female (10W + 6.25H - 5A - 161)', () => {
    expect(calculateBmr(60, 165, 28, 'female')).toBe(1330);
  });

  it('throws for invalid zero or negative measurements', () => {
    expect(() => calculateBmr(0, 170, 25, 'male')).toThrow();
    expect(() => calculateBmr(70, -170, 25, 'female')).toThrow();
    expect(() => calculateBmr(70, 170, 0, 'male')).toThrow();
  });
});

describe('TDEE & BMI Calculation', () => {
  it('scales BMR by activity multiplier', () => {
    const bmr = 1500;
    expect(calculateTdee(bmr, 'sedentary')).toBe(1800);
    expect(calculateTdee(bmr, 'light')).toBe(2063);
    expect(calculateTdee(bmr, 'moderate')).toBe(2325);
    expect(calculateTdee(bmr, 'very_active')).toBe(2588);
    expect(calculateTdee(bmr, 'athlete')).toBe(2850);
  });

  it('calculates BMI with 1 decimal precision and guards zero height', () => {
    expect(calculateBmi(70, 175)).toBe(22.9);
    expect(calculateBmi(70, 0)).toBe(0);
  });
});

describe('Clinical Safety Screening Guardrails (All Blocked & Caution Paths)', () => {
  const baseProfile: UserProfile = {
    ageYears: 25,
    sex: 'male',
    heightCm: 175,
    weightKg: 75,
    goal: 'maintenance',
    activityLevel: 'moderate',
  };

  it('clears normal adult profile with full calorie & weight target permissions', () => {
    const res = screen(baseProfile);
    expect(res.status).toBe('cleared');
    expect(res.allowsCalorieTargets).toBe(true);
    expect(res.allowsWeightTargets).toBe(true);
    expect(res.sensitiveModeForced).toBe(false);
  });

  it('BLOCKED path 1: blocks users under 18 years old and denies calorie/weight targets', () => {
    const res = screen({ ...baseProfile, ageYears: 17 });
    expect(res.status).toBe('blocked');
    expect(res.flags).toContain('under_18');
    expect(res.allowsCalorieTargets).toBe(false);
    expect(res.allowsWeightTargets).toBe(false);
    expect(() => calculateTargets({ ...baseProfile, ageYears: 17 })).toThrow(/blocked profile/);
  });

  it('BLOCKED path 2: blocks eating disorder history, denies calorie/weight targets, forces sensitive mode, uses owner helpline config', () => {
    const res = screen({
      ...baseProfile,
      countryCode: 'IN',
      flags: { eatingDisorderHistory: true },
    });
    expect(res.status).toBe('blocked');
    expect(res.flags).toContain('eating_disorder_history');
    expect(res.sensitiveModeForced).toBe(true);
    expect(res.allowsCalorieTargets).toBe(false);
    expect(res.allowsWeightTargets).toBe(false);
    expect(Array.isArray(res.helplineResources)).toBe(true);
    expect(() =>
      calculateTargets({ ...baseProfile, flags: { eatingDisorderHistory: true } }),
    ).toThrow(/blocked profile/);
  });

  it('BLOCKED path 3: blocks underweight (BMI < 18.5) seeking fat loss and denies calorie/weight targets', () => {
    const res = screen({
      ...baseProfile,
      weightKg: 50,
      goal: 'fat_loss',
    });
    expect(res.status).toBe('blocked');
    expect(res.flags).toContain('underweight_deficit_attempt');
    expect(res.allowsCalorieTargets).toBe(false);
    expect(res.allowsWeightTargets).toBe(false);
    expect(() => calculateTargets({ ...baseProfile, weightKg: 50, goal: 'fat_loss' })).toThrow(
      /blocked profile/,
    );
  });

  it('BLOCKED path 4: blocks pregnancy or nursing users seeking fat loss and denies calorie/weight targets', () => {
    const profile: UserProfile = {
      ...baseProfile,
      sex: 'female',
      goal: 'fat_loss',
      flags: { pregnancyOrNursing: true },
    };
    const res = screen(profile);
    expect(res.status).toBe('blocked');
    expect(res.flags).toContain('pregnancy_nursing_deficit');
    expect(res.allowsCalorieTargets).toBe(false);
    expect(res.allowsWeightTargets).toBe(false);
    expect(() => calculateTargets(profile)).toThrow(/blocked profile/);
  });

  it('CAUTION path 1: flags underweight users seeking maintenance/muscle gain', () => {
    const res = screen({
      ...baseProfile,
      weightKg: 50,
      goal: 'muscle_gain',
    });
    expect(res.status).toBe('caution');
    expect(res.flags).toContain('underweight_maintenance');
    expect(res.allowsCalorieTargets).toBe(true);
    expect(res.allowsWeightTargets).toBe(true);
  });

  it('CAUTION path 2: flags high BMI (> 35)', () => {
    const res = screen({
      ...baseProfile,
      heightCm: 170,
      weightKg: 115, // BMI 39.8
      goal: 'fat_loss',
    });
    expect(res.status).toBe('caution');
    expect(res.flags).toContain('high_bmi_caution');
    expect(res.allowsCalorieTargets).toBe(true);
  });

  it('CAUTION path 3 & 4: flags medical conditions and physical injuries', () => {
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

  it('contains zero hard-coded phone numbers in packages/engine source code and loads owner config cleanly', () => {
    const engineSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/engine.ts').includes('packages')
        ? path.resolve(process.cwd(), 'src/engine.ts')
        : path.resolve(process.cwd(), 'packages/engine/src/engine.ts'),
      'utf8',
    );
    expect(engineSrc).not.toMatch(/14416|0808\s*801|beateatingdisorders/i);

    const cfgDir = path.resolve(
      process.cwd().includes('packages') ? path.resolve(process.cwd(), '../..') : process.cwd(),
      'config',
    );
    const inCfg = loadHelplineConfig('IN', cfgDir);
    expect(inCfg.country).toBe('IN');
    expect(Array.isArray(inCfg.resources)).toBe(true);
  });
});

describe('Target Calculations & Macro Allocation', () => {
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
    expect(targets.proteinGrams).toBe(170);
    expect(targets.waterMl).toBe(2975);
    expect(targets.dailySteps).toBe(10000);
  });

  it('enforces calorie floor for females (1,200 kcal) and males (1,500 kcal)', () => {
    const female = calculateTargets({
      ageYears: 65,
      sex: 'female',
      heightCm: 145,
      weightKg: 42,
      goal: 'fat_loss',
      activityLevel: 'sedentary',
    });
    expect(female.dailyCalories).toBe(CALORIE_FLOORS.female);
    expect(female.isFloorEnforced).toBe(true);

    const male = calculateTargets({
      ageYears: 65,
      sex: 'male',
      heightCm: 155,
      weightKg: 50,
      goal: 'fat_loss',
      activityLevel: 'sedentary',
    });
    expect(male.dailyCalories).toBe(CALORIE_FLOORS.male);
    expect(male.isFloorEnforced).toBe(true);
  });

  it('clamps water intake between MIN_WATER_ML and MAX_WATER_ML', () => {
    expect(
      calculateTargets({
        ageYears: 25,
        sex: 'female',
        heightCm: 155,
        weightKg: 40,
        goal: 'maintenance',
        activityLevel: 'light',
      }).waterMl,
    ).toBe(2000);

    expect(
      calculateTargets({
        ageYears: 25,
        sex: 'male',
        heightCm: 195,
        weightKg: 150,
        goal: 'maintenance',
        activityLevel: 'light',
      }).waterMl,
    ).toBe(4500);
  });

  it('allocates macros deterministically for any calorie level', () => {
    const macros = allocateMacros(2000, 80, 'fat_loss');
    expect(macros.proteinGrams).toBe(160);
    expect(macros.fatGrams).toBeGreaterThanOrEqual(48);
    expect(macros.carbsGrams).toBeGreaterThan(0);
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
  });

  it('increases calories (+150 kcal) if fat loss exceeds 1.5% in a week', () => {
    const res = adaptWeekly({ ...baseCheckIn, previousWeightKg: 80, currentWeightKg: 78 });
    expect(res.calorieChange).toBe(150);
    expect(res.newCalories).toBe(2150);
  });

  it('decreases calories (-100 kcal) if fat loss stalled and adherence is high', () => {
    const res = adaptWeekly({ ...baseCheckIn, adherencePercent: 90 });
    expect(res.calorieChange).toBe(-100);
    expect(res.newCalories).toBe(1900);
  });

  it('does not lower calories below the clinical floor on stalled fat loss', () => {
    const res = adaptWeekly({ ...baseCheckIn, previousCalories: 1520 });
    expect(res.newCalories).toBe(1500);
    expect(res.isFloorEnforced).toBe(true);
  });

  it('decreases surplus if muscle gain exceeds 0.6% per week', () => {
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

  it('guards against previousWeightKg <= 0 or non-positive weight/calorie inputs without NaN/Infinity', () => {
    for (const badPrev of [0, -70, Number.NaN]) {
      const res = adaptWeekly({
        ...baseCheckIn,
        previousWeightKg: badPrev,
        previousCalories: 1800,
      });
      expect(Number.isFinite(res.newCalories)).toBe(true);
      expect(res.calorieChange).toBe(0);
      expect(res.newCalories).toBe(1800);
    }

    const belowFloorBad = adaptWeekly({
      ...baseCheckIn,
      previousWeightKg: 0,
      previousCalories: 900,
      sex: 'male',
    });
    expect(belowFloorBad.newCalories).toBe(1500);
    expect(belowFloorBad.isFloorEnforced).toBe(true);
  });
});

describe('Property & Extreme Boundary Tests (Ages 18-90, Extreme Weights/Heights, Macro Ceiling)', () => {
  it('enforces macro kcal <= dailyCalories, calorie floors, minimum carbs, and zero NaNs across extreme boundaries', () => {
    const ages = [18, 90] as const;
    const sexes = ['male', 'female'] as const;
    const goals = ['fat_loss', 'maintenance', 'muscle_gain'] as const;
    const activities = ['sedentary', 'light', 'moderate', 'very_active', 'athlete'] as const;
    const bodyPairs = [
      { heightCm: 140, weightKg: 40 },
      { heightCm: 145, weightKg: 95 }, // high BMI + low height sedentary floor rebalance
      { heightCm: 165, weightKg: 55 },
      { heightCm: 180, weightKg: 130 }, // BMI >= 30 reference weight
      { heightCm: 215, weightKg: 220 }, // extreme high weight & height
    ];

    let evaluated = 0;
    for (const ageYears of ages) {
      for (const sex of sexes) {
        for (const goal of goals) {
          for (const activityLevel of activities) {
            for (const { heightCm, weightKg } of bodyPairs) {
              const profile: UserProfile = {
                ageYears,
                sex,
                heightCm,
                weightKg,
                goal,
                activityLevel,
              };
              const s = screen(profile);
              if (!s.allowsCalorieTargets) {
                expect(() => calculateTargets(profile)).toThrow();
                continue;
              }
              const targets = calculateTargets(profile);
              evaluated++;

              expect(Number.isFinite(targets.bmr)).toBe(true);
              expect(Number.isFinite(targets.tdee)).toBe(true);
              expect(Number.isFinite(targets.dailyCalories)).toBe(true);
              expect(Number.isFinite(targets.proteinGrams)).toBe(true);
              expect(Number.isFinite(targets.carbsGrams)).toBe(true);
              expect(Number.isFinite(targets.fatGrams)).toBe(true);

              expect(targets.dailyCalories).toBeGreaterThanOrEqual(CALORIE_FLOORS[sex]);
              expect(targets.proteinGrams).toBeGreaterThanOrEqual(0);
              expect(targets.carbsGrams).toBeGreaterThanOrEqual(45);
              expect(targets.fatGrams).toBeGreaterThanOrEqual(0);

              const macroKcal =
                targets.proteinGrams * 4 + targets.carbsGrams * 4 + targets.fatGrams * 9;
              expect(macroKcal).toBeLessThanOrEqual(targets.dailyCalories);
              expect(targets.dailyCalories - macroKcal).toBeLessThanOrEqual(20);
            }
          }
        }
      }
    }
    expect(evaluated).toBeGreaterThan(200);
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
    expect(target.suggestedReps).toBe(10);
  });
});
