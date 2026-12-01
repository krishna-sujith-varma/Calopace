/**
 * engine.ts — the "brain" shared by every feature of the app.
 *
 * Pure functions. No network calls. No names, emails or phone numbers go in or out,
 * so it is safe to run on-device, on a Cloudflare Worker, or to describe to an LLM.
 *
 * IMPORTANT: the numeric defaults below are widely used starting points, NOT medical
 * advice. Have a qualified dietitian / trainer review them before you launch.
 */

// ───────────────────────── Types ─────────────────────────
export type Sex = 'male' | 'female' | 'other';
export type Goal = 'lose_fat' | 'build_muscle' | 'maintain' | 'recomp';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'high';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Injury = 'back' | 'shoulder' | 'knee';

export interface HealthFlags {
  pregnantOrNursing: boolean;
  eatingDisorderHistory: boolean;
  medicalConditions: boolean; // diabetes, heart, kidney, thyroid, etc. -> be conservative
  injuries: Injury[];
}

export interface Profile {
  age: number;
  sex: Sex;
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number;
  goal: Goal;
  activity: Activity;
  trainingDaysPerWeek: number; // 0-7
  level: Level;
  equipment: string[]; // e.g. ['dumbbell','bands'] — 'body only' is always available
  sessionMinutes: number;
  ratePctPerWeek?: number; // optional preferred fat-loss speed, % of bodyweight per week
  flags: HealthFlags;
}

export type SafetyStatus = 'ok' | 'caution' | 'blocked';
export interface SafetyResult {
  status: SafetyStatus;
  reasons: string[];
  maxLossPctPerWeek: number;
  allowCalorieTargets: boolean;
}

export interface Targets {
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  fiberG: number;
  tdee: number;
  weeklyRateKg: number; // negative = loss
  notes: string[];
}

// ───────────────────────── Helpers ─────────────────────────
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const round5 = (x: number) => Math.round(x / 5) * 5;
export const bmi = (kg: number, cm: number) => kg / Math.pow(cm / 100, 2);

// ───────────────────────── 1. Safety gate ─────────────────────────
export function screen(p: Profile): SafetyResult {
  const reasons: string[] = [];
  let status = 'ok' as SafetyStatus;
  let maxLoss = bmi(p.weightKg, p.heightCm) >= 30 ? 1.0 : 0.75;

  const block = (r: string) => { status = 'blocked'; reasons.push(r); };
  const caution = (r: string) => { if (status !== 'blocked') status = 'caution'; reasons.push(r); };

  if (p.age < 18) block('This app is for adults (18+) only.');
  if (p.flags.pregnantOrNursing)
    block('Pregnancy or nursing needs guidance from your doctor or a registered dietitian.');
  if (p.flags.eatingDisorderHistory)
    block('Because of your history, calorie and weight targets are not safe to give here. Please talk to a professional.');

  const b = bmi(p.weightKg, p.heightCm);
  if (b < 18.5 && (p.goal === 'lose_fat' || p.goal === 'recomp'))
    block('Your BMI is under 18.5, so a weight-loss plan is not appropriate.');
  if (p.targetWeightKg && bmi(p.targetWeightKg, p.heightCm) < 18.5)
    block('The target weight you chose would be underweight.');

  if (p.flags.medicalConditions) {
    caution('You have a medical condition. Please check this plan with your doctor before starting.');
    maxLoss = Math.min(maxLoss, 0.5);
  }
  if (p.age > 65) caution('At your age, please check with your doctor before starting a new training plan.');

  return { status, reasons, maxLossPctPerWeek: maxLoss, allowCalorieTargets: status !== 'blocked' };
}

// ───────────────────────── 2. Calories & macros ─────────────────────────
/** Mifflin-St Jeor resting energy expenditure (kcal/day). */
export const bmr = (p: Profile) =>
  10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78);

const ACTIVITY_MULT: Record<Activity, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725 };
export const tdee = (p: Profile) => bmr(p) * ACTIVITY_MULT[p.activity];

const FLOOR: Record<Sex, number> = { male: 1500, female: 1200, other: 1350 };

export function computeTargets(p: Profile, s: SafetyResult): Targets {
  if (!s.allowCalorieTargets) throw new Error('Plan blocked by safety screen');
  const notes: string[] = [];
  const t = tdee(p);
  const b = bmi(p.weightKg, p.heightCm);
  let kcal = t;
  let weeklyRateKg = 0;

  if (p.goal === 'lose_fat' || (p.goal === 'recomp' && b >= 25)) {
    const pct = p.goal === 'recomp' ? 0.25 : clamp(p.ratePctPerWeek ?? 0.5, 0.25, s.maxLossPctPerWeek);
    weeklyRateKg = -(p.weightKg * pct) / 100;
    kcal = Math.max(t + (weeklyRateKg * 7700) / 7, t * 0.75); // never cut more than 25% of TDEE
  } else if (p.goal === 'build_muscle') {
    const surplus = { beginner: 0.12, intermediate: 0.08, advanced: 0.05 }[p.level];
    kcal = t * (1 + surplus);
    weeklyRateKg = ((kcal - t) * 7) / 7700;
  }

  const floor = FLOOR[p.sex];
  if (kcal < floor) {
    kcal = floor;
    notes.push(`Calories were raised to the safe minimum of ${floor} kcal/day.`);
    weeklyRateKg = ((kcal - t) * 7) / 7700;
  }
  kcal = round5(kcal);

  // Protein is based on a reference weight so very heavy users are not given extreme numbers.
  const refW = b >= 30 ? 27 * Math.pow(p.heightCm / 100, 2) : p.weightKg;
  const gPerKg = { lose_fat: 2.0, recomp: 2.0, build_muscle: 1.8, maintain: 1.5 }[p.goal];
  let proteinG = refW * gPerKg;
  const fatG = Math.max((0.25 * kcal) / 9, 0.6 * refW);
  const carbMinG = (0.2 * kcal) / 4;
  let carbsG = (kcal - proteinG * 4 - fatG * 9) / 4;
  if (carbsG < carbMinG) {
    carbsG = carbMinG;
    proteinG = (kcal - fatG * 9 - carbsG * 4) / 4;
  }

  return {
    kcal,
    proteinG: Math.round(proteinG),
    fatG: Math.round(fatG),
    carbsG: Math.round(carbsG),
    fiberG: Math.round((14 * kcal) / 1000),
    tdee: Math.round(t),
    weeklyRateKg: Math.round(weeklyRateKg * 100) / 100,
    notes,
  };
}

// ───────────────────────── 3. Weekly adaptation ─────────────────────────
export interface WeightPoint { date: string; kg: number } // ISO date

/** Least-squares slope in kg/week over the points. */
export function weeklySlope(points: WeightPoint[]): number | null {
  if (points.length < 3) return null;
  const t0 = new Date(points[0].date).getTime();
  const xs = points.map(p => (new Date(p.date).getTime() - t0) / 86_400_000); // days
  const ys = points.map(p => p.kg);
  const span = xs[xs.length - 1] - xs[0];
  if (span < 10) return null; // need ~10+ days so daily water-weight noise does not trigger changes
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  return den === 0 ? null : (num / den) * 7;
}

export interface AdaptInput {
  goal: Goal;
  sex: Sex;
  currentKcal: number;
  targetRateKgPerWeek: number; // negative for loss
  weightKg: number;
  recentWeights: WeightPoint[]; // last ~14 days, oldest first
  adherencePct: number; // 0-100, how closely the user followed the plan
}
export interface AdaptResult { newKcal: number; changePct: number; message: string }

export function adaptWeekly(i: AdaptInput): AdaptResult {
  const keep = (message: string): AdaptResult => ({ newKcal: i.currentKcal, changePct: 0, message });
  if (i.adherencePct < 70)
    return keep('Your adherence was below 70%, so we are not changing your targets yet. Consistency first.');
  const actual = weeklySlope(i.recentWeights);
  if (actual === null)
    return keep('We need at least 3 weigh-ins over 10+ days before adjusting. Keep logging.');

  const tol = Math.max(0.1, 0.002 * i.weightKg);
  let pct = 0;
  let message = 'On track. No change this week.';

  if (i.goal === 'lose_fat' || i.goal === 'recomp') {
    if (actual < -(0.01 * i.weightKg)) { pct = 0.10; message = 'You are losing faster than is safe. Calories increased.'; }
    else if (actual - i.targetRateKgPerWeek > tol) { pct = -0.05; message = 'Progress is slower than planned. Calories reduced slightly.'; }
    else if (actual - i.targetRateKgPerWeek < -(tol + 0.15)) { pct = 0.05; message = 'Losing faster than planned. Calories increased slightly to protect muscle.'; }
  } else if (i.goal === 'build_muscle') {
    if (actual < i.targetRateKgPerWeek - tol) { pct = 0.05; message = 'Gaining slower than planned. Calories increased slightly.'; }
    else if (actual > i.targetRateKgPerWeek + tol + 0.15) { pct = -0.05; message = 'Gaining faster than planned. Calories reduced to limit fat gain.'; }
  } else if (Math.abs(actual) > 0.2) {
    pct = actual > 0 ? -0.03 : 0.03; message = 'Weight is drifting. Small calorie adjustment made.';
  }

  const floor = FLOOR[i.sex];
  let newKcal = round5(i.currentKcal * (1 + pct));
  if (newKcal < floor) { newKcal = floor; message += ' (Held at the safe minimum.)'; }
  return { newKcal, changePct: pct, message };
}

// ───────────────────────── 4. Workout generator ─────────────────────────
// Fields match the free-exercise-db dataset (github.com/yuhonas/free-exercise-db).
export interface Exercise {
  id: string;
  name: string;
  level: 'beginner' | 'intermediate' | 'expert';
  equipment: string | null; // 'body only', 'dumbbell', 'barbell', 'machine', 'cable', 'bands', ...
  primaryMuscles: string[];
  secondaryMuscles: string[];
  mechanic: 'compound' | 'isolation' | null;
  category: string; // 'strength', 'powerlifting', ...
}

interface Slot { muscle: string; compound: boolean }
const S = (muscle: string, compound: boolean): Slot => ({ muscle, compound });

const TEMPLATES: Record<string, Slot[]> = {
  fullA: [S('quadriceps', true), S('chest', true), S('lats', true), S('hamstrings', false), S('shoulders', false), S('abdominals', false)],
  fullB: [S('hamstrings', true), S('shoulders', true), S('middle back', true), S('chest', false), S('quadriceps', false), S('abdominals', false)],
  upper: [S('chest', true), S('lats', true), S('shoulders', true), S('middle back', true), S('biceps', false), S('triceps', false)],
  lower: [S('quadriceps', true), S('hamstrings', true), S('glutes', true), S('calves', false), S('abdominals', false)],
  push:  [S('chest', true), S('shoulders', true), S('chest', false), S('shoulders', false), S('triceps', false)],
  pull:  [S('lats', true), S('middle back', true), S('biceps', false), S('traps', false), S('biceps', false)],
  legs:  [S('quadriceps', true), S('hamstrings', true), S('glutes', true), S('calves', false), S('abdominals', false)],
};

export function splitFor(days: number, level: Level): string[] {
  const d = clamp(Math.round(days), 0, 6);
  if (d === 0) return [];
  if (d <= 2) return ['fullA', 'fullB'].slice(0, d);
  if (d === 3) return level === 'beginner' ? ['fullA', 'fullB', 'fullA'] : ['push', 'pull', 'legs'];
  if (d === 4) return ['upper', 'lower', 'upper', 'lower'];
  if (d === 5) return ['push', 'pull', 'legs', 'upper', 'lower'];
  return ['push', 'pull', 'legs', 'push', 'pull', 'legs'];
}

const INJURY_BLOCK: Record<Injury, (e: Exercise) => boolean> = {
  back: e => [...e.primaryMuscles, ...e.secondaryMuscles].includes('lower back') || /deadlift|good morning|bent over/i.test(e.name),
  shoulder: e => /overhead|military|behind the neck|upright row|snatch/i.test(e.name),
  knee: e => /jump|lunge|plyo|pistol|box squat|hack/i.test(e.name),
};

export interface PrescribedExercise {
  exerciseId: string; name: string; sets: number; repLo: number; repHi: number; restSec: number;
}
export interface WorkoutDay { name: string; exercises: PrescribedExercise[] }

function prescription(goal: Goal, level: Level, compound: boolean) {
  const sets = level === 'beginner' ? 3 : compound ? 4 : 3;
  if (compound) return { sets, repLo: goal === 'build_muscle' ? 6 : 8, repHi: goal === 'build_muscle' ? 10 : 12, restSec: 120 };
  return { sets: 3, repLo: goal === 'build_muscle' ? 10 : 12, repHi: 15, restSec: 75 };
}

export function buildWorkouts(p: Profile, library: Exercise[], weekIndex = 0): WorkoutDay[] {
  const allowedEquip = new Set(['body only', ...p.equipment.map(e => e.toLowerCase())]);
  const allowedLevels = { beginner: ['beginner'], intermediate: ['beginner', 'intermediate'], advanced: ['beginner', 'intermediate', 'expert'] }[p.level];
  const block = Math.floor(weekIndex / 4); // keep exercises stable for 4 weeks so progression is meaningful
  const maxSlots = clamp(Math.floor(p.sessionMinutes / 9), 4, 8);

  return splitFor(p.trainingDaysPerWeek, p.level).map((tpl, dayIdx) => {
    const used = new Set<string>();
    const exercises: PrescribedExercise[] = [];
    for (const slot of TEMPLATES[tpl].slice(0, maxSlots)) {
      let cands = library.filter(e =>
        (e.category === 'strength' || e.category === 'powerlifting') &&
        e.primaryMuscles.includes(slot.muscle) &&
        allowedLevels.includes(e.level) &&
        allowedEquip.has((e.equipment ?? 'body only').toLowerCase()) &&
        !used.has(e.id) &&
        !p.flags.injuries.some(inj => INJURY_BLOCK[inj](e)));
      const preferred = cands.filter(e => (e.mechanic === 'compound') === slot.compound);
      if (preferred.length) cands = preferred;
      if (!cands.length) continue;
      cands.sort((a, b) => a.id.localeCompare(b.id));
      const ex = cands[(block + dayIdx) % cands.length];
      used.add(ex.id);
      exercises.push({ exerciseId: ex.id, name: ex.name, ...prescription(p.goal, p.level, slot.compound) });
    }
    return { name: `Day ${dayIdx + 1} — ${tpl}`, exercises };
  });
}

// ───────────────────────── 5. Progressive overload ─────────────────────────
export interface SetResult { reps: number; kg: number }
export interface NextTarget { kg: number; targetReps: number; reason: string }

/** Double progression: fill the rep range at one weight, then add weight and restart at the bottom. */
export function nextTarget(lastSets: SetResult[], repLo: number, repHi: number, incrementKg = 2.5): NextTarget {
  if (!lastSets.length) return { kg: 0, targetReps: repLo, reason: 'First time: pick a weight you can lift for the lower reps with 2 reps left in reserve.' };
  const kg = Math.max(...lastSets.map(s => s.kg));
  const atKg = lastSets.filter(s => s.kg === kg);
  if (atKg.every(s => s.reps >= repHi)) return { kg: kg + incrementKg, targetReps: repLo, reason: 'You hit the top of the range on every set. Add weight.' };
  const minReps = Math.min(...atKg.map(s => s.reps));
  return { kg, targetReps: Math.min(repHi, minReps + 1), reason: 'Same weight, aim for one more rep.' };
}

// ───────────────────────── 6. One call that builds everything ─────────────────────────
export function buildPlan(p: Profile, library: Exercise[], weekIndex = 0) {
  const safety = screen(p);
  if (!safety.allowCalorieTargets) return { safety, targets: null, workouts: [] as WorkoutDay[] };
  return { safety, targets: computeTargets(p, safety), workouts: buildWorkouts(p, library, weekIndex) };
}
