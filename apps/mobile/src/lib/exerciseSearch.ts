import exerciseIndexRaw from '../../../../data/exercise-search-index.json';
import exercisesDataRaw from '../../../../data/exercises.json';
import type { ExerciseCatalogItem } from './catalog';

export type ExerciseSetType =
  'weighted' | 'bodyweight' | 'bodyweight_weighted' | 'assisted' | 'timed' | 'distance_duration';

export interface IndexedExerciseEntry {
  id: string;
  d: string;
  n: string;
  al: string[];
  pm: string;
  sm: string[];
  eq: string;
  cat: string;
  st: ExerciseSetType;
  vg: string;
  cm: 0 | 1;
  sc: 0 | 1;
  tr?: 1;
}

export interface CuratedExerciseItem extends ExerciseCatalogItem {
  displayName: string;
  aliases: string[];
  defaultSetType: ExerciseSetType;
  variantGroupKey: string;
  commonTier: boolean;
  isStretchOrCardio: boolean;
  isCustom?: boolean;
  needsTrainerReview?: boolean;
}

export interface CollapsedExerciseGroup {
  variantGroupKey: string;
  primary: CuratedExerciseItem;
  variants: CuratedExerciseItem[];
  isCommonTier: boolean;
}

export interface ExerciseSearchOptions {
  muscle?: string;
  muscles?: ReadonlyArray<string>;
  equipment?: string;
  includeStretchAndCardio?: boolean;
  sessionType?: string;
  recentIds?: ReadonlySet<string>;
  frequentCounts?: ReadonlyMap<string, number>;
  tab?: 'all' | 'for_workout' | 'recent' | 'frequent';
  extraExercises?: ReadonlyArray<CuratedExerciseItem>;
}

const INDEX_ENTRIES = exerciseIndexRaw as IndexedExerciseEntry[];
const RAW_BY_ID = new Map<string, ExerciseCatalogItem>(
  (exercisesDataRaw as ExerciseCatalogItem[]).map((e) => [e.id, e]),
);

const CURATED_EXERCISES: CuratedExerciseItem[] = INDEX_ENTRIES.map((idx) => {
  const raw = RAW_BY_ID.get(idx.id);
  return {
    id: idx.id,
    external_id: raw?.external_id,
    name: raw?.name ?? idx.n,
    displayName: idx.d,
    aliases: idx.al,
    category: idx.cat,
    primary_muscle: idx.pm,
    secondary_muscles: idx.sm,
    equipment: idx.eq,
    level: raw?.level,
    mechanic: raw?.mechanic,
    force: raw?.force,
    instructions: raw?.instructions ?? [],
    images: raw?.images,
    defaultSetType: idx.st,
    variantGroupKey: idx.vg,
    commonTier: idx.cm === 1,
    isStretchOrCardio: idx.sc === 1,
    needsTrainerReview: idx.tr === 1,
  };
});

export const CURATED_EXERCISE_CATALOG: ReadonlyArray<CuratedExerciseItem> = CURATED_EXERCISES;

export function getCuratedExerciseById(
  id: string,
  extra?: ReadonlyArray<CuratedExerciseItem>,
): CuratedExerciseItem | undefined {
  return extra?.find((e) => e.id === id) ?? CURATED_EXERCISES.find((e) => e.id === id);
}

const STRETCH_OR_CARDIO_INTENT_RE =
  /\b(stretch|stretching|flexibility|mobility|warm[\s-]?up|foam\s*roll|yoga|cardio|run|running|jog|jogging|sprint|treadmill|bike|bicycling|cycle|cycling|spin|elliptical|rowing|erg|stair|stairmaster|step\s*mill|jump\s*rope|rope\s*jumping|skipping|walk|walking|swimming|swim|jumping\s*jacks?|star\s*jumps?|battle\s*ropes?|assault\s*bike|air\s*bike|echo\s*bike|burpees?)\b/i;

const SYNONYM_MAP: Record<string, string[]> = {
  rdl: ['romanian', 'deadlift'],
  ohp: ['overhead', 'press', 'military'],
  bp: ['bench', 'press'],
  db: ['dumbbell'],
  bb: ['barbell'],
  kb: ['kettlebell'],
  ez: ['ez-bar', 'e-z'],
  sldl: ['stiff-legged', 'deadlift'],
  bss: ['bulgarian', 'split', 'squat'],
  cgbp: ['close-grip', 'bench', 'press'],
  dl: ['deadlift'],
  bw: ['bodyweight', 'body'],
  pullup: ['pullups', 'pull-up'],
  pullups: ['pullup', 'pull-up'],
  pushup: ['pushups', 'push-up'],
  pushups: ['pushup', 'push-up'],
  chinup: ['chin-up'],
  chinups: ['chin-up'],
  pulldown: ['pulldowns', 'pull'],
  abs: ['abdominals', 'crunch', 'core'],
  core: ['abdominals', 'plank'],
  quads: ['quadriceps'],
  hams: ['hamstrings'],
  hamstring: ['hamstrings'],
  tris: ['triceps'],
  bis: ['biceps'],
  delts: ['shoulders'],
  back: ['lats', 'middle', 'row', 'pulldown'],
};

const WORKOUT_MUSCLE_MAP: Record<string, ReadonlySet<string>> = {
  push: new Set(['chest', 'shoulders', 'triceps']),
  pull: new Set(['lats', 'middle back', 'lower back', 'traps', 'biceps', 'forearms', 'shoulders']),
  legs: new Set(['quadriceps', 'hamstrings', 'glutes', 'calves', 'abductors', 'adductors']),
  upper: new Set(['chest', 'shoulders', 'lats', 'middle back', 'traps', 'biceps', 'triceps']),
  lower: new Set(['quadriceps', 'hamstrings', 'glutes', 'calves', 'abdominals']),
  'full body': new Set([
    'chest',
    'shoulders',
    'lats',
    'middle back',
    'lower back',
    'traps',
    'biceps',
    'triceps',
    'quadriceps',
    'hamstrings',
    'glutes',
    'calves',
    'abdominals',
  ]),
  chest: new Set(['chest']),
  back: new Set(['lats', 'middle back', 'lower back', 'traps']),
  shoulders: new Set(['shoulders']),
  arms: new Set(['biceps', 'triceps', 'forearms']),
  glutes: new Set(['glutes']),
  core: new Set(['abdominals']),
};

export function getDefaultMusclesForWorkout(sessionType?: string): string[] {
  const key = (sessionType ?? '')
    .toLowerCase()
    .replace(/\s*day$/i, '')
    .trim();
  if (key.includes('push')) return ['chest', 'shoulders', 'triceps'];
  if (key.includes('pull')) return ['back', 'biceps', 'shoulders'];
  if (key.includes('legs') || key === 'leg')
    return ['quadriceps', 'hamstrings', 'glutes', 'calves'];
  if (key.includes('upper')) return ['chest', 'shoulders', 'back', 'biceps', 'triceps'];
  if (key.includes('lower')) return ['quadriceps', 'hamstrings', 'glutes', 'calves'];
  if (key.includes('full body')) {
    return [
      'chest',
      'back',
      'shoulders',
      'quadriceps',
      'hamstrings',
      'glutes',
      'biceps',
      'triceps',
      'abdominals',
      'calves',
    ];
  }
  if (key.includes('chest')) return ['chest'];
  if (key.includes('back')) return ['back'];
  if (key.includes('shoulder')) return ['shoulders'];
  if (key.includes('arm')) return ['biceps', 'triceps'];
  if (key.includes('glute')) return ['glutes'];
  if (key.includes('core') || key.includes('abs')) return ['abdominals'];
  return [];
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[-/']/g, ' ')
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
}

const MUSCLE_QUERY_TARGETS: Record<string, ReadonlySet<string>> = {
  back: new Set(['lats', 'middle back', 'lower back', 'traps']),
  lats: new Set(['lats']),
  chest: new Set(['chest']),
  pecs: new Set(['chest']),
  legs: new Set(['quadriceps', 'hamstrings', 'glutes', 'calves']),
  quads: new Set(['quadriceps']),
  quadriceps: new Set(['quadriceps']),
  hams: new Set(['hamstrings']),
  hamstrings: new Set(['hamstrings']),
  glutes: new Set(['glutes']),
  calves: new Set(['calves']),
  shoulders: new Set(['shoulders']),
  delts: new Set(['shoulders']),
  biceps: new Set(['biceps']),
  bis: new Set(['biceps']),
  triceps: new Set(['triceps']),
  tris: new Set(['triceps']),
  abs: new Set(['abdominals']),
  core: new Set(['abdominals']),
  forearms: new Set(['forearms']),
  traps: new Set(['traps']),
};

function damerauLevenshteinAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    // Adjacent transposition swap (e.g. "deadlfit" <-> "deadlift") counts as 1 edit
    if (i + 1 < a.length && j + 1 < b.length && a[i] === b[j + 1] && a[i + 1] === b[j]) {
      i += 2;
      j += 2;
      continue;
    }
    if (a.length > b.length) i += 1;
    else if (b.length > a.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }
  if (i < a.length || j < b.length) edits += 1;
  return edits <= 1;
}

interface SearchDoc {
  item: CuratedExerciseItem;
  displayLower: string;
  rawLower: string;
  aliasesLower: string[];
  tokens: Set<string>;
  tokenList: string[];
}

const DOCS: SearchDoc[] = CURATED_EXERCISES.map((item) => {
  const displayLower = item.displayName.toLowerCase();
  const rawLower = item.name.toLowerCase();
  const aliasesLower = item.aliases.map((a) => a.toLowerCase());
  const tokenList = Array.from(
    new Set([
      ...tokenize(displayLower),
      ...tokenize(rawLower),
      ...aliasesLower.flatMap(tokenize),
      ...tokenize(item.primary_muscle),
      ...tokenize(item.equipment),
    ]),
  );
  return {
    item,
    displayLower,
    rawLower,
    aliasesLower,
    tokens: new Set(tokenList),
    tokenList,
  };
});

function docFromItem(item: CuratedExerciseItem): SearchDoc {
  const displayLower = item.displayName.toLowerCase();
  const rawLower = item.name.toLowerCase();
  const aliasesLower = item.aliases.map((a) => a.toLowerCase());
  const tokenList = Array.from(
    new Set([
      ...tokenize(displayLower),
      ...tokenize(rawLower),
      ...aliasesLower.flatMap(tokenize),
      ...tokenize(item.primary_muscle),
      ...tokenize(item.equipment),
    ]),
  );
  return {
    item,
    displayLower,
    rawLower,
    aliasesLower,
    tokens: new Set(tokenList),
    tokenList,
  };
}

export function searchCuratedExercises(
  rawQuery: string,
  options: ExerciseSearchOptions = {},
): {
  items: CuratedExerciseItem[];
  collapsedGroups: CollapsedExerciseGroup[];
  commonItems: CuratedExerciseItem[];
  moreItems: CuratedExerciseItem[];
  elapsedMs: number;
} {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const trimmed = rawQuery.trim().toLowerCase();
  const allowStretchCardio =
    Boolean(options.includeStretchAndCardio) ||
    (trimmed.length > 0 && STRETCH_OR_CARDIO_INTENT_RE.test(trimmed));

  const muscleFilter = (options.muscle ?? 'all').toLowerCase();
  const eqFilter = (options.equipment ?? 'all').toLowerCase();
  const sessionKey = (options.sessionType ?? '')
    .toLowerCase()
    .replace(/\s*day$/i, '')
    .trim();
  const sessionMuscles = WORKOUT_MUSCLE_MAP[sessionKey];

  const allDocs =
    options.extraExercises && options.extraExercises.length > 0
      ? [...options.extraExercises.map(docFromItem), ...DOCS]
      : DOCS;

  const qTokens = tokenize(trimmed);
  const expandedGroups = qTokens.map((tok) => {
    const syns = SYNONYM_MAP[tok];
    return syns ? [tok, ...syns] : [tok];
  });

  const scored: Array<{ item: CuratedExerciseItem; score: number }> = [];

  for (const doc of allDocs) {
    const ex = doc.item;

    // Hide stretching and cardio from default strength searches unless explicitly requested
    if (!allowStretchCardio && ex.isStretchOrCardio) continue;

    if (eqFilter !== 'all' && ex.equipment.toLowerCase() !== eqFilter) continue;

    const musclesFilter = (options.muscles ?? [])
      .map((m) => m.toLowerCase())
      .filter((m) => m !== 'all');
    if (musclesFilter.length > 0) {
      const pm = ex.primary_muscle.toLowerCase();
      const sm = ex.secondary_muscles.map((m) => m.toLowerCase());
      const matchesAny = musclesFilter.some((mf) => {
        if (mf === 'back') {
          return (
            ['lats', 'middle back', 'lower back', 'traps'].includes(pm) ||
            sm.some((m) => ['lats', 'middle back', 'lower back'].includes(m))
          );
        }
        if (mf === 'arms') return ['biceps', 'triceps', 'forearms'].includes(pm);
        return pm === mf || sm.includes(mf);
      });
      if (!matchesAny) continue;
    } else if (muscleFilter !== 'all') {
      const pm = ex.primary_muscle.toLowerCase();
      const sm = ex.secondary_muscles.map((m) => m.toLowerCase());
      if (muscleFilter === 'back') {
        if (
          !['lats', 'middle back', 'lower back', 'traps'].includes(pm) &&
          !sm.some((m) => ['lats', 'middle back', 'lower back'].includes(m))
        ) {
          continue;
        }
      } else if (muscleFilter === 'arms') {
        if (!['biceps', 'triceps', 'forearms'].includes(pm)) continue;
      } else if (pm !== muscleFilter && !sm.includes(muscleFilter)) {
        continue;
      }
    }

    if (options.tab === 'recent' && options.recentIds && !options.recentIds.has(ex.id)) continue;
    if (
      options.tab === 'frequent' &&
      (!options.frequentCounts || !options.frequentCounts.get(ex.id))
    )
      continue;
    if (options.tab === 'for_workout' && sessionMuscles) {
      if (!sessionMuscles.has(ex.primary_muscle.toLowerCase())) continue;
    }

    let score = 0;

    if (trimmed.length === 0) {
      score += ex.isCustom ? 500 : 0;
      if (options.recentIds?.has(ex.id)) score += 450;
      score += (options.frequentCounts?.get(ex.id) ?? 0) * 120;
      score += ex.commonTier ? 250 : 0;
      if (sessionMuscles && sessionMuscles.has(ex.primary_muscle.toLowerCase())) score += 90;
      scored.push({ item: ex, score });
      continue;
    }

    // Match query tokens
    let allTokensMatched = true;
    let matchedCount = 0;
    let exactTokenHits = 0;

    for (const group of expandedGroups) {
      let hit = false;
      for (const variantTok of group) {
        if (doc.tokens.has(variantTok)) {
          hit = true;
          exactTokenHits += 1;
          break;
        }
        if (doc.tokenList.some((dt) => dt.startsWith(variantTok) || variantTok.startsWith(dt))) {
          hit = true;
          break;
        }
        if (
          variantTok.length >= 4 &&
          doc.tokenList.some((dt) => damerauLevenshteinAtMostOne(variantTok, dt))
        ) {
          hit = true;
          break;
        }
      }
      if (hit) matchedCount += 1;
      else allTokensMatched = false;
    }

    if (matchedCount === 0) continue;

    if (
      doc.displayLower === trimmed ||
      doc.aliasesLower.includes(trimmed) ||
      doc.rawLower === trimmed
    ) {
      score += 1200;
    } else if (
      doc.displayLower.startsWith(trimmed) ||
      doc.aliasesLower.some((a) => a.startsWith(trimmed))
    ) {
      score += 800;
    } else if (
      doc.displayLower.includes(trimmed) ||
      doc.aliasesLower.some((a) => a.includes(trimmed))
    ) {
      score += 500;
    }

    if (allTokensMatched) score += 600;
    const targetMuscleSet = MUSCLE_QUERY_TARGETS[trimmed];
    if (targetMuscleSet) {
      const pmLower = ex.primary_muscle.toLowerCase();
      if (trimmed === 'back') {
        if (pmLower === 'lats' || pmLower === 'middle back') {
          score += 1200;
        } else if (targetMuscleSet.has(pmLower)) {
          score += 250;
        } else {
          score -= 400;
        }
      } else if (targetMuscleSet.has(pmLower)) {
        score += 850;
      } else {
        score -= 400;
      }
    }
    score += matchedCount * 90 + exactTokenHits * 45;
    if (ex.commonTier) score += 220;
    if (ex.isCustom) score += 150;
    if (options.recentIds?.has(ex.id)) score += 80;
    score += (options.frequentCounts?.get(ex.id) ?? 0) * 15;
    if (sessionMuscles && sessionMuscles.has(ex.primary_muscle.toLowerCase())) score += 45;
    if (allowStretchCardio && ex.isStretchOrCardio) score += 60;

    scored.push({ item: ex, score });
  }

  scored.sort((a, b) => b.score - a.score || a.item.displayName.localeCompare(b.item.displayName));

  // Collapse near-duplicate variants
  const groupMap = new Map<string, CollapsedExerciseGroup>();
  for (const { item } of scored) {
    const existing = groupMap.get(item.variantGroupKey);
    if (!existing) {
      groupMap.set(item.variantGroupKey, {
        variantGroupKey: item.variantGroupKey,
        primary: item,
        variants: [item],
        isCommonTier: item.commonTier,
      });
    } else {
      existing.variants.push(item);
      if (item.commonTier) existing.isCommonTier = true;
    }
  }

  const collapsedGroups = Array.from(groupMap.values());
  const items = scored.map((s) => s.item);
  const commonItems = items.filter((e) => e.commonTier);
  const moreItems = items.filter((e) => !e.commonTier);

  const elapsedMs =
    Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 100) /
    100;

  return {
    items,
    collapsedGroups,
    commonItems,
    moreItems,
    elapsedMs,
  };
}
