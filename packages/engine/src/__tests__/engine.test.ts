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
  adaptByWeighInCadence,
  evaluateWeighInDue,
  normalizeReminderTimeOutsideQuietHours,
  nextTarget,
  evaluateDailyCheckin,
  countRecentFlexDaysExcludingDate,
  countPriorConsecutiveHighHungerDays,
  CALORIE_FLOORS,
  UserProfile,
  CheckInInput,
  DailyCheckinHistoryEntry,
  WorkoutSet,
} from '../engine';
import { loadHelplineConfig } from '../helplines';
import * as seedEngine from '../../../../seed/original/engine';

describe('Reference Original Parity Verification (seed/original/engine.ts)', () => {
  it('matches BMR (male, female, other), TDEE, BMI, and bodyweight fat-loss deficit rate', () => {
    const sample: UserProfile = {
      ageYears: 28,
      sex: 'male',
      heightCm: 175,
      weightKg: 82,
      goal: 'fat_loss',
      activityLevel: 'light',
    };
    const origSample: seedEngine.Profile = {
      age: 28,
      sex: 'male',
      heightCm: 175,
      weightKg: 82,
      goal: 'lose_fat',
      activity: 'light',
      trainingDaysPerWeek: 4,
      level: 'beginner',
      equipment: ['dumbbell'],
      sessionMinutes: 60,
      flags: {
        pregnantOrNursing: false,
        eatingDisorderHistory: false,
        medicalConditions: false,
        injuries: [],
      },
    };
    expect(calculateBmr(80, 180, 30, 'male')).toBe(
      Math.round(
        seedEngine.bmr({ ...origSample, weightKg: 80, heightCm: 180, age: 30, sex: 'male' }),
      ),
    );
    expect(calculateBmr(60, 165, 28, 'female')).toBe(
      Math.round(
        seedEngine.bmr({ ...origSample, weightKg: 60, heightCm: 165, age: 28, sex: 'female' }),
      ),
    );
    expect(calculateBmr(70, 170, 30, 'other')).toBe(
      Math.round(
        seedEngine.bmr({ ...origSample, weightKg: 70, heightCm: 170, age: 30, sex: 'other' }),
      ),
    );
    expect(calculateTdee(1780, 'moderate')).toBe(2759);
    expect(calculateBmi(82, 180)).toBe(Number(seedEngine.bmi(82, 180).toFixed(1)));

    const engineTargets = calculateTargets(sample);
    const origTargets = seedEngine.computeTargets(origSample, seedEngine.screen(origSample));
    expect(engineTargets.dailyCalories).toBe(origTargets.kcal);
    expect(engineTargets.tdee).toBe(origTargets.tdee);
    expect(computeTargets(sample)).toEqual(engineTargets);
  });
});

describe('BMR Calculation (Mifflin-St Jeor)', () => {
  it('correctly calculates BMR for male (10W + 6.25H - 5A + 5)', () => {
    expect(calculateBmr(80, 180, 30, 'male')).toBe(1780);
  });

  it('correctly calculates BMR for female (10W + 6.25H - 5A - 161)', () => {
    expect(calculateBmr(60, 165, 28, 'female')).toBe(1330);
  });

  it('correctly calculates BMR for sex=other using mid-point constant (-78)', () => {
    expect(calculateBmr(70, 170, 30, 'other')).toBe(1535);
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

  it('BLOCKED path 4: blocks pregnancy or nursing users across ALL goals (fat_loss, maintenance, muscle_gain)', () => {
    for (const goal of ['fat_loss', 'maintenance', 'muscle_gain'] as const) {
      const profile: UserProfile = {
        ...baseProfile,
        sex: 'female',
        goal,
        flags: { pregnancyOrNursing: true },
      };
      const res = screen(profile);
      expect(res.status).toBe('blocked');
      expect(res.flags).toContain('pregnancy_nursing');
      expect(res.allowsCalorieTargets).toBe(false);
      expect(res.allowsWeightTargets).toBe(false);
      expect(() => calculateTargets(profile)).toThrow(/blocked profile/);
    }
  });

  it('BLOCKED path 4b: verifies all 8 non-fat-loss pregnancy cases from differential_report.md are blocked', () => {
    const pregnancyDiffCases: UserProfile[] = [
      {
        ageYears: 29,
        sex: 'female',
        heightCm: 190,
        weightKg: 59,
        targetWeightKg: 39,
        goal: 'muscle_gain',
        activityLevel: 'moderate',
        flags: { pregnancyOrNursing: true, medicalConditions: ['c'] },
      },
      {
        ageYears: 42,
        sex: 'female',
        heightCm: 170,
        weightKg: 87,
        goal: 'muscle_gain',
        activityLevel: 'moderate',
        flags: { pregnancyOrNursing: true },
      },
      {
        ageYears: 41,
        sex: 'female',
        heightCm: 174,
        weightKg: 74,
        targetWeightKg: 92,
        goal: 'maintenance',
        activityLevel: 'moderate',
        flags: { pregnancyOrNursing: true },
      },
      {
        ageYears: 35,
        sex: 'female',
        heightCm: 165,
        weightKg: 41,
        targetWeightKg: 95,
        goal: 'maintenance',
        activityLevel: 'moderate',
        flags: { pregnancyOrNursing: true },
      },
      {
        ageYears: 28,
        sex: 'female',
        heightCm: 148,
        weightKg: 133,
        targetWeightKg: 47,
        goal: 'maintenance',
        activityLevel: 'moderate',
        injuries: ['knee'],
        flags: { pregnancyOrNursing: true },
      },
      {
        ageYears: 40,
        sex: 'female',
        heightCm: 199,
        weightKg: 71,
        goal: 'maintenance',
        activityLevel: 'very_active',
        flags: { pregnancyOrNursing: true },
      },
      {
        ageYears: 25,
        sex: 'female',
        heightCm: 199,
        weightKg: 125,
        targetWeightKg: 49,
        goal: 'maintenance',
        activityLevel: 'light',
        flags: { pregnancyOrNursing: true },
      },
      {
        ageYears: 46,
        sex: 'female',
        heightCm: 181,
        weightKg: 54,
        targetWeightKg: 109,
        goal: 'maintenance',
        activityLevel: 'very_active',
        flags: { pregnancyOrNursing: true },
      },
    ];
    expect(pregnancyDiffCases).toHaveLength(8);
    for (const profile of pregnancyDiffCases) {
      const res = screen(profile);
      expect(res.status).toBe('blocked');
      expect(res.flags).toContain('pregnancy_nursing');
      expect(res.allowsCalorieTargets).toBe(false);
      expect(res.allowsWeightTargets).toBe(false);
    }
  });

  it('BLOCKED path 5: blocks targetWeightKg that produces BMI < 18.5 with underweight_target', () => {
    const profile: UserProfile = {
      ...baseProfile,
      heightCm: 180,
      weightKg: 78,
      targetWeightKg: 55, // BMI 17.0 < 18.5
      goal: 'fat_loss',
    };
    const res = screen(profile);
    expect(res.status).toBe('blocked');
    expect(res.flags).toContain('underweight_target');
    expect(res.allowsCalorieTargets).toBe(false);
    expect(res.allowsWeightTargets).toBe(false);
    expect(() => calculateTargets(profile)).toThrow(/blocked profile/);
  });

  it('CAUTION path 5: flags age > 65 with age_over_65 caution and verifies all 18 age>65 cases from differential_report.md', () => {
    const basicSenior = screen({ ...baseProfile, ageYears: 70 });
    expect(basicSenior.status).toBe('caution');
    expect(basicSenior.flags).toContain('age_over_65');
    expect(basicSenior.reason).toMatch(/check with your doctor first/i);
    expect(basicSenior.allowsCalorieTargets).toBe(true);

    // Exact 18 age > 65 cases from differential_report.md:
    // 9 also have underweight targetWeightKg -> now blocked with underweight_target;
    // 9 have healthy/no targetWeightKg -> now caution with age_over_65.
    const ageOver65Cases: Array<{ profile: UserProfile; expectedStatus: 'blocked' | 'caution' }> = [
      {
        expectedStatus: 'blocked',
        profile: {
          ageYears: 75,
          sex: 'female',
          heightCm: 182,
          weightKg: 50,
          targetWeightKg: 41,
          goal: 'muscle_gain',
          activityLevel: 'light',
        },
      },
      {
        expectedStatus: 'caution',
        profile: {
          ageYears: 70,
          sex: 'female',
          heightCm: 145,
          weightKg: 65,
          targetWeightKg: 77,
          goal: 'fat_loss',
          activityLevel: 'moderate',
        },
      },
      {
        expectedStatus: 'caution',
        profile: {
          ageYears: 67,
          sex: 'female',
          heightCm: 171,
          weightKg: 64,
          targetWeightKg: 55,
          goal: 'fat_loss',
          activityLevel: 'moderate',
        },
      },
      {
        expectedStatus: 'blocked',
        profile: {
          ageYears: 66,
          sex: 'male',
          heightCm: 177,
          weightKg: 114,
          targetWeightKg: 45,
          goal: 'muscle_gain',
          activityLevel: 'moderate',
        },
      },
      {
        expectedStatus: 'blocked',
        profile: {
          ageYears: 71,
          sex: 'male',
          heightCm: 188,
          weightKg: 75,
          targetWeightKg: 49,
          goal: 'maintenance',
          activityLevel: 'light',
        },
      },
      {
        expectedStatus: 'caution',
        profile: {
          ageYears: 71,
          sex: 'female',
          heightCm: 162,
          weightKg: 74,
          goal: 'fat_loss',
          activityLevel: 'sedentary',
        },
      },
      {
        expectedStatus: 'caution',
        profile: {
          ageYears: 68,
          sex: 'female',
          heightCm: 176,
          weightKg: 92,
          targetWeightKg: 69,
          goal: 'fat_loss',
          activityLevel: 'very_active',
        },
      },
      {
        expectedStatus: 'blocked',
        profile: {
          ageYears: 70,
          sex: 'male',
          heightCm: 194,
          weightKg: 132,
          targetWeightKg: 50,
          goal: 'maintenance',
          activityLevel: 'light',
          flags: { medicalConditions: ['c'] },
        },
      },
      {
        expectedStatus: 'blocked',
        profile: {
          ageYears: 66,
          sex: 'male',
          heightCm: 202,
          weightKg: 118,
          targetWeightKg: 39,
          goal: 'fat_loss',
          activityLevel: 'moderate',
        },
      },
      {
        expectedStatus: 'caution',
        profile: {
          ageYears: 74,
          sex: 'male',
          heightCm: 200,
          weightKg: 137,
          goal: 'muscle_gain',
          activityLevel: 'sedentary',
        },
      },
      {
        expectedStatus: 'blocked',
        profile: {
          ageYears: 75,
          sex: 'male',
          heightCm: 190,
          weightKg: 132,
          targetWeightKg: 46,
          goal: 'fat_loss',
          activityLevel: 'moderate',
        },
      },
      {
        expectedStatus: 'caution',
        profile: {
          ageYears: 78,
          sex: 'male',
          heightCm: 185,
          weightKg: 67,
          targetWeightKg: 91,
          goal: 'muscle_gain',
          activityLevel: 'sedentary',
        },
      },
      {
        expectedStatus: 'blocked',
        profile: {
          ageYears: 67,
          sex: 'male',
          heightCm: 165,
          weightKg: 55,
          targetWeightKg: 47,
          goal: 'fat_loss',
          activityLevel: 'moderate',
        },
      },
      {
        expectedStatus: 'blocked',
        profile: {
          ageYears: 75,
          sex: 'male',
          heightCm: 187,
          weightKg: 104,
          targetWeightKg: 53,
          goal: 'muscle_gain',
          activityLevel: 'moderate',
        },
      },
      {
        expectedStatus: 'caution',
        profile: {
          ageYears: 69,
          sex: 'male',
          heightCm: 166,
          weightKg: 94,
          targetWeightKg: 96,
          goal: 'fat_loss',
          activityLevel: 'light',
        },
      },
      {
        expectedStatus: 'blocked',
        profile: {
          ageYears: 77,
          sex: 'male',
          heightCm: 182,
          weightKg: 125,
          targetWeightKg: 39,
          goal: 'muscle_gain',
          activityLevel: 'sedentary',
          flags: { medicalConditions: ['c'] },
        },
      },
      {
        expectedStatus: 'caution',
        profile: {
          ageYears: 71,
          sex: 'male',
          heightCm: 184,
          weightKg: 92,
          goal: 'fat_loss',
          activityLevel: 'light',
        },
      },
      {
        expectedStatus: 'caution',
        profile: {
          ageYears: 74,
          sex: 'female',
          heightCm: 155,
          weightKg: 71,
          targetWeightKg: 57,
          goal: 'muscle_gain',
          activityLevel: 'sedentary',
        },
      },
    ];
    expect(ageOver65Cases).toHaveLength(18);
    for (const { profile, expectedStatus } of ageOver65Cases) {
      const res = screen(profile);
      expect(res.status).toBe(expectedStatus);
      if (expectedStatus === 'caution') {
        expect(res.flags).toContain('age_over_65');
        expect(res.reason).toMatch(/check with your doctor first/i);
      } else {
        expect(res.flags).toContain('underweight_target');
      }
    }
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

  it('enforces calorie floor for females (1,200 kcal), males (1,500 kcal), and other (1,350 kcal)', () => {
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

    const other = calculateTargets({
      ageYears: 65,
      sex: 'other',
      heightCm: 150,
      weightKg: 46,
      goal: 'fat_loss',
      activityLevel: 'sedentary',
    });
    expect(other.dailyCalories).toBe(CALORIE_FLOORS.other);
    expect(other.isFloorEnforced).toBe(true);
  });

  it('uses 0.5% BW/wk deficit capped at 25% of TDEE and 1000 kcal/day', () => {
    // 140 kg active male: 0.5%/wk = 770 kcal/day (< 25% TDEE and < 1000 cap)
    const heavy = calculateTargets({
      ageYears: 30,
      sex: 'male',
      heightCm: 185,
      weightKg: 140,
      goal: 'fat_loss',
      activityLevel: 'very_active',
    });
    expect(heavy.calorieDelta).toBe(-770);

    // 220 kg very active male: 0.5%/wk = 1210 kcal/day -> capped at 1000 kcal/day
    const extremeHeavy = calculateTargets({
      ageYears: 30,
      sex: 'male',
      heightCm: 200,
      weightKg: 220,
      goal: 'fat_loss',
      activityLevel: 'athlete',
    });
    expect(extremeHeavy.calorieDelta).toBe(-1000);

    // 45 kg active male: 0.5%/wk = 248 kcal/day (not overly aggressive 20% TDEE cut)
    const lightActive = calculateTargets({
      ageYears: 36,
      sex: 'male',
      heightCm: 148,
      weightKg: 45,
      goal: 'fat_loss',
      activityLevel: 'moderate',
    });
    expect(lightActive.calorieDelta).toBe(-248);
    expect(lightActive.dailyCalories).toBeGreaterThan(CALORIE_FLOORS.male);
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
    const sexes = ['male', 'female', 'other'] as const;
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

describe('Daily Check-in Rules (evaluateDailyCheckin)', () => {
  it('reduces training volume 25-30% and suggests lighter day or different muscles on high soreness', () => {
    const highSoreness = evaluateDailyCheckin({
      energy: 'ok',
      hunger: 'normal',
      soreness: 'high',
      sleep: 'ok',
      goal: 'fat_loss',
      sex: 'male',
      baselineCalories: 2200,
      allowsCalorieTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
      flexDaysUsedInLast7Days: 0,
      priorConsecutiveHighHungerDays: 0,
    });
    expect(highSoreness.training.shouldAdjust).toBe(true);
    expect(highSoreness.training.suggestLighterOrDifferentMuscles).toBe(true);
    expect(highSoreness.training.volumeReductionPercent).toBeGreaterThanOrEqual(20);
    expect(highSoreness.training.volumeReductionPercent).toBeLessThanOrEqual(30);
    expect(highSoreness.training.volumeMultiplier).toBeLessThan(1);
    expect(highSoreness.training.reason).toMatch(/lighter day|different muscles/i);

    const highSorenessLowEnergy = evaluateDailyCheckin({
      energy: 'low',
      hunger: 'normal',
      soreness: 'high',
      sleep: 'poor',
      goal: 'muscle_gain',
      sex: 'female',
      baselineCalories: 2100,
      allowsCalorieTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
      flexDaysUsedInLast7Days: 0,
      priorConsecutiveHighHungerDays: 0,
    });
    expect(highSorenessLowEnergy.training.volumeReductionPercent).toBe(30);
    expect(highSorenessLowEnergy.training.volumeMultiplier).toBe(0.7);
  });

  it('reduces volume ~20% on low energy or poor sleep and never forces volume increases on high energy/good sleep', () => {
    const lowEnergy = evaluateDailyCheckin({
      energy: 'low',
      hunger: 'normal',
      soreness: 'none',
      sleep: 'ok',
      goal: 'maintenance',
      sex: 'male',
      baselineCalories: 2400,
      allowsCalorieTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
      flexDaysUsedInLast7Days: 0,
      priorConsecutiveHighHungerDays: 0,
    });
    expect(lowEnergy.training.shouldAdjust).toBe(true);
    expect(lowEnergy.training.suggestShortenSession).toBe(true);
    expect(lowEnergy.training.volumeReductionPercent).toBe(20);
    expect(lowEnergy.training.volumeMultiplier).toBe(0.8);

    const poorSleep = evaluateDailyCheckin({
      energy: 'ok',
      hunger: 'normal',
      soreness: 'some',
      sleep: 'poor',
      goal: 'maintenance',
      sex: 'female',
      baselineCalories: 1900,
      allowsCalorieTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
      flexDaysUsedInLast7Days: 0,
      priorConsecutiveHighHungerDays: 0,
    });
    expect(poorSleep.training.shouldAdjust).toBe(true);
    expect(poorSleep.training.volumeReductionPercent).toBe(20);

    const highAll = evaluateDailyCheckin({
      energy: 'high',
      hunger: 'low',
      soreness: 'none',
      sleep: 'good',
      goal: 'muscle_gain',
      sex: 'male',
      baselineCalories: 2800,
      allowsCalorieTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
      flexDaysUsedInLast7Days: 0,
      priorConsecutiveHighHungerDays: 0,
    });
    expect(highAll.training.shouldAdjust).toBe(false);
    expect(highAll.training.volumeReductionPercent).toBe(0);
    expect(highAll.training.volumeMultiplier).toBe(1);
  });

  it('applies +5% hunger flex in deficit, caps at +10%, enforces calorie floors, and supports Undo without changing baseline', () => {
    const res = evaluateDailyCheckin({
      energy: 'ok',
      hunger: 'high',
      soreness: 'none',
      goal: 'fat_loss',
      sex: 'male',
      baselineCalories: 2200,
      allowsCalorieTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
      flexDaysUsedInLast7Days: 0,
      priorConsecutiveHighHungerDays: 0,
    });
    expect(res.flexApplied).toBe(true);
    expect(res.calorieDelta).toBe(110);
    expect(res.adjustedCalories).toBe(2310);
    expect(res.baselineCalories).toBe(2200);
    expect(res.targetBannerText).toBe("Today's target 2,310 kcal (+110, higher hunger)");

    // Requests above +10% are strictly capped at +10% of baseline
    const capped = evaluateDailyCheckin({
      energy: 'ok',
      hunger: 'high',
      soreness: 'none',
      goal: 'fat_loss',
      sex: 'male',
      baselineCalories: 2200,
      allowsCalorieTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
      flexDaysUsedInLast7Days: 1,
      priorConsecutiveHighHungerDays: 0,
      requestedFlexRatio: 0.25,
    });
    expect(capped.calorieDelta).toBe(220);
    expect(capped.adjustedCalories).toBe(2420);

    // Undo restores baseline without altering baseline target
    const undone = evaluateDailyCheckin({
      energy: 'ok',
      hunger: 'high',
      soreness: 'none',
      goal: 'fat_loss',
      sex: 'male',
      baselineCalories: 2200,
      allowsCalorieTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
      flexDaysUsedInLast7Days: 0,
      priorConsecutiveHighHungerDays: 0,
      calorieFlexUndone: true,
    });
    expect(undone.flexApplied).toBe(false);
    expect(undone.calorieDelta).toBe(0);
    expect(undone.adjustedCalories).toBe(2200);
    expect(undone.targetBannerText).toBeNull();

    // Never drops below clinical calorie floor
    const floored = evaluateDailyCheckin({
      energy: 'ok',
      hunger: 'high',
      soreness: 'none',
      goal: 'fat_loss',
      sex: 'female',
      baselineCalories: 1050,
      allowsCalorieTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
      flexDaysUsedInLast7Days: 0,
      priorConsecutiveHighHungerDays: 0,
    });
    expect(floored.calorieFloorEnforced).toBe(true);
    expect(floored.baselineCalories).toBe(1200);
    expect(floored.adjustedCalories).toBeGreaterThanOrEqual(1200);

    // Maintenance / muscle_gain does not grant deficit hunger flex
    const nonDeficit = evaluateDailyCheckin({
      energy: 'ok',
      hunger: 'high',
      soreness: 'none',
      goal: 'maintenance',
      sex: 'male',
      baselineCalories: 2400,
      allowsCalorieTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
      flexDaysUsedInLast7Days: 0,
      priorConsecutiveHighHungerDays: 0,
    });
    expect(nonDeficit.flexApplied).toBe(false);
    expect(nonDeficit.calorieDelta).toBe(0);
  });

  it('enforces at most 3 flex days in any 7 days and suggests +100..+150 kcal weekly check-in increase after 3 high-hunger days in a row', () => {
    const history: DailyCheckinHistoryEntry[] = [
      {
        localDate: '2026-12-12',
        energy: 'ok',
        hunger: 'high',
        soreness: 'none',
        calorieDelta: 100,
      },
      {
        localDate: '2026-12-14',
        energy: 'ok',
        hunger: 'high',
        soreness: 'none',
        calorieDelta: 100,
      },
      {
        localDate: '2026-12-15',
        energy: 'ok',
        hunger: 'normal',
        soreness: 'none',
        calorieDelta: 100,
        calorieFlexUndone: true,
      },
      { localDate: '2026-12-16', energy: 'ok', hunger: 'high', soreness: 'none', calorieDelta: 0 },
      {
        localDate: '2026-12-17',
        energy: 'ok',
        hunger: 'high',
        soreness: 'none',
        calorieDelta: 100,
      },
    ];
    expect(countRecentFlexDaysExcludingDate(history, '2026-12-18')).toBe(3);
    expect(countPriorConsecutiveHighHungerDays(history, '2026-12-18')).toBe(2);

    const day4 = evaluateDailyCheckin({
      energy: 'ok',
      hunger: 'high',
      soreness: 'none',
      goal: 'fat_loss',
      sex: 'male',
      baselineCalories: 2200,
      allowsCalorieTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
      flexDaysUsedInLast7Days: countRecentFlexDaysExcludingDate(history, '2026-12-18'),
      priorConsecutiveHighHungerDays: countPriorConsecutiveHighHungerDays(history, '2026-12-18'),
    });
    expect(day4.flexBlockedByWeeklyLimit).toBe(true);
    expect(day4.flexApplied).toBe(false);
    expect(day4.calorieDelta).toBe(0);
    expect(day4.consecutiveHighHungerDays).toBe(3);
    expect(day4.suggestWeeklyTargetIncrease).toBe(true);
    expect(day4.suggestedWeeklyIncreaseKcal).toBeGreaterThanOrEqual(100);
    expect(day4.suggestedWeeklyIncreaseKcal).toBeLessThanOrEqual(150);
  });

  it('gives zero hunger calorie changes and zero calorie wording for blocked, ED-history, sensitive-mode, or null-target users', () => {
    const cases: Array<Partial<Parameters<typeof evaluateDailyCheckin>[0]>> = [
      { allowsCalorieTargets: false, baselineCalories: 2200 },
      { sensitiveMode: true, baselineCalories: 2200 },
      { eatingDisorderHistory: true, baselineCalories: 2200 },
      { allowsCalorieTargets: true, baselineCalories: null },
    ];
    for (const override of cases) {
      const out = evaluateDailyCheckin({
        energy: 'low',
        hunger: 'high',
        soreness: 'high',
        sleep: 'poor',
        goal: 'fat_loss',
        sex: 'female',
        baselineCalories: 2200,
        allowsCalorieTargets: true,
        sensitiveMode: false,
        eatingDisorderHistory: false,
        flexDaysUsedInLast7Days: 0,
        priorConsecutiveHighHungerDays: 4,
        ...override,
      });
      expect(out.caloriesAllowed).toBe(false);
      expect(out.adjustedCalories).toBeNull();
      expect(out.calorieDelta).toBe(0);
      expect(out.flexApplied).toBe(false);
      expect(out.targetBannerText).toBeNull();
      expect(out.calorieReason).toBeNull();
      expect(out.suggestWeeklyTargetIncrease).toBe(false);
      expect(out.suggestedWeeklyIncreaseKcal).toBeNull();
      expect(out.weeklyIncreaseSuggestionText).toBeNull();
      // Training safety suggestion stays active with zero calorie wording
      expect(out.training.shouldAdjust).toBe(true);
      expect(out.training.reason).not.toMatch(/kcal|calor|weight/i);
    }
  });
});

describe('Weigh-in Cadence Adaptation & Reminder Scheduling', () => {
  it('daily cadence adjusts weekly from 7-day rolling averages', () => {
    const entries = [
      { day: '2026-12-01', weightKg: 80.5 },
      { day: '2026-12-04', weightKg: 80.4 },
      { day: '2026-12-08', weightKg: 80.5 },
      { day: '2026-12-12', weightKg: 80.4 },
      { day: '2026-12-14', weightKg: 80.45 },
    ];
    const res = adaptByWeighInCadence({
      frequency: 'daily',
      entries,
      referenceDay: '2026-12-14',
      previousCalories: 2200,
      goal: 'fat_loss',
      sex: 'male',
      energyRating: 4,
      hungerRating: 3,
      sorenessRating: 2,
      adherencePercent: 90,
      allowsCalorieTargets: true,
      allowsWeightTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
      daysSinceLastAdaptation: 7,
    });
    expect(res.mode).toBe('auto_eligible');
    expect(res.isSuggestionOnly).toBe(false);
    expect(res.calorieChange).toBe(-100);
    expect(res.newCalories).toBe(2100);
  });

  it('weekly cadence requires 14 days and at least 3 weigh-ins over 14 days before adjusting', () => {
    const twoEntries = [
      { day: '2026-12-02', weightKg: 80 },
      { day: '2026-12-14', weightKg: 80 },
    ];
    const waiting = adaptByWeighInCadence({
      frequency: 'weekly',
      entries: twoEntries,
      referenceDay: '2026-12-14',
      previousCalories: 2200,
      goal: 'fat_loss',
      sex: 'male',
      energyRating: 4,
      hungerRating: 3,
      sorenessRating: 2,
      adherencePercent: 90,
      allowsCalorieTargets: true,
      allowsWeightTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
      daysSinceLastAdaptation: 14,
    });
    expect(waiting.mode).toBe('waiting_for_data');
    expect(waiting.eligibleForAdjustment).toBe(false);
    expect(waiting.calorieChange).toBe(0);

    const threeEntries = [
      { day: '2026-12-01', weightKg: 80.2 },
      { day: '2026-12-08', weightKg: 80.2 },
      { day: '2026-12-14', weightKg: 80.2 },
    ];
    const eligible = adaptByWeighInCadence({
      frequency: 'weekly',
      entries: threeEntries,
      referenceDay: '2026-12-14',
      previousCalories: 2200,
      goal: 'fat_loss',
      sex: 'male',
      energyRating: 4,
      hungerRating: 3,
      sorenessRating: 2,
      adherencePercent: 90,
      allowsCalorieTargets: true,
      allowsWeightTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
      daysSinceLastAdaptation: 14,
    });
    expect(eligible.mode).toBe('auto_eligible');
    expect(eligible.eligibleForAdjustment).toBe(true);
    expect(eligible.newCalories).toBe(2100);
  });

  it('monthly cadence is suggestion-only, requires 2 weigh-ins 28+ days apart, caps change at 3%, and respects floors', () => {
    const tooClose = adaptByWeighInCadence({
      frequency: 'monthly',
      entries: [
        { day: '2026-12-01', weightKg: 78 },
        { day: '2026-12-20', weightKg: 76 },
      ],
      referenceDay: '2026-12-20',
      previousCalories: 2000,
      goal: 'fat_loss',
      sex: 'male',
      energyRating: 4,
      hungerRating: 3,
      sorenessRating: 2,
      adherencePercent: 90,
      allowsCalorieTargets: true,
      allowsWeightTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
    });
    expect(tooClose.mode).toBe('waiting_for_data');
    expect(tooClose.isSuggestionOnly).toBe(true);
    expect(tooClose.eligibleForAdjustment).toBe(false);

    // 28+ days apart: rapid loss (-3.5 kg -> adaptWeekly proposes +150 kcal = +7.5%), capped strictly at 3% (+60 kcal)
    const eligible = adaptByWeighInCadence({
      frequency: 'monthly',
      entries: [
        { day: '2026-11-15', weightKg: 80 },
        { day: '2026-12-15', weightKg: 76 },
      ],
      referenceDay: '2026-12-15',
      previousCalories: 2000,
      goal: 'fat_loss',
      sex: 'male',
      energyRating: 4,
      hungerRating: 3,
      sorenessRating: 2,
      adherencePercent: 90,
      allowsCalorieTargets: true,
      allowsWeightTargets: true,
      sensitiveMode: false,
      eatingDisorderHistory: false,
    });
    expect(eligible.mode).toBe('suggestion_only');
    expect(eligible.isSuggestionOnly).toBe(true);
    expect(eligible.eligibleForAdjustment).toBe(true);
    expect(eligible.calorieChange).toBe(60); // 3% of 2000 = 60 kcal cap!
    expect(eligible.newCalories).toBe(2060);
    expect(eligible.reason).toMatch(/Suggestion only/i);
  });

  it('blocked, ED-history, and sensitive-mode users are never asked for weight and receive no weight adaptation', () => {
    const blocked = adaptByWeighInCadence({
      frequency: 'daily',
      entries: [
        { day: '2026-12-01', weightKg: 70 },
        { day: '2026-12-14', weightKg: 70 },
      ],
      referenceDay: '2026-12-14',
      previousCalories: 2200,
      goal: 'fat_loss',
      sex: 'female',
      energyRating: 4,
      hungerRating: 3,
      sorenessRating: 2,
      adherencePercent: 90,
      allowsCalorieTargets: false,
      allowsWeightTargets: false,
      sensitiveMode: true,
      eatingDisorderHistory: true,
    });
    expect(blocked.mode).toBe('blocked');
    expect(blocked.newCalories).toBeNull();
    expect(blocked.reason).toBeNull();

    const dueBlocked = evaluateWeighInDue({
      frequency: 'weekly',
      weighInDay: 1,
      weighInTime: '07:30',
      currentLocalDate: '2026-12-14', // Monday
      currentTimeHhMm: '09:00',
      loggedWeightDates: [],
      allowsWeightTargets: false,
      sensitiveMode: true,
      eatingDisorderHistory: true,
    });
    expect(dueBlocked.showCard).toBe(false);
    expect(dueBlocked.isDue).toBe(false);

    // Quiet hours normalized outside 22:00 - 07:00
    expect(normalizeReminderTimeOutsideQuietHours('23:15')).toEqual({
      hour: 7,
      minute: 30,
      adjustedForQuietHours: true,
    });
    expect(normalizeReminderTimeOutsideQuietHours('08:00')).toEqual({
      hour: 8,
      minute: 0,
      adjustedForQuietHours: false,
    });
  });
});
