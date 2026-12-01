import assert from 'node:assert/strict';
import {
  Profile, Exercise, screen, computeTargets, adaptWeekly, weeklySlope,
  buildWorkouts, nextTarget, buildPlan, splitFor,
} from './engine';

const base: Profile = {
  age: 28, sex: 'male', heightCm: 175, weightKg: 82, goal: 'lose_fat', activity: 'light',
  trainingDaysPerWeek: 4, level: 'beginner', equipment: ['dumbbell'], sessionMinutes: 60,
  flags: { pregnantOrNursing: false, eatingDisorderHistory: false, medicalConditions: false, injuries: [] },
};

const mk = (id: string, name: string, muscle: string, equipment: string | null, mechanic: Exercise['mechanic'], level: Exercise['level'] = 'beginner'): Exercise =>
  ({ id, name, level, equipment, primaryMuscles: [muscle], secondaryMuscles: [], mechanic, category: 'strength' });

const lib: Exercise[] = [
  mk('goblet_squat', 'Goblet Squat', 'quadriceps', 'dumbbell', 'compound'),
  mk('db_bench', 'Dumbbell Bench Press', 'chest', 'dumbbell', 'compound'),
  mk('db_row', 'One-Arm Dumbbell Row', 'lats', 'dumbbell', 'compound'),
  mk('db_rdl', 'Dumbbell Romanian Deadlift', 'hamstrings', 'dumbbell', 'compound'),
  mk('db_lat_raise', 'Lateral Raise', 'shoulders', 'dumbbell', 'isolation'),
  mk('crunch', 'Crunch', 'abdominals', 'body only', 'isolation'),
  mk('db_ohp', 'Dumbbell Overhead Press', 'shoulders', 'dumbbell', 'compound'),
  mk('db_curl', 'Dumbbell Curl', 'biceps', 'dumbbell', 'isolation'),
  mk('db_tri', 'Dumbbell Triceps Extension', 'triceps', 'dumbbell', 'isolation'),
  mk('cable_row', 'Seated Cable Row', 'middle back', 'cable', 'compound'), // user has no cable
];

// 1. Normal plan
const plan = buildPlan(base, lib);
assert.equal(plan.safety.status, 'ok');
assert.ok(plan.targets);
const t = plan.targets!;
console.log('Targets:', t);
assert.ok(t.kcal >= 1500 && t.kcal < t.tdee, 'deficit applied and above floor');
assert.ok(Math.abs(t.proteinG * 4 + t.carbsG * 4 + t.fatG * 9 - t.kcal) < 40, 'macros add up to kcal');
assert.ok(t.weeklyRateKg < 0);

// 2. Safety blocks
assert.equal(screen({ ...base, age: 16 }).status, 'blocked');
assert.equal(screen({ ...base, flags: { ...base.flags, eatingDisorderHistory: true } }).allowCalorieTargets, false);
assert.equal(screen({ ...base, weightKg: 50 }).status, 'blocked'); // BMI < 18.5 + fat loss
assert.equal(screen({ ...base, flags: { ...base.flags, medicalConditions: true } }).status, 'caution');
assert.equal(buildPlan({ ...base, age: 15 }, lib).targets, null);

// 3. Calorie floor for a small woman
const small = { ...base, sex: 'female' as const, heightCm: 155, weightKg: 52, age: 40, activity: 'sedentary' as const, goal: 'lose_fat' as const };
const sm = computeTargets(small, screen(small));
console.log('Small woman:', sm);
assert.ok(sm.kcal >= 1200);

// 4. Workouts respect equipment and day count
const days = buildWorkouts(base, lib);
console.log(days.map(d => `${d.name}: ${d.exercises.map(e => e.name).join(', ')}`).join('\n'));
assert.equal(days.length, 4);
assert.ok(days.flatMap(d => d.exercises).every(e => e.exerciseId !== 'cable_row'), 'no cable exercise without cable');
assert.deepEqual(splitFor(0, 'beginner'), []);

// 5. Weekly adaptation
const mkWeights = (start: number, perWeek: number) =>
  Array.from({ length: 15 }, (_, d) => ({ date: new Date(Date.UTC(2026, 10, 1 + d)).toISOString().slice(0, 10), kg: start + (perWeek / 7) * d }));
assert.ok(Math.abs(weeklySlope(mkWeights(82, -0.4))! + 0.4) < 0.01);

const input = { goal: 'lose_fat' as const, sex: 'male' as const, currentKcal: 2100, targetRateKgPerWeek: -0.41, weightKg: 82, adherencePct: 90 };
const stalled = adaptWeekly({ ...input, recentWeights: mkWeights(82, 0) });
console.log('Stalled:', stalled);
assert.ok(stalled.newKcal < 2100);
const onTrack = adaptWeekly({ ...input, recentWeights: mkWeights(82, -0.4) });
assert.equal(onTrack.newKcal, 2100);
const tooFast = adaptWeekly({ ...input, recentWeights: mkWeights(82, -1.2) });
assert.ok(tooFast.newKcal > 2100);
const lowAdherence = adaptWeekly({ ...input, adherencePct: 50, recentWeights: mkWeights(82, 0) });
assert.equal(lowAdherence.newKcal, 2100);
const tooFew = adaptWeekly({ ...input, recentWeights: mkWeights(82, 0).slice(0, 2) });
assert.equal(tooFew.changePct, 0);

// 6. Progression
assert.equal(nextTarget([{ reps: 12, kg: 20 }, { reps: 12, kg: 20 }, { reps: 12, kg: 20 }], 8, 12).kg, 22.5);
assert.equal(nextTarget([{ reps: 10, kg: 20 }, { reps: 9, kg: 20 }, { reps: 9, kg: 20 }], 8, 12).targetReps, 10);

console.log('\nAll tests passed ✅');
