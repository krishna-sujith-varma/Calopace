import * as fs from 'node:fs';
import * as path from 'node:path';
import * as orig from '../seed/original/engine';
import * as curr from '../packages/engine/src/engine';

function makeRng(seed: number) {
  let a = seed >>> 0;
  return function rand(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = makeRng(20261201);
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)]!;
const randInt = (lo: number, hi: number) => Math.floor(rng() * (hi - lo + 1)) + lo;

const GOAL_PAIRS = [
  { o: 'lose_fat' as const, c: 'fat_loss' as const },
  { o: 'build_muscle' as const, c: 'muscle_gain' as const },
  { o: 'maintain' as const, c: 'maintenance' as const },
];

const ACTIVITY_PAIRS = [
  { o: 'sedentary' as const, c: 'sedentary' as const },
  { o: 'light' as const, c: 'light' as const },
  { o: 'moderate' as const, c: 'moderate' as const },
  { o: 'high' as const, c: 'very_active' as const },
];

const INJURIES = ['back', 'shoulder', 'knee'] as const;

interface DiffEntry {
  idx: number;
  profileSummary: string;
  origStatus: string;
  currStatus: string;
  origKcal: number | null;
  currKcal: number | null;
  kcalDiffPct: number | null;
  categories: string[];
}

const safetyDiffs: DiffEntry[] = [];
const kcalDiffs: DiffEntry[] = [];
let bothAllowed = 0;
let bothSameSafety = 0;

function normalizeOrigStatus(s: orig.SafetyStatus): string {
  return s === 'ok' ? 'cleared' : s;
}

for (let i = 0; i < 500; i++) {
  const age = i < 20 ? randInt(14, 17) : i < 55 ? randInt(66, 78) : randInt(18, 65);
  const sex = pick(['male', 'female'] as const);
  const heightCm = randInt(145, 202);
  const weightKg = randInt(40, 145);
  const goalPair = pick(GOAL_PAIRS);
  const actPair = pick(ACTIVITY_PAIRS);
  const level = pick(['beginner', 'intermediate', 'advanced'] as const);

  let targetWeightKg: number | undefined;
  const twRoll = rng();
  if (twRoll > 0.3) {
    targetWeightKg = twRoll > 0.8 ? randInt(38, 54) : randInt(55, 110);
  }

  const pregnantOrNursing = sex === 'female' && age >= 18 && age <= 50 ? rng() < 0.14 : false;
  const eatingDisorderHistory = rng() < 0.06;
  const medicalConditions = rng() < 0.12;
  const injuries: ('back' | 'shoulder' | 'knee')[] = rng() < 0.15 ? [pick(INJURIES)] : [];

  const origP: orig.Profile = {
    age,
    sex,
    heightCm,
    weightKg,
    targetWeightKg,
    goal: goalPair.o,
    activity: actPair.o,
    trainingDaysPerWeek: randInt(2, 6),
    level,
    equipment: ['dumbbell'],
    sessionMinutes: 45,
    flags: {
      pregnantOrNursing,
      eatingDisorderHistory,
      medicalConditions,
      injuries,
    },
  };

  const currP: curr.UserProfile = {
    ageYears: age,
    sex,
    heightCm,
    weightKg,
    targetWeightKg,
    goal: goalPair.c,
    activityLevel: actPair.c,
    trainingDaysPerWeek: origP.trainingDaysPerWeek,
    injuries,
    flags: {
      pregnancyOrNursing: pregnantOrNursing,
      eatingDisorderHistory,
      medicalConditions: medicalConditions ? ['condition'] : [],
    },
  };

  const oScreen = orig.screen(origP);
  const cScreen = curr.screen(currP, []);
  const oNorm = normalizeOrigStatus(oScreen.status);
  const cNorm = cScreen.status;

  let oKcal: number | null = null;
  let cKcal: number | null = null;
  if (oScreen.allowCalorieTargets) {
    oKcal = orig.computeTargets(origP, oScreen).kcal;
  }
  if (cScreen.allowsCalorieTargets) {
    cKcal = curr.calculateTargets(currP).dailyCalories;
  }

  const bmiExact = weightKg / (heightCm / 100) ** 2;
  const bmiRounded = Number(bmiExact.toFixed(1));
  const targetBmiExact = targetWeightKg ? targetWeightKg / (heightCm / 100) ** 2 : null;
  const targetBmiRounded = targetBmiExact ? Number(targetBmiExact.toFixed(1)) : null;

  const summary = `age=${age}, ${sex}, ${heightCm}cm, ${weightKg}kg (BMI=${bmiRounded}), tw=${targetWeightKg ?? '-'} (tBMI=${targetBmiRounded ?? '-'}), goal=${goalPair.c}, act=${actPair.c}, lvl=${level}, preg=${pregnantOrNursing}, ed=${eatingDisorderHistory}, med=${medicalConditions}, inj=${injuries.join(',') || 'none'}`;

  if (oNorm === cNorm) {
    bothSameSafety++;
  } else {
    const cats: string[] = [];
    if (pregnantOrNursing && goalPair.c !== 'fat_loss') cats.push('PREGNANCY_NON_FAT_LOSS');
    if (age > 65) cats.push('AGE_OVER_65');
    if (targetBmiExact !== null && targetBmiExact < 18.5) {
      if (targetBmiRounded !== null && targetBmiRounded >= 18.5) {
        cats.push('TARGET_BMI_ROUNDING_18_5_EDGE');
      } else {
        cats.push('UNDERWEIGHT_TARGET_WEIGHT');
      }
    }
    if (bmiRounded < 18.5 && goalPair.c !== 'fat_loss') cats.push('UNDERWEIGHT_MAINT_OR_GAIN');
    if ((bmiExact < 18.5 && bmiRounded >= 18.5) || (bmiExact >= 18.5 && bmiRounded < 18.5)) {
      cats.push('BMI_ROUNDING_EDGE');
    }
    if (bmiRounded > 35) cats.push('HIGH_BMI_OVER_35');
    if (injuries.length > 0) cats.push('INJURIES_PRESENT');
    if (cats.length === 0) cats.push('OTHER_SAFETY');

    safetyDiffs.push({
      idx: i,
      profileSummary: summary,
      origStatus: oScreen.status,
      currStatus: cScreen.status,
      origKcal: oKcal,
      currKcal: cKcal,
      kcalDiffPct: null,
      categories: cats,
    });
  }

  if (oKcal !== null && cKcal !== null) {
    bothAllowed++;
    const pctDiff = (Math.abs(oKcal - cKcal) / oKcal) * 100;
    if (pctDiff > 5) {
      kcalDiffs.push({
        idx: i,
        profileSummary: summary,
        origStatus: oScreen.status,
        currStatus: cScreen.status,
        origKcal: oKcal,
        currKcal: cKcal,
        kcalDiffPct: Number(pctDiff.toFixed(2)),
        categories: ['KCAL_OVER_5_PCT'],
      });
    }
  }
}

const countByCat = (items: DiffEntry[]) => {
  const m = new Map<string, number>();
  for (const it of items) {
    for (const c of it.categories) m.set(c, (m.get(c) ?? 0) + 1);
  }
  return Object.fromEntries([...m.entries()].sort((a, b) => b[1] - a[1]));
};

const mdLines: string[] = [
  '# Differential Test Report: `seed/original/engine.ts` vs `packages/engine/src/engine.ts`',
  '',
  '- **Sample size:** 500 deterministic profiles (Mulberry32 seed `20261201`)',
  `- **Same safety status:** ${bothSameSafety} / 500`,
  `- **Safety status differs:** ${safetyDiffs.length} / 500`,
  `- **Both engines allow calorie targets:** ${bothAllowed} / 500`,
  `- **Calorie target differs by > 5% (among ${bothAllowed} mutually allowed):** ${kcalDiffs.length}`,
  '',
  '## Breakdown by Cause (Intended Remaining Differences Only)',
  '',
  '```json',
  JSON.stringify(countByCat(safetyDiffs), null, 2),
  '```',
  '',
  `## Calorie > 5% Differences (${kcalDiffs.length} cases)`,
  '',
  ...(kcalDiffs.length === 0
    ? ['None — 0 / ' + bothAllowed + ' mutually allowed profiles differ by > 5%.']
    : [
        '| # | Profile | Original (`kcal`) | Current (`dailyCalories`) | Diff % |',
        '|:--|:--|:--|:--|:--|',
        ...kcalDiffs.map(
          (d) =>
            `| ${d.idx} | ${d.profileSummary} | ${d.origKcal} | ${d.currKcal} | ${d.kcalDiffPct}% |`,
        ),
      ]),
  '',
  `## Remaining Safety Status Differences (${safetyDiffs.length} cases)`,
  '',
  '| # | Categories | Profile | Original | Current |',
  '|:--|:--|:--|:--|:--|',
  ...safetyDiffs.map(
    (d) =>
      `| ${d.idx} | ${d.categories.join(', ')} | ${d.profileSummary} | \`${d.origStatus}\` | \`${d.currStatus}\` |`,
  ),
  '',
];

const outPath = path.resolve(import.meta.dirname ?? 'scripts', 'differential_report.md');
fs.writeFileSync(outPath, mdLines.join('\n'), 'utf8');

console.log(`Same safety: ${bothSameSafety}/500 | Safety differs: ${safetyDiffs.length}/500`);
console.log(`Both allowed: ${bothAllowed}/500 | Kcal > 5% differs: ${kcalDiffs.length}`);
console.log('Safety breakdown:', countByCat(safetyDiffs));
console.log('Kcal breakdown:', countByCat(kcalDiffs));
