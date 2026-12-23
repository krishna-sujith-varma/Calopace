/**
 * Idempotently adds missing W3 exercises (HIIT, Mobility & Yoga, Calisthenics, Cardio)
 * without images to data/exercises.json, marked NEEDS TRAINER REVIEW in docs/EXERCISE_COVERAGE.md.
 *
 * Usage: pnpm exec tsx scripts/import/add-missing-w3-exercises.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { RawExerciseRecord } from './build-exercise-index';

const NEW_W3_EXERCISES: Array<
  Omit<RawExerciseRecord, 'id'> & { slugId: string; workoutType: string }
> = [
  {
    slugId: 'w3-burpees-001',
    external_id: 'W3_Burpees',
    name: 'Burpees',
    category: 'plyometrics',
    primary_muscle: 'quadriceps',
    secondary_muscles: ['chest', 'shoulders', 'abdominals'],
    equipment: 'body only',
    level: 'beginner',
    mechanic: 'compound',
    force: 'push',
    workoutType: 'HIIT',
    instructions: [
      'Drop to a squat, kick feet back to a plank, return to squat, and jump up. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-jumping-jacks-002',
    external_id: 'W3_Jumping_Jacks',
    name: 'Jumping Jacks',
    category: 'cardio',
    primary_muscle: 'calves',
    secondary_muscles: ['shoulders', 'quadriceps'],
    equipment: 'body only',
    level: 'beginner',
    mechanic: 'compound',
    force: 'push',
    workoutType: 'HIIT / Cardio',
    instructions: [
      'Jump feet wide while raising arms overhead, then return to start. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-high-knees-003',
    external_id: 'W3_High_Knees',
    name: 'High Knees',
    category: 'cardio',
    primary_muscle: 'quadriceps',
    secondary_muscles: ['abdominals', 'calves'],
    equipment: 'body only',
    level: 'beginner',
    mechanic: 'compound',
    force: 'pull',
    workoutType: 'HIIT / Cardio',
    instructions: [
      'Run in place driving knees alternately to hip height at a brisk pace. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-jump-squats-004',
    external_id: 'W3_Jump_Squats',
    name: 'Jump Squats',
    category: 'plyometrics',
    primary_muscle: 'quadriceps',
    secondary_muscles: ['glutes', 'calves'],
    equipment: 'body only',
    level: 'intermediate',
    mechanic: 'compound',
    force: 'push',
    workoutType: 'HIIT / Legs',
    instructions: [
      'Lower into a squat and explode upward into a jump, landing softly. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-battle-rope-slams-005',
    external_id: 'W3_Battle_Rope_Slams',
    name: 'Battle Rope Slams',
    category: 'cardio',
    primary_muscle: 'shoulders',
    secondary_muscles: ['abdominals', 'forearms'],
    equipment: 'other',
    level: 'intermediate',
    mechanic: 'compound',
    force: 'push',
    workoutType: 'HIIT',
    instructions: [
      'Hold battle ropes and slam both arms rhythmically for the timed interval. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-sun-salutation-006',
    external_id: 'W3_Sun_Salutation',
    name: 'Sun Salutation (Surya Namaskar)',
    category: 'stretching',
    primary_muscle: 'hamstrings',
    secondary_muscles: ['shoulders', 'lower back', 'abdominals'],
    equipment: 'body only',
    level: 'beginner',
    mechanic: 'compound',
    force: 'static',
    workoutType: 'Mobility & Yoga',
    instructions: [
      'Flow smoothly through mountain pose, forward fold, plank, cobra, and downward dog. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-cat-cow-stretch-007',
    external_id: 'W3_Cat_Cow_Stretch',
    name: 'Cat-Cow Stretch',
    category: 'stretching',
    primary_muscle: 'lower back',
    secondary_muscles: ['abdominals'],
    equipment: 'body only',
    level: 'beginner',
    mechanic: 'isolation',
    force: 'static',
    workoutType: 'Mobility & Yoga',
    instructions: [
      'On hands and knees, alternate arching and rounding the spine slowly with breath. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-pigeon-pose-008',
    external_id: 'W3_Pigeon_Pose',
    name: 'Pigeon Pose',
    category: 'stretching',
    primary_muscle: 'glutes',
    secondary_muscles: ['hamstrings'],
    equipment: 'body only',
    level: 'beginner',
    mechanic: 'isolation',
    force: 'static',
    workoutType: 'Mobility & Yoga',
    instructions: [
      'Bring one shin forward across the mat and extend the opposite leg back to stretch the hip. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-downward-dog-009',
    external_id: 'W3_Downward_Dog',
    name: 'Downward Dog',
    category: 'stretching',
    primary_muscle: 'hamstrings',
    secondary_muscles: ['calves', 'shoulders'],
    equipment: 'body only',
    level: 'beginner',
    mechanic: 'compound',
    force: 'static',
    workoutType: 'Mobility & Yoga',
    instructions: [
      'Press hips up and back into an inverted V with heels reaching toward the floor. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-childs-pose-010',
    external_id: 'W3_Childs_Pose',
    name: "Child's Pose",
    category: 'stretching',
    primary_muscle: 'lower back',
    secondary_muscles: ['lats', 'shoulders'],
    equipment: 'body only',
    level: 'beginner',
    mechanic: 'isolation',
    force: 'static',
    workoutType: 'Mobility & Yoga',
    instructions: [
      'Kneel, sit hips back toward heels, and reach arms forward on the mat. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-muscle-up-011',
    external_id: 'W3_Muscle_Up',
    name: 'Muscle-Up',
    category: 'strength',
    primary_muscle: 'lats',
    secondary_muscles: ['chest', 'triceps', 'shoulders'],
    equipment: 'body only',
    level: 'expert',
    mechanic: 'compound',
    force: 'pull',
    workoutType: 'Calisthenics',
    instructions: [
      'Pull explosively from a hang above the bar and transition into a straight-bar dip. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-l-sit-hold-012',
    external_id: 'W3_L_Sit_Hold',
    name: 'L-Sit Hold',
    category: 'strength',
    primary_muscle: 'abdominals',
    secondary_muscles: ['triceps', 'quadriceps'],
    equipment: 'body only',
    level: 'intermediate',
    mechanic: 'compound',
    force: 'static',
    workoutType: 'Calisthenics / Core',
    instructions: [
      'Support bodyweight on hands or parallettes and hold legs extended horizontally. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-pike-push-up-013',
    external_id: 'W3_Pike_Push_Up',
    name: 'Pike Push-Up',
    category: 'strength',
    primary_muscle: 'shoulders',
    secondary_muscles: ['triceps'],
    equipment: 'body only',
    level: 'intermediate',
    mechanic: 'compound',
    force: 'push',
    workoutType: 'Calisthenics / Shoulders',
    instructions: [
      'In an inverted V pike stance, lower head toward the floor and press back up. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-wall-sit-014',
    external_id: 'W3_Wall_Sit',
    name: 'Wall Sit',
    category: 'strength',
    primary_muscle: 'quadriceps',
    secondary_muscles: ['glutes'],
    equipment: 'body only',
    level: 'beginner',
    mechanic: 'compound',
    force: 'static',
    workoutType: 'Calisthenics / Legs',
    instructions: [
      'Slide back down a wall until thighs are parallel to the ground and hold for seconds. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-jump-rope-015',
    external_id: 'W3_Jump_Rope',
    name: 'Skipping / Jump Rope',
    category: 'cardio',
    primary_muscle: 'calves',
    secondary_muscles: ['shoulders', 'forearms'],
    equipment: 'other',
    level: 'beginner',
    mechanic: 'compound',
    force: 'push',
    workoutType: 'Cardio / HIIT',
    instructions: [
      'Jump lightly over a swinging rope for the timed interval. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
  {
    slugId: 'w3-stair-climber-016',
    external_id: 'W3_Stair_Climber',
    name: 'Stair Climber',
    category: 'cardio',
    primary_muscle: 'quadriceps',
    secondary_muscles: ['glutes', 'calves'],
    equipment: 'machine',
    level: 'beginner',
    mechanic: 'compound',
    force: 'push',
    workoutType: 'Cardio',
    instructions: [
      'Climb steadily on a stair climber machine for the target duration. [NEEDS TRAINER REVIEW]',
    ],
    images: [],
  },
];

function main() {
  const rootDir = path.resolve(__dirname, '..', '..');
  const exPath = path.join(rootDir, 'data', 'exercises.json');
  const list = JSON.parse(fs.readFileSync(exPath, 'utf8')) as RawExerciseRecord[];
  const existingNames = new Set(list.map((e) => e.name.toLowerCase()));

  let added = 0;
  for (const item of NEW_W3_EXERCISES) {
    if (existingNames.has(item.name.toLowerCase())) continue;
    list.push({
      id: item.slugId,
      external_id: item.external_id,
      name: item.name,
      category: item.category,
      primary_muscle: item.primary_muscle,
      secondary_muscles: item.secondary_muscles,
      equipment: item.equipment,
      level: item.level,
      mechanic: item.mechanic,
      force: item.force,
      instructions: item.instructions,
      images: item.images,
    });
    added += 1;
  }

  if (added > 0) {
    fs.writeFileSync(exPath, JSON.stringify(list, null, 2), 'utf8');
  }

  const covPath = path.join(rootDir, 'docs', 'EXERCISE_COVERAGE.md');
  const covText = fs.readFileSync(covPath, 'utf8');
  const marker = '## W3 Workout-Type Additions (No Images, NEEDS TRAINER REVIEW)';
  if (!covText.includes(marker)) {
    const section = [
      '',
      marker,
      '',
      '| Exercise | Workout Type | Primary Muscle | Equipment | Status |',
      '|---|---|---|---|---|',
      ...NEW_W3_EXERCISES.map(
        (e) =>
          `| ${e.name} | ${e.workoutType} | ${e.primary_muscle} | ${e.equipment} | NEEDS TRAINER REVIEW |`,
      ),
      '',
    ].join('\n');
    fs.writeFileSync(covPath, covText + section, 'utf8');
  }

  console.log(`✅ W3 exercises check complete: added ${added}, total ${list.length}`);
}

main();
