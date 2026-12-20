/**
 * Builds curated data/exercise-search-index.json from data/exercises.json:
 * - Quality gates: requires non-empty primary_muscle & equipment (quarantines failures)
 * - Friendly display names + gym abbreviations/aliases (rdl, ohp, db, bb, etc.)
 * - ~150 "Common" tier flagship exercises shown first
 * - Near-duplicate variant grouping keys (vg)
 * - Default set type inference (weighted, bodyweight, assisted, timed, distance_duration)
 * - Stretching & cardio flagging (ct_sc: 1) so strength search hides them unless asked
 *
 * Usage: pnpm exec tsx scripts/import/build-exercise-index.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

export type ExerciseSetType =
  'weighted' | 'bodyweight' | 'bodyweight_weighted' | 'assisted' | 'timed' | 'distance_duration';

export interface RawExerciseRecord {
  id: string;
  external_id?: string;
  name: string;
  category: string;
  primary_muscle: string;
  secondary_muscles: string[];
  equipment: string;
  level?: string;
  mechanic?: string;
  force?: string;
  instructions: string[];
  images?: string[];
}

export interface CompactExerciseIndexEntry {
  id: string;
  /** Friendly display name */
  d: string;
  /** Original raw name */
  n: string;
  /** Aliases / abbreviations / search keywords */
  al: string[];
  /** Primary muscle */
  pm: string;
  /** Secondary muscles */
  sm: string[];
  /** Equipment */
  eq: string;
  /** Category (strength, powerlifting, stretching, cardio, etc.) */
  cat: string;
  /** Default set type */
  st: ExerciseSetType;
  /** Near-duplicate variant collapse key */
  vg: string;
  /** Common tier flag (~150 gym staples): 1 or 0 */
  cm: 0 | 1;
  /** Stretching or Cardio entry hidden from strength default search unless asked */
  sc: 0 | 1;
  /** Flagged 1 when authored by Calopace without images (NEEDS TRAINER REVIEW) */
  tr?: 1;
}

export interface CalopaceAuthoredExercise {
  id: string;
  name: string;
  displayName: string;
  aliases: string[];
  primary_muscle: string;
  secondary_muscles: string[];
  equipment: string;
  category: string;
  defaultSetType: ExerciseSetType;
  commonGroup: string;
}

/**
 * High-frequency gym and home movements absent from free-exercise-db,
 * authored cleanly with verified muscle/equipment/setType metadata,
 * ZERO images, and explicitly flagged NEEDS TRAINER REVIEW.
 */
export const CALOPACE_AUTHORED_EXERCISES: CalopaceAuthoredExercise[] = [
  {
    id: 'calopace_burpee',
    name: 'Burpee',
    displayName: 'Burpee',
    aliases: ['burpees', 'full body burpee', 'home hiit'],
    primary_muscle: 'quadriceps',
    secondary_muscles: ['chest', 'shoulders', 'abdominals', 'glutes'],
    equipment: 'body only',
    category: 'plyometrics',
    defaultSetType: 'bodyweight',
    commonGroup: 'Home & Conditioning',
  },
  {
    id: 'calopace_jumping_jacks',
    name: 'Jumping Jacks',
    displayName: 'Jumping Jacks',
    aliases: ['jumping jack', 'star jumps', 'star jump'],
    primary_muscle: 'quadriceps',
    secondary_muscles: ['calves', 'shoulders'],
    equipment: 'body only',
    category: 'cardio',
    defaultSetType: 'timed',
    commonGroup: 'Cardio & Conditioning',
  },
  {
    id: 'calopace_high_knees',
    name: 'High Knees',
    displayName: 'High Knees',
    aliases: ['high knee drills', 'high knee run', 'running in place'],
    primary_muscle: 'quadriceps',
    secondary_muscles: ['abdominals', 'calves'],
    equipment: 'body only',
    category: 'plyometrics',
    defaultSetType: 'timed',
    commonGroup: 'Home & Conditioning',
  },
  {
    id: 'calopace_wall_sit',
    name: 'Wall Sit',
    displayName: 'Wall Sit',
    aliases: ['isometric wall sit', 'wall squat'],
    primary_muscle: 'quadriceps',
    secondary_muscles: ['glutes'],
    equipment: 'body only',
    category: 'strength',
    defaultSetType: 'timed',
    commonGroup: 'Legs & Glutes',
  },
  {
    id: 'calopace_nordic_hamstring_curl',
    name: 'Nordic Hamstring Curl',
    displayName: 'Nordic Hamstring Curl',
    aliases: ['nordic curl', 'nordics', 'nordic leg curl'],
    primary_muscle: 'hamstrings',
    secondary_muscles: ['glutes', 'calves'],
    equipment: 'body only',
    category: 'strength',
    defaultSetType: 'bodyweight',
    commonGroup: 'Legs & Glutes',
  },
  {
    id: 'calopace_copenhagen_plank',
    name: 'Copenhagen Plank',
    displayName: 'Copenhagen Plank',
    aliases: ['adductor plank', 'copenhagen'],
    primary_muscle: 'adductors',
    secondary_muscles: ['abdominals'],
    equipment: 'body only',
    category: 'strength',
    defaultSetType: 'timed',
    commonGroup: 'Core & Stability',
  },
  {
    id: 'calopace_bird_dog',
    name: 'Bird Dog',
    displayName: 'Bird Dog',
    aliases: ['birddog', 'quadruped extension'],
    primary_muscle: 'lower back',
    secondary_muscles: ['abdominals', 'glutes'],
    equipment: 'body only',
    category: 'strength',
    defaultSetType: 'bodyweight',
    commonGroup: 'Core & Stability',
  },
  {
    id: 'calopace_glute_bridge',
    name: 'Bodyweight Glute Bridge',
    displayName: 'Glute Bridge (Bodyweight)',
    aliases: ['floor glute bridge', 'bw glute bridge', 'hip bridge'],
    primary_muscle: 'glutes',
    secondary_muscles: ['hamstrings', 'lower back'],
    equipment: 'body only',
    category: 'strength',
    defaultSetType: 'bodyweight',
    commonGroup: 'Legs & Glutes',
  },
  {
    id: 'calopace_dead_hang',
    name: 'Dead Hang',
    displayName: 'Dead Hang',
    aliases: ['bar hang', 'pullup bar hang', 'passive hang'],
    primary_muscle: 'forearms',
    secondary_muscles: ['lats', 'shoulders'],
    equipment: 'other',
    category: 'strength',
    defaultSetType: 'timed',
    commonGroup: 'Arms & Grip',
  },
  {
    id: 'calopace_hollow_body_hold',
    name: 'Hollow Body Hold',
    displayName: 'Hollow Body Hold',
    aliases: ['hollow hold', 'hollow rock'],
    primary_muscle: 'abdominals',
    secondary_muscles: [],
    equipment: 'body only',
    category: 'strength',
    defaultSetType: 'timed',
    commonGroup: 'Core & Stability',
  },
  {
    id: 'calopace_bulgarian_split_squat_bw',
    name: 'Bodyweight Bulgarian Split Squat',
    displayName: 'Bulgarian Split Squat (Bodyweight)',
    aliases: ['bw bulgarian split squat', 'home split squat', 'bulgarian split squat'],
    primary_muscle: 'quadriceps',
    secondary_muscles: ['glutes', 'hamstrings'],
    equipment: 'body only',
    category: 'strength',
    defaultSetType: 'bodyweight',
    commonGroup: 'Legs & Glutes',
  },
  {
    id: 'calopace_dumbbell_hip_thrust',
    name: 'Dumbbell Hip Thrust',
    displayName: 'Dumbbell Hip Thrust',
    aliases: ['db hip thrust'],
    primary_muscle: 'glutes',
    secondary_muscles: ['hamstrings'],
    equipment: 'dumbbell',
    category: 'strength',
    defaultSetType: 'weighted',
    commonGroup: 'Legs & Glutes',
  },
  {
    id: 'calopace_battle_ropes',
    name: 'Battle Ropes',
    displayName: 'Battle Ropes',
    aliases: ['battling ropes', 'rope waves', 'rope slams'],
    primary_muscle: 'shoulders',
    secondary_muscles: ['forearms', 'abdominals'],
    equipment: 'other',
    category: 'cardio',
    defaultSetType: 'timed',
    commonGroup: 'Cardio & Conditioning',
  },
  {
    id: 'calopace_air_bike',
    name: 'Air Bike / Assault Bike',
    displayName: 'Air Bike (Assault Bike)',
    aliases: ['assault bike', 'echo bike', 'fan bike', 'airbike'],
    primary_muscle: 'quadriceps',
    secondary_muscles: ['hamstrings', 'shoulders'],
    equipment: 'machine',
    category: 'cardio',
    defaultSetType: 'distance_duration',
    commonGroup: 'Cardio & Conditioning',
  },
  {
    id: 'calopace_sled_push',
    name: 'Sled Push (Prowler)',
    displayName: 'Sled Push (Prowler)',
    aliases: ['prowler push', 'sled push', 'weighted sled'],
    primary_muscle: 'quadriceps',
    secondary_muscles: ['glutes', 'calves'],
    equipment: 'other',
    category: 'strongman',
    defaultSetType: 'distance_duration',
    commonGroup: 'Home & Conditioning',
  },
];

const COMMON_EXERCISE_CURATION: Array<{
  rawName: string;
  displayName?: string;
  aliases?: string[];
}> = [
  // Chest (15)
  {
    rawName: 'Barbell Bench Press - Medium Grip',
    displayName: 'Barbell Bench Press',
    aliases: ['bench press', 'flat bench', 'bb bench', 'bp', 'chest press'],
  },
  {
    rawName: 'Barbell Incline Bench Press - Medium Grip',
    displayName: 'Incline Barbell Bench Press',
    aliases: ['incline bench', 'incline press'],
  },
  {
    rawName: 'Decline Barbell Bench Press',
    displayName: 'Decline Barbell Bench Press',
    aliases: ['decline bench'],
  },
  {
    rawName: 'Dumbbell Bench Press',
    displayName: 'Dumbbell Bench Press',
    aliases: ['db bench', 'db press', 'flat dumbbell press'],
  },
  {
    rawName: 'Incline Dumbbell Press',
    displayName: 'Incline Dumbbell Press',
    aliases: ['incline db press', 'incline dumbbell bench'],
  },
  {
    rawName: 'Dumbbell Flyes',
    displayName: 'Dumbbell Chest Fly',
    aliases: ['db fly', 'chest fly', 'pec fly'],
  },
  {
    rawName: 'Incline Dumbbell Flyes',
    displayName: 'Incline Dumbbell Fly',
    aliases: ['incline fly'],
  },
  { rawName: 'Cable Crossover', aliases: ['cable fly', 'chest cable fly'] },
  {
    rawName: 'Butterfly',
    displayName: 'Pec Deck / Machine Chest Fly',
    aliases: ['pec deck', 'machine fly'],
  },
  { rawName: 'Machine Bench Press', displayName: 'Chest Press Machine', aliases: ['chest press'] },
  { rawName: 'Pushups', displayName: 'Push-Ups', aliases: ['push up', 'push-up', 'pushups'] },
  { rawName: 'Decline Push-Up', displayName: 'Decline Push-Up' },
  { rawName: 'Incline Push-Up', displayName: 'Incline Push-Up' },
  { rawName: 'Dips - Chest Version', displayName: 'Chest Dips', aliases: ['dips'] },
  {
    rawName: 'Close-Grip Barbell Bench Press',
    displayName: 'Close-Grip Bench Press',
    aliases: ['cgbp', 'close grip bench'],
  },

  // Back & Lats & Traps (22)
  {
    rawName: 'Barbell Deadlift',
    displayName: 'Barbell Deadlift',
    aliases: ['deadlift', 'dl', 'conventional deadlift'],
  },
  { rawName: 'Sumo Deadlift', aliases: ['sumo dl'] },
  { rawName: 'Trap Bar Deadlift', displayName: 'Trap Bar Deadlift', aliases: ['hex bar deadlift'] },
  {
    rawName: 'Bent Over Barbell Row',
    displayName: 'Bent-Over Barbell Row',
    aliases: ['barbell row', 'bb row', 'bent over row'],
  },
  { rawName: 'Pendlay Rower', displayName: 'Pendlay Row', aliases: ['pendlay'] },
  {
    rawName: 'One-Arm Dumbbell Row',
    displayName: 'Single-Arm Dumbbell Row',
    aliases: ['db row', 'dumbbell row', 'one arm row'],
  },
  {
    rawName: 'Wide-Grip Lat Pulldown',
    displayName: 'Lat Pulldown',
    aliases: ['lat pull down', 'pulldown', 'cable pulldown'],
  },
  {
    rawName: 'Close-Grip Front Lat Pulldown',
    displayName: 'Close-Grip Lat Pulldown',
    aliases: ['close grip pulldown'],
  },
  {
    rawName: 'Seated Cable Rows',
    displayName: 'Seated Cable Row',
    aliases: ['cable row', 'seated row'],
  },
  {
    rawName: 'T-Bar Row with Handle',
    displayName: 'T-Bar Row',
    aliases: ['tbar row', 't bar row'],
  },
  {
    rawName: 'Lying T-Bar Row',
    displayName: 'Chest-Supported T-Bar Row',
    aliases: ['chest supported row'],
  },
  { rawName: 'Leverage Iso Row', displayName: 'Machine Row', aliases: ['iso row'] },
  { rawName: 'Straight-Arm Pulldown', aliases: ['straight arm pushdown', 'lat pullover'] },
  { rawName: 'Pullups', displayName: 'Pull-Ups', aliases: ['pull up', 'pull-up', 'pullup'] },
  { rawName: 'Chin-Up', displayName: 'Chin-Ups', aliases: ['chin up', 'chinup'] },
  {
    rawName: 'Band Assisted Pull-Up',
    displayName: 'Assisted Pull-Up',
    aliases: ['assisted pullup', 'assisted pull up'],
  },
  { rawName: 'Inverted Row', aliases: ['australian pullup', 'bodyweight row'] },
  {
    rawName: 'Hyperextensions (Back Extensions)',
    displayName: 'Back Extension',
    aliases: ['back extension', 'hyperextension'],
  },
  { rawName: 'Barbell Shrug', aliases: ['barbell shrugs', 'shrug', 'shrugs'] },
  { rawName: 'Dumbbell Shrug', aliases: ['db shrug', 'dumbbell shrugs'] },
  { rawName: 'Rack Pulls', displayName: 'Rack Pull', aliases: ['rack pull'] },
  { rawName: 'Superman', aliases: ['back raise'] },

  // Legs: Quads, Hamstrings, Glutes, Calves (28)
  {
    rawName: 'Barbell Full Squat',
    displayName: 'Barbell Back Squat',
    aliases: ['squat', 'back squat', 'barbell squat', 'bb squat'],
  },
  { rawName: 'Barbell Squat', displayName: 'Barbell Squat (Parallel)', aliases: ['squat'] },
  { rawName: 'Front Barbell Squat', displayName: 'Front Squat', aliases: ['bb front squat'] },
  { rawName: 'Goblet Squat', aliases: ['dumbbell goblet squat', 'kettlebell squat'] },
  { rawName: 'Hack Squat', aliases: ['machine hack squat'] },
  { rawName: 'Leg Press', aliases: ['45 degree leg press', 'machine leg press'] },
  {
    rawName: 'Split Squat with Dumbbells',
    displayName: 'Bulgarian / Dumbbell Split Squat',
    aliases: ['bss', 'split squat', 'bulgarian split squat', 'rear foot elevated split squat'],
  },
  {
    rawName: 'Barbell Walking Lunge',
    displayName: 'Barbell Walking Lunge',
    aliases: ['walking lunge', 'barbell lunge'],
  },
  {
    rawName: 'Dumbbell Lunges',
    displayName: 'Dumbbell Lunge',
    aliases: ['db lunge', 'lunge', 'lunges'],
  },
  { rawName: 'Bodyweight Walking Lunge', displayName: 'Bodyweight Lunge' },
  {
    rawName: 'Bodyweight Squat',
    displayName: 'Air Squat (Bodyweight)',
    aliases: ['air squat', 'bw squat'],
  },
  {
    rawName: 'Leg Extensions',
    displayName: 'Leg Extension',
    aliases: ['quad extension', 'leg ext'],
  },
  {
    rawName: 'Lying Leg Curls',
    displayName: 'Lying Leg Curl',
    aliases: ['hamstring curl', 'leg curl'],
  },
  { rawName: 'Seated Leg Curl', aliases: ['seated hamstring curl'] },
  {
    rawName: 'Romanian Deadlift',
    displayName: 'Romanian Deadlift (RDL)',
    aliases: ['rdl', 'barbell rdl', 'romanian dl'],
  },
  {
    rawName: 'Stiff-Legged Dumbbell Deadlift',
    displayName: 'Dumbbell Romanian Deadlift (RDL)',
    aliases: ['db rdl', 'dumbbell rdl', 'sldl'],
  },
  {
    rawName: 'Stiff-Legged Barbell Deadlift',
    displayName: 'Stiff-Legged Barbell Deadlift',
    aliases: ['sldl'],
  },
  { rawName: 'Barbell Hip Thrust', aliases: ['hip thrust', 'glute thrust'] },
  { rawName: 'Barbell Glute Bridge', aliases: ['glute bridge'] },
  { rawName: 'Glute Kickback', aliases: ['cable glute kickback'] },
  {
    rawName: 'Thigh Abductor',
    displayName: 'Hip Abduction Machine',
    aliases: ['hip abductor', 'abductor machine'],
  },
  {
    rawName: 'Thigh Adductor',
    displayName: 'Hip Adduction Machine',
    aliases: ['hip adductor', 'adductor machine'],
  },
  {
    rawName: 'Standing Calf Raises',
    displayName: 'Standing Calf Raise',
    aliases: ['calf raise', 'calf raises'],
  },
  { rawName: 'Seated Calf Raise', aliases: ['seated calf'] },
  { rawName: 'Calf Press On The Leg Press Machine', displayName: 'Leg Press Calf Raise' },
  { rawName: 'Kettlebell Swing', aliases: ['kb swing'] },
  { rawName: 'Good Morning', aliases: ['barbell good morning'] },
  { rawName: 'Step-ups', displayName: 'Dumbbell Step-Up', aliases: ['step up', 'step ups'] },

  // Shoulders (16)
  {
    rawName: 'Standing Military Press',
    displayName: 'Overhead Barbell Press (OHP)',
    aliases: ['ohp', 'overhead press', 'military press', 'barbell shoulder press'],
  },
  {
    rawName: 'Barbell Shoulder Press',
    displayName: 'Seated Barbell Shoulder Press',
    aliases: ['ohp', 'shoulder press'],
  },
  {
    rawName: 'Dumbbell Shoulder Press',
    displayName: 'Dumbbell Shoulder Press',
    aliases: ['db shoulder press', 'db ohp', 'seated db press'],
  },
  { rawName: 'Arnold Dumbbell Press', displayName: 'Arnold Press', aliases: ['arnold db press'] },
  {
    rawName: 'Side Lateral Raise',
    displayName: 'Dumbbell Lateral Raise',
    aliases: ['lateral raise', 'side raise', 'lat raise', 'lat raises'],
  },
  {
    rawName: 'Cable Seated Lateral Raise',
    displayName: 'Cable Lateral Raise',
    aliases: ['cable side raise'],
  },
  {
    rawName: 'Front Dumbbell Raise',
    displayName: 'Front Dumbbell Raise',
    aliases: ['front raise'],
  },
  { rawName: 'Face Pull', aliases: ['cable face pull', 'face pulls', 'rear delt pull'] },
  {
    rawName: 'Seated Bent-Over Rear Delt Raise',
    displayName: 'Rear Delt Dumbbell Fly',
    aliases: ['reverse fly', 'rear delt fly'],
  },
  {
    rawName: 'Reverse Machine Flyes',
    displayName: 'Reverse Pec Deck',
    aliases: ['reverse fly machine', 'rear delt machine'],
  },
  { rawName: 'Upright Barbell Row', displayName: 'Upright Row', aliases: ['upright row'] },
  {
    rawName: 'Leverage Shoulder Press',
    displayName: 'Machine Shoulder Press',
    aliases: ['shoulder press machine'],
  },
  { rawName: 'Cable Rear Delt Fly', aliases: ['cable reverse fly'] },
  { rawName: 'Handstand Push-Ups', displayName: 'Handstand Push-Up', aliases: ['hspu'] },
  {
    rawName: 'External Rotation with Cable',
    displayName: 'Cable External Rotation',
    aliases: ['rotator cuff'],
  },
  { rawName: 'Car Drivers', aliases: ['plate front raise'] },

  // Arms: Biceps, Triceps, Forearms (21)
  {
    rawName: 'Barbell Curl',
    displayName: 'Barbell Bicep Curl',
    aliases: ['bicep curl', 'bb curl', 'curls'],
  },
  { rawName: 'EZ-Bar Curl', displayName: 'EZ-Bar Bicep Curl', aliases: ['ez curl', 'ez bar curl'] },
  {
    rawName: 'Dumbbell Bicep Curl',
    displayName: 'Dumbbell Bicep Curl',
    aliases: ['db curl', 'bicep curl', 'dumbbell curl'],
  },
  {
    rawName: 'Hammer Curls',
    displayName: 'Dumbbell Hammer Curl',
    aliases: ['hammer curl', 'db hammer curl'],
  },
  {
    rawName: 'Incline Dumbbell Curl',
    displayName: 'Incline Dumbbell Curl',
    aliases: ['incline curl'],
  },
  { rawName: 'Preacher Curl', aliases: ['ez bar preacher curl'] },
  { rawName: 'Concentration Curls', displayName: 'Concentration Curl' },
  {
    rawName: 'Cable Hammer Curls - Rope Attachment',
    displayName: 'Cable Rope Hammer Curl',
    aliases: ['rope curl'],
  },
  { rawName: 'Overhead Cable Curl', displayName: 'Cable Bicep Curl', aliases: ['cable curl'] },
  {
    rawName: 'Triceps Pushdown',
    displayName: 'Cable Tricep Pushdown',
    aliases: ['tricep pushdown', 'pushdown', 'triceps pushdown'],
  },
  {
    rawName: 'Triceps Pushdown - Rope Attachment',
    displayName: 'Rope Tricep Pushdown',
    aliases: ['rope pushdown'],
  },
  {
    rawName: 'Triceps Overhead Extension with Rope',
    displayName: 'Overhead Rope Tricep Extension',
    aliases: ['overhead tricep extension'],
  },
  {
    rawName: 'Lying Triceps Press',
    displayName: 'Skull Crushers (EZ/Barbell)',
    aliases: ['skull crusher', 'skullcrusher', 'skull crushers', 'french press'],
  },
  {
    rawName: 'EZ-Bar Skullcrusher',
    displayName: 'EZ-Bar Skull Crusher',
    aliases: ['skull crusher', 'skullcrusher'],
  },
  {
    rawName: 'Standing Dumbbell Triceps Extension',
    displayName: 'Dumbbell Overhead Tricep Extension',
    aliases: ['db tricep extension'],
  },
  {
    rawName: 'Dips - Triceps Version',
    displayName: 'Tricep Dips',
    aliases: ['dips', 'parallel bar dips'],
  },
  { rawName: 'Bench Dips', aliases: ['tricep bench dips'] },
  { rawName: 'Tricep Dumbbell Kickback', displayName: 'Tricep Kickback' },
  {
    rawName: 'Palms-Up Barbell Wrist Curl Over A Bench',
    displayName: 'Barbell Wrist Curl',
    aliases: ['wrist curl', 'forearm curl'],
  },
  { rawName: 'Reverse Barbell Curl', aliases: ['reverse curl', 'forearm curl'] },
  {
    rawName: "Farmer's Walk",
    displayName: "Farmer's Walk / Carry",
    aliases: ['farmers walk', 'farmers carry'],
  },

  // Core / Abs (12)
  { rawName: 'Plank', aliases: ['forearm plank', 'core plank'] },
  { rawName: 'Side Bridge', displayName: 'Side Plank', aliases: ['side plank'] },
  { rawName: 'Crunches', displayName: 'Ab Crunches', aliases: ['crunch', 'situp'] },
  { rawName: 'Cable Crunch', aliases: ['kneeling cable crunch', 'rope crunch'] },
  { rawName: 'Hanging Leg Raise', aliases: ['hanging knee raise', 'leg raise'] },
  { rawName: 'Ab Roller', aliases: ['ab wheel', 'ab rollout'] },
  { rawName: 'Russian Twist', aliases: ['russian twists'] },
  { rawName: 'Dead Bug', aliases: ['core dead bug'] },
  { rawName: 'Decline Crunch', aliases: ['decline situp'] },
  {
    rawName: 'Flat Bench Lying Leg Raise',
    displayName: 'Lying Leg Raise',
    aliases: ['leg raises'],
  },
  { rawName: 'Pallof Press', aliases: ['anti rotation press'] },
  {
    rawName: 'Air Bike',
    displayName: 'Bicycle Crunches',
    aliases: ['bicycle crunch', 'bicycle crunches'],
  },

  // Cardio / Olympic / Plyometrics Staples (~15)
  {
    rawName: 'Running, Treadmill',
    displayName: 'Treadmill Running',
    aliases: ['running', 'treadmill', 'run'],
  },
  {
    rawName: 'Walking, Treadmill',
    displayName: 'Treadmill Walking',
    aliases: ['walking', 'incline walk'],
  },
  {
    rawName: 'Bicycling, Stationary',
    displayName: 'Stationary Bike',
    aliases: ['cycling', 'spin bike', 'bike'],
  },
  {
    rawName: 'Rowing, Stationary',
    displayName: 'Rowing Machine (Erg)',
    aliases: ['rowing machine', 'ergometer', 'cardio row'],
  },
  { rawName: 'Elliptical Trainer', aliases: ['elliptical', 'cross trainer'] },
  { rawName: 'Stairmaster', aliases: ['stair climber', 'stairmaster'] },
  { rawName: 'Rope Jumping', displayName: 'Jump Rope', aliases: ['skipping', 'jump rope'] },
  { rawName: 'Power Clean', aliases: ['barbell power clean', 'clean'] },
  { rawName: 'Box Jump (Multiple Response)', displayName: 'Box Jump', aliases: ['box jumps'] },
  { rawName: 'Mountain Climbers', aliases: ['mountain climber'] },
  // Additional Machine / Cable / Dumbbell / Barbell Staples (~150 Common total)
  { rawName: 'Ab Crunch Machine', aliases: ['ab machine', 'crunch machine'] },
  {
    rawName: 'Bent Over Two-Dumbbell Row',
    displayName: 'Bent-Over Dumbbell Row',
    aliases: ['db bent row'],
  },
  { rawName: 'Cable Chest Press', aliases: ['standing cable press'] },
  { rawName: 'Cable Deadlifts', aliases: ['cable deadlift'] },
  { rawName: 'Cable Shoulder Press', aliases: ['cable overhead press'] },
  { rawName: 'Decline Dumbbell Bench Press', aliases: ['decline db press'] },
  { rawName: 'Decline Dumbbell Flyes', displayName: 'Decline Dumbbell Fly' },
  { rawName: 'Dumbbell Alternate Bicep Curl', displayName: 'Alternating Dumbbell Curl' },
  { rawName: 'Cable Russian Twists', displayName: 'Cable Russian Twist' },
  { rawName: 'Cable Seated Crunch', aliases: ['seated ab crunch'] },
  {
    rawName: 'Cable Rope Overhead Triceps Extension',
    aliases: ['cable overhead tricep extension'],
  },
  { rawName: 'Cable Preacher Curl' },
  { rawName: 'Cable Shrugs', displayName: 'Cable Shrug' },
  { rawName: 'Barbell Lunge', aliases: ['bb lunge'] },
  { rawName: 'Barbell Hack Squat' },
  { rawName: 'Barbell Seated Calf Raise' },
  { rawName: 'Barbell Rear Delt Row' },
  { rawName: 'Box Squat', aliases: ['barbell box squat'] },
  { rawName: 'Smith Machine Bench Press', aliases: ['smith bench'] },
  { rawName: 'Smith Machine Squat', aliases: ['smith squat'] },
  { rawName: 'Smith Machine Incline Bench Press', aliases: ['smith incline bench'] },
  { rawName: 'Incline Cable Flye', displayName: 'Incline Cable Fly' },
  { rawName: 'Incline Cable Chest Press' },
  { rawName: 'V-Bar Pulldown', aliases: ['close grip v bar pulldown'] },
  {
    rawName: 'Underhand Cable Pulldowns',
    displayName: 'Underhand Lat Pulldown',
    aliases: ['reverse grip pulldown'],
  },
  { rawName: 'Dumbbell Squat', aliases: ['db squat'] },
  { rawName: 'Seated Dumbbell Press', aliases: ['seated db shoulder press'] },
  { rawName: 'Smith Machine Calf Raise', aliases: ['smith calf raise'] },
  { rawName: 'Standing Dumbbell Calf Raise' },
  { rawName: 'Weighted Pull Ups', displayName: 'Weighted Pull-Ups', aliases: ['weighted pullups'] },
  { rawName: 'Weighted Bench Dip', displayName: 'Weighted Bench Dips' },
];

const CURATED_BY_RAW = new Map(
  COMMON_EXERCISE_CURATION.map((entry) => [entry.rawName.toLowerCase(), entry]),
);

export function inferDefaultSetType(ex: RawExerciseRecord): ExerciseSetType {
  const lower = ex.name.toLowerCase();
  const cat = ex.category.toLowerCase();
  const eq = ex.equipment.toLowerCase();

  if (/\bassisted\b/i.test(lower)) return 'assisted';
  if (/^weighted\b/i.test(lower) && /\b(pull[\s-]?ups?|chin[\s-]?ups?|dip|dips)\b/i.test(lower)) {
    return 'bodyweight_weighted';
  }
  if (
    cat === 'cardio' &&
    /\b(running|jogging|walking|bicycling|recumbent|elliptical|rowing|skating|stairmaster|step mill|prowler)\b/i.test(
      lower,
    )
  ) {
    return 'distance_duration';
  }
  if (
    /\b(plank|side bridge|wall sit|isometric|static|hold|hang|farmer'?s walk|carry)\b/i.test(
      lower,
    ) ||
    lower === 'rope jumping'
  ) {
    return 'timed';
  }
  if (eq === 'body only') {
    return 'bodyweight';
  }
  return 'weighted';
}

function buildAutoAliases(name: string, eq: string, muscle: string): string[] {
  const aliases = new Set<string>();
  const lower = name.toLowerCase();

  if (lower.includes('dumbbell')) aliases.add(lower.replace(/\bdumbbell\b/g, 'db'));
  if (lower.includes('barbell')) aliases.add(lower.replace(/\bbarbell\b/g, 'bb'));
  if (lower.includes('e-z curl bar') || lower.includes('ez-bar')) {
    aliases.add(lower.replace(/ez-bar|e-z curl bar/g, 'ez bar'));
  }
  if (lower.includes('pullups')) aliases.add('pull up');
  if (lower.includes('pushups')) aliases.add('push up');
  if (lower.includes('chin-up')) aliases.add('chin up');
  if (lower.includes('romanian deadlift')) aliases.add('rdl');
  if (lower.includes('stiff-legged')) aliases.add('sldl');
  if (lower.includes('military press') || lower.includes('shoulder press')) aliases.add('ohp');
  if (lower.includes('bicep') || eq === 'dumbbell') {
    // subtle helper tokens for natural phrasing
    if (lower.includes('curl') && muscle === 'biceps') aliases.add('bicep curl');
  }
  return Array.from(aliases);
}

function cleanDisplayName(rawName: string): string {
  const curated = CURATED_BY_RAW.get(rawName.toLowerCase());
  if (curated?.displayName) return curated.displayName;
  return rawName
    .replace(/\s+-\s+(medium grip|close grip|wide grip|pronated grip|supinated grip)$/i, '')
    .replace(/\s+\(includes.*?\)/gi, '')
    .trim();
}

function computeVariantGroupKey(displayName: string, rawName: string): string {
  const base = (displayName || rawName)
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(
      /\b(with bands?|with chains?|powerlifting|to a bench|from deficit|medium grip|wide grip|close grip|one-arm|single-arm|alternate|alternating|seated|standing)\b/g,
      ' ',
    )
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

export function buildExerciseSearchIndex() {
  const inPath = path.resolve('data/exercises.json');
  const outPath = path.resolve('data/exercise-search-index.json');
  const reportPath = path.resolve('docs/EXERCISE_QUALITY_REPORT.md');

  const rawExercises = JSON.parse(fs.readFileSync(inPath, 'utf8')) as RawExerciseRecord[];
  const quarantined: Array<{ id: string; name: string; reason: string }> = [];
  const entries: CompactExerciseIndexEntry[] = [];

  for (const ex of rawExercises) {
    if (!ex.primary_muscle?.trim() || !ex.equipment?.trim()) {
      quarantined.push({
        id: ex.id,
        name: ex.name,
        reason: !ex.primary_muscle?.trim() ? 'missing_primary_muscle' : 'missing_equipment',
      });
      continue;
    }

    const catLower = ex.category.toLowerCase();
    const isStretchOrCardio: 0 | 1 = catLower === 'stretching' || catLower === 'cardio' ? 1 : 0;
    const curated = CURATED_BY_RAW.get(ex.name.toLowerCase());
    const displayName = cleanDisplayName(ex.name);
    const aliases = Array.from(
      new Set([
        ...(curated?.aliases ?? []),
        ...buildAutoAliases(ex.name, ex.equipment.toLowerCase(), ex.primary_muscle.toLowerCase()),
      ]),
    );
    const isCommon: 0 | 1 = curated ? 1 : 0;

    entries.push({
      id: ex.id,
      d: displayName,
      n: ex.name,
      al: aliases,
      pm: ex.primary_muscle.toLowerCase(),
      sm: (ex.secondary_muscles ?? []).map((m) => m.toLowerCase()),
      eq: ex.equipment.toLowerCase(),
      cat: catLower,
      st: inferDefaultSetType(ex),
      vg: computeVariantGroupKey(displayName, ex.name),
      cm: isCommon,
      sc: isStretchOrCardio,
    });
  }

  for (const authored of CALOPACE_AUTHORED_EXERCISES) {
    const catLower = authored.category.toLowerCase();
    const isStretchOrCardio: 0 | 1 = catLower === 'stretching' || catLower === 'cardio' ? 1 : 0;
    entries.push({
      id: authored.id,
      d: authored.displayName,
      n: authored.name,
      al: authored.aliases,
      pm: authored.primary_muscle.toLowerCase(),
      sm: authored.secondary_muscles.map((m) => m.toLowerCase()),
      eq: authored.equipment.toLowerCase(),
      cat: catLower,
      st: authored.defaultSetType,
      vg: computeVariantGroupKey(authored.displayName, authored.name),
      cm: 1,
      sc: isStretchOrCardio,
      tr: 1,
    });
  }

  fs.writeFileSync(outPath, JSON.stringify(entries), 'utf8');

  const commonCount = entries.filter((e) => e.cm === 1).length;
  const hiddenCount = entries.filter((e) => e.sc === 1).length;
  const strengthCount = entries.length - hiddenCount;
  const authoredCount = CALOPACE_AUTHORED_EXERCISES.length;
  const entryByRawLower = new Map(entries.map((e) => [e.n.toLowerCase(), e]));

  const reportLines = [
    '# Calopace Exercise Data Quality & Index Report',
    '',
    'Generated by `scripts/import/build-exercise-index.ts` from `data/exercises.json` (free-exercise-db, public domain) plus image-free Calopace authored staples.',
    '',
    '| Metric | Value |',
    '|---|---|',
    `| Total Raw Exercises (free-exercise-db) | ${rawExercises.length} |`,
    `| Calopace Authored Staples (No Images, NEEDS TRAINER REVIEW) | **${authoredCount}** |`,
    `| Total Valid Searchable Exercises | **${entries.length}** |`,
    `| Quarantined (Missing Muscle/Equipment) | **${quarantined.length}** |`,
    `| Common Tier Curated (\`cm = 1\`) | **${commonCount}** |`,
    `| Strength Default Searchable | **${strengthCount}** |`,
    `| Stretching / Cardio (Hidden Unless Asked) | **${hiddenCount}** |`,
    '',
  ];
  fs.writeFileSync(reportPath, reportLines.join('\n'), 'utf8');

  // Generate docs/EXERCISE_COVERAGE.md covering the ~167 flagship global gym & home movements
  const coveragePath = path.resolve('docs/EXERCISE_COVERAGE.md');
  const coverageLines: string[] = [
    `# Global Common Gym & Home Exercise Coverage (${COMMON_EXERCISE_CURATION.length + authoredCount} Staples)`,
    '',
    'Audits the most common strength, bodyweight, home-workout, and cardio movements worldwide against `data/exercises.json` (`free-exercise-db`) and image-free Calopace authored entries (`data/exercise-search-index.json`).',
    '',
    '## Summary',
    '',
    `- **Total Global Staples Tracked:** **${COMMON_EXERCISE_CURATION.length + authoredCount}**`,
    `- **Covered by Public-Domain Source (\`free-exercise-db\`):** **${COMMON_EXERCISE_CURATION.length}**`,
    `- **Missing in Source -> Added by Calopace (No Images, Flagged \`NEEDS TRAINER REVIEW\`):** **${authoredCount}**`,
    '',
    '## Missing Entries Added Without Images (`NEEDS TRAINER REVIEW`)',
    '',
    '| Display Name | Primary Muscle | Secondary Muscles | Equipment | Category | Default Set Type | Images | Review Flag |',
    '|---|---|---|---|---|---|---|---|',
    ...CALOPACE_AUTHORED_EXERCISES.map(
      (a) =>
        `| ${a.displayName} | ${a.primary_muscle} | ${a.secondary_muscles.join(', ') || '—'} | ${a.equipment} | ${a.category} | \`${a.defaultSetType}\` | None | \`NEEDS TRAINER REVIEW\` |`,
    ),
    '',
    '## Full Coverage Matrix',
    '',
    '| # | Global Exercise | Catalog Entry | Source | Primary Muscle | Equipment | Set Type | Status |',
    '|---|---|---|---|---|---|---|---|',
  ];

  let idxNum = 1;
  for (const curated of COMMON_EXERCISE_CURATION) {
    const matched = entryByRawLower.get(curated.rawName.toLowerCase());
    if (matched) {
      coverageLines.push(
        `| ${idxNum} | ${curated.displayName ?? curated.rawName} | ${matched.n} | free-exercise-db | ${matched.pm} | ${matched.eq} | \`${matched.st}\` | Exists |`,
      );
      idxNum += 1;
    }
  }
  for (const a of CALOPACE_AUTHORED_EXERCISES) {
    coverageLines.push(
      `| ${idxNum} | ${a.displayName} | ${a.name} | Calopace (No Images) | ${a.primary_muscle} | ${a.equipment} | \`${a.defaultSetType}\` | Added — **NEEDS TRAINER REVIEW** |`,
    );
    idxNum += 1;
  }
  coverageLines.push('');
  fs.writeFileSync(coveragePath, coverageLines.join('\n'), 'utf8');

  console.log(
    `✅ Built exercise search index: ${entries.length} valid (${commonCount} common, ${authoredCount} authored/no-image, ${hiddenCount} stretch/cardio, ${quarantined.length} quarantined) -> ${outPath}`,
  );
}

if (require.main === module) {
  buildExerciseSearchIndex();
}
