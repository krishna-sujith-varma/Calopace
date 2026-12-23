/**
 * Idempotent importer for free-exercise-db (Public Domain / The Unlicense).
 * Keeps image references strictly as remote CDN URLs (zero local image bloat).
 *
 * Usage: pnpm exec tsx scripts/import/import-exercises.ts
 */
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const IMAGE_BASE_URL = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';

interface RawFreeExercise {
  id: string;
  name: string;
  force?: string | null;
  level?: string | null;
  mechanic?: string | null;
  equipment?: string | null;
  primaryMuscles?: string[];
  secondaryMuscles?: string[];
  instructions?: string[];
  category?: string;
  images?: string[];
}

export interface ImportedExercise {
  id: string;
  external_id: string;
  name: string;
  category: string;
  primary_muscle: string;
  secondary_muscles: string[];
  equipment: string;
  level: string;
  mechanic: string;
  force: string;
  instructions: string[];
  images: string[];
}

// Preserve stable UUIDs for canonical core exercises used in existing plans/tests
const CANONICAL_UUID_BY_NAME: Record<string, string> = {
  'Barbell Bench Press - Medium Grip': 'e0000001-0000-0000-0000-000000000001',
  'Dumbbell Bench Press': 'e0000001-0000-0000-0000-000000000002',
  'Incline Dumbbell Press': 'e0000001-0000-0000-0000-000000000003',
  'Barbell Full Squat': 'e0000001-0000-0000-0000-000000000004',
  'Barbell Deadlift': 'e0000001-0000-0000-0000-000000000005',
  'Romanian Deadlift': 'e0000001-0000-0000-0000-000000000006',
  'Standing Military Press': 'e0000001-0000-0000-0000-000000000007',
  'Side Lateral Raise': 'e0000001-0000-0000-0000-000000000008',
  Pullups: 'e0000001-0000-0000-0000-000000000009',
  'Bent Over Barbell Row': 'e0000001-0000-0000-0000-000000000010',
  'Wide-Grip Lat Pulldown': 'e0000001-0000-0000-0000-000000000011',
  'Dumbbell Bicep Curl': 'e0000001-0000-0000-0000-000000000012',
  'Triceps Pushdown - Rope Attachment': 'e0000001-0000-0000-0000-000000000013',
  'Leg Press': 'e0000001-0000-0000-0000-000000000014',
  'Seated Cable Rows': 'e0000001-0000-0000-0000-000000000015',
  Plank: 'e0000001-0000-0000-0000-000000000016',
};

function deterministicExerciseUuid(externalId: string, name: string): string {
  if (CANONICAL_UUID_BY_NAME[name]) {
    return CANONICAL_UUID_BY_NAME[name];
  }
  const hash = crypto.createHash('sha256').update(`free-exercise-db:${externalId}`).digest('hex');
  return `e000${hash.slice(0, 4)}-${hash.slice(4, 8)}-4${hash.slice(9, 12)}-8${hash.slice(13, 16)}-${hash.slice(16, 28)}`;
}

export function runExerciseImport(
  inputPath: string = path.join(os.tmpdir(), 'calopace-import', 'free-exercise-db.json'),
  outPath: string = path.resolve('data/exercises.json'),
) {
  const raw = JSON.parse(fs.readFileSync(inputPath, 'utf8')) as RawFreeExercise[];
  const seenExternalIds = new Set<string>();
  const seenIds = new Set<string>();
  const imported: ImportedExercise[] = [];

  for (const item of raw) {
    if (!item.id || !item.name) continue;
    if (seenExternalIds.has(item.id)) continue;
    seenExternalIds.add(item.id);

    const id = deterministicExerciseUuid(item.id, item.name);
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    imported.push({
      id,
      external_id: item.id,
      name: item.name.trim(),
      category: (item.category ?? 'strength').toLowerCase(),
      primary_muscle: (item.primaryMuscles?.[0] ?? 'other').toLowerCase(),
      secondary_muscles: (item.secondaryMuscles ?? []).map((m) => m.toLowerCase()),
      equipment: (item.equipment ?? 'body only').toLowerCase(),
      level: (item.level ?? 'beginner').toLowerCase(),
      mechanic: (item.mechanic ?? 'compound').toLowerCase(),
      force: (item.force ?? 'push').toLowerCase(),
      instructions: item.instructions ?? [],
      images: (item.images ?? []).map((img) =>
        img.startsWith('http') ? img : `${IMAGE_BASE_URL}${img.replace(/^\//, '')}`,
      ),
    });
  }

  imported.sort((a, b) => a.name.localeCompare(b.name));
  fs.writeFileSync(outPath, JSON.stringify(imported), 'utf8');
  const stats = {
    totalImported: imported.length,
    categories: [...new Set(imported.map((e) => e.category))],
    equipments: [...new Set(imported.map((e) => e.equipment))],
    muscles: [...new Set(imported.map((e) => e.primary_muscle))],
    fileBytes: fs.statSync(outPath).size,
  };
  console.log('✅ Imported free-exercise-db cleanly:', stats);
  return stats;
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('import-exercises.ts')
) {
  runExerciseImport();
}
