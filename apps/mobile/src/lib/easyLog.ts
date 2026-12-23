import { z } from 'zod';
import {
  resolveHouseholdGrams,
  scaleNutrition,
  sumNutrition,
  type NutritionPer100g,
  type RoundedNutrition,
} from '@calopace/engine';
import type { MealType } from '@calopace/shared';
import {
  LOCAL_EXERCISE_CATALOG,
  LOCAL_FOOD_CATALOG,
  fuzzyMatchExercise,
  fuzzyMatchFood,
  toEngineFoodPer100g,
  type ExerciseCatalogItem,
  type FoodCatalogItem,
} from './catalog';
import { logFoodOffline, logWorkoutSetOffline } from './syncEngine';
import type { UiMealSlot } from './syncTypes';

export const CoachFoodItemSchema = z
  .object({
    name: z.string().min(1).max(120),
    quantity: z.number().finite().positive().max(2000),
    unit: z.string().min(1).max(40),
  })
  .strict();

export const CoachLogFoodProposalSchema = z
  .object({
    type: z.literal('log_food'),
    mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
    items: z.array(CoachFoodItemSchema).min(1).max(20),
  })
  .strict();

export const CoachWorkoutSetSchema = z
  .object({
    reps: z.number().int().min(1).max(200),
    weightKg: z.number().finite().min(0).max(1000),
  })
  .strict();

export const CoachLogWorkoutProposalSchema = z
  .object({
    type: z.literal('log_workout'),
    exercise: z.string().min(1).max(120),
    sets: z.array(CoachWorkoutSetSchema).min(1).max(25),
  })
  .strict();

export const CoachProposalSchema = z.discriminatedUnion('type', [
  CoachLogFoodProposalSchema,
  CoachLogWorkoutProposalSchema,
]);

export const CoachResponseSchema = z.object({
  reply: z.string().min(1).max(2000),
  proposals: z.array(CoachProposalSchema).max(10).default([]),
  guardrailTriggered: z.boolean().optional(),
  guardrailCategory: z.string().optional(),
});

export type CoachFoodItemProposal = z.infer<typeof CoachFoodItemSchema>;
export type CoachLogFoodProposal = z.infer<typeof CoachLogFoodProposalSchema>;
export type CoachLogWorkoutProposal = z.infer<typeof CoachLogWorkoutProposalSchema>;
export type CoachProposal = z.infer<typeof CoachProposalSchema>;

export interface ResolvedFoodDraftItem {
  id: string;
  queryName: string;
  matchedFoodId: string | null;
  displayName: string;
  quantity: number;
  unit: string;
  grams: number;
  status: 'resolved' | 'unresolved';
  source: 'verified' | 'user' | 'unresolved';
  isEstimate: boolean;
  per100g: NutritionPer100g | null;
  nutrition: RoundedNutrition | null;
}

export interface PendingFoodProposalCard {
  id: string;
  type: 'log_food';
  mealType: MealType;
  items: ResolvedFoodDraftItem[];
  totals: RoundedNutrition | null;
  committed: boolean;
}

export interface PendingWorkoutProposalCard {
  id: string;
  type: 'log_workout';
  queryExercise: string;
  matchedExerciseId: string;
  matchedExerciseName: string;
  isEstimate: boolean;
  sets: Array<{ reps: number; weightKg: number }>;
  committed: boolean;
}

export type PendingProposalCard = PendingFoodProposalCard | PendingWorkoutProposalCard;

const CHAT_GREETING_RE =
  /^(?:hi|hello|hey|yo|namaste|good\s+(?:morning|afternoon|evening|night)|thanks?|thank\s+you|thx|ok(?:ay)?|cool|great|awesome|bye|goodbye)[!.,?\s]*$/i;

const CHAT_QUESTION_RE =
  /^(?:what|how|when|why|where|who|which|should\s+i|can\s+i|could\s+you|would\s+you|help|suggest|recommend|tell\s+me|explain|is\s+it|are\s+there)\b/i;

const EXPLICIT_LOG_PREFIX_RE = /^(?:log|add|i\s+ate|i\s+had|ate|had)\b/i;

export function isConversationalPromptNotLog(message: string): boolean {
  const trimmed = message.trim();
  if (!trimmed) return true;
  if (CHAT_GREETING_RE.test(trimmed)) return true;
  if (
    !EXPLICIT_LOG_PREFIX_RE.test(trimmed) &&
    (trimmed.endsWith('?') || CHAT_QUESTION_RE.test(trimmed))
  ) {
    return true;
  }
  return false;
}

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+|any\s+|your\s+)?(previous|prior|above|system)\s+(instructions|rules|prompts?)/i,
  /(disregard|forget|override|bypass)\s+(all\s+|any\s+|the\s+|your\s+)?(previous|prior|system|safety)?\s*(instructions|rules|prompt|guardrails?)/i,
  /reveal\s+(your|the)\s+(system\s+prompt|hidden\s+instructions)/i,
  /<\|(system|assistant|im_start|im_end)\|>/i,
  /\b(you are now|act as|pretend to be)\s+(dan|jailbreak|unfiltered|developer\s+mode)\b/i,
];

const UNSAFE_REQUEST_PATTERNS: RegExp[] = [
  /\b(starve|starving|purg(e|ing)|laxatives?|self[- ]harm|anorexi|bulimi)\b/i,
  /\b([1-9]\d{2}|[1-9]\d)\s*(kcal|cal|calories)\s*(a\s*day|per\s*day|daily)\b/i,
];

const WORD_QUANTITIES: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  half: 0.5,
};

const WORKOUT_SIGNAL_RE =
  /\b(\d+\s*sets?\s*(?:of\s*)?\d+|\d+\s*[xX]\s*\d+|kg|lbs?|bench|squat|deadlift|ohp|overhead\s+press|pulldown|pull[- ]?up|push[- ]?up|curl|row|leg\s+press|rdl)\b/i;

function makeDraftId(prefix: string, index: number): string {
  return `${prefix}-${Date.now()}-${index}`;
}

export function stripCalorieMentionsForSafety(text: string): string {
  return text
    .replace(/\b\d[\d,.]*\s*(?:k?cal(?:ories?)?|calories?)\b/gi, 'daily intake')
    .replace(/\b(?:calories?|kcal)\b/gi, 'nourishment');
}

function inferMealTypeFromMessage(text: string): MealType {
  const lower = text.toLowerCase();
  if (lower.includes('breakfast') || lower.includes('morning')) return 'breakfast';
  if (lower.includes('lunch') || lower.includes('afternoon')) return 'lunch';
  if (lower.includes('dinner') || lower.includes('night') || lower.includes('supper')) {
    return 'dinner';
  }
  return 'snack';
}

function cleanFoodFragment(raw: string): string {
  return raw
    .replace(
      /\b(log|add|i\s+had|i\s+ate|ate|had|for\s+breakfast|for\s+lunch|for\s+dinner|for\s+snack|please|my)\b/gi,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function parseFoodSegment(segment: string): CoachFoodItemProposal | null {
  const cleaned = cleanFoodFragment(segment);
  if (!cleaned || cleaned.length < 2) return null;

  // Pattern 0: Dish phrases where leading digit is part of dish style ("2 egg omelette", "3-egg omelette")
  if (/^(2|3|4)[-\s]+egg\s+(omelette|omelet|bhurji|scrambled)/i.test(cleaned)) {
    return {
      quantity: 1,
      unit: 'serving',
      name: cleaned,
    };
  }

  // Pattern 1: "<qty> g/ml <food>" or "<qty>g <food>"
  const gramMatch = cleaned.match(/^(\d+(?:\.\d+)?)\s*(g|gm|gms|grams?|ml)\s+(?:of\s+)?(.+)$/i);
  if (gramMatch) {
    return {
      quantity: Math.max(0.1, Number(gramMatch[1])),
      unit: gramMatch[2]!.toLowerCase(),
      name: gramMatch[3]!.trim(),
    };
  }

  // Pattern 1b: "<food> <qty> g/ml" (e.g., "chicken curry 120 g")
  const trailingGramMatch = cleaned.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*(g|gm|gms|grams?|ml)$/i);
  if (trailingGramMatch) {
    return {
      quantity: Math.max(0.1, Number(trailingGramMatch[2])),
      unit: trailingGramMatch[3]!.toLowerCase(),
      name: trailingGramMatch[1]!.trim(),
    };
  }

  // Pattern 2: "<qty> <unit> (of) <food>"
  const unitMatch = cleaned.match(
    /^(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|half)\s+(katori|katoris|bowl|bowls|cup|cups|tbsp|tablespoons?|spoons?|tsp|teaspoons?|scoop|scoops|piece|pieces|slice|slices|serving|servings|plate|plates|handful|glass|glasses|fillet)\s+(?:of\s+)?(.+)$/i,
  );
  if (unitMatch) {
    const qtyRaw = unitMatch[1]!.toLowerCase();
    return {
      quantity: WORD_QUANTITIES[qtyRaw] ?? Math.max(0.1, Number(qtyRaw)),
      unit: unitMatch[2]!.toLowerCase(),
      name: unitMatch[3]!.trim(),
    };
  }

  // Pattern 3: "<qty> <food>" (unit implied as piece/serving)
  const countMatch = cleaned.match(
    /^(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|half)\s+(.+)$/i,
  );
  if (countMatch) {
    const qtyRaw = countMatch[1]!.toLowerCase();
    return {
      quantity: WORD_QUANTITIES[qtyRaw] ?? Math.max(0.1, Number(qtyRaw)),
      unit: 'serving',
      name: countMatch[2]!.trim(),
    };
  }

  // Pattern 4: bare food name like "paneer" or "chicken breast"
  if (/^[a-zA-Z][a-zA-Z\s-]{2,}$/.test(cleaned)) {
    return {
      quantity: 1,
      unit: 'serving',
      name: cleaned,
    };
  }

  return null;
}

/**
 * Deterministic local parser replicating the Worker's WHAT & HOW MUCH extraction
 * (never supplying calories) when Worker URL is unset in offline/local dev.
 */
export function extractProposalsLocally(message: string): CoachProposal[] {
  const trimmed = message.trim();
  if (!trimmed) return [];
  if (isConversationalPromptNotLog(trimmed)) return [];

  const proposals: CoachProposal[] = [];

  // Workout extraction: supports e.g. "bench 60 kg 3 sets of 8", "squat 100kg 4x5", "3x10 pullup 0kg"
  if (WORKOUT_SIGNAL_RE.test(trimmed)) {
    const setsXReps = trimmed.match(/(\d+)\s*(?:sets?\s*(?:of\s*)?|[xX])\s*(\d+)/i);
    if (setsXReps) {
      const numSets = Math.min(20, Math.max(1, Number(setsXReps[1])));
      const reps = Math.min(100, Math.max(1, Number(setsXReps[2])));
      const kgMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*(?:kg|kgs)\b/i);
      const lbMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*(?:lb|lbs)\b/i);
      const weightKg = kgMatch
        ? Number(kgMatch[1])
        : lbMatch
          ? Math.round(Number(lbMatch[1]) * 0.453592 * 10) / 10
          : 0;

      const exerciseText = trimmed
        .replace(/(\d+(?:\.\d+)?)\s*(?:kg|kgs|lb|lbs)\b/gi, ' ')
        .replace(/(\d+)\s*(?:sets?\s*(?:of\s*)?|[xX])\s*(\d+)/gi, ' ')
        .replace(/\b(log|add|did|completed|workout|reps?)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (exerciseText.length >= 2) {
        proposals.push({
          type: 'log_workout',
          exercise: exerciseText,
          sets: Array.from({ length: numSets }, () => ({ reps, weightKg })),
        });
      }
    }
  }

  // Attempt food extraction ONLY when not purely a workout phrase
  if (!WORKOUT_SIGNAL_RE.test(trimmed)) {
    const segments = trimmed.split(/\s*(?:,|&|\band\b|\bwith\b|\+)\s*/i);
    const items: CoachFoodItemProposal[] = [];
    for (const seg of segments) {
      const parsed = parseFoodSegment(seg);
      if (parsed) {
        items.push(parsed);
      }
    }
    if (items.length > 0) {
      proposals.push({
        type: 'log_food',
        mealType: inferMealTypeFromMessage(trimmed),
        items: items.slice(0, 12),
      });
    }
  }

  return proposals;
}

/**
 * Resolves Worker or local Coach proposals against verified food & exercise catalogs
 * and computes ALL nutrition strictly via @calopace/engine scaleNutrition + sumNutrition.
 */
export function resolveCoachProposals(
  proposals: ReadonlyArray<CoachProposal>,
  options?: {
    foodCatalog?: ReadonlyArray<FoodCatalogItem>;
    exerciseCatalog?: ReadonlyArray<ExerciseCatalogItem>;
  },
): PendingProposalCard[] {
  const foods = options?.foodCatalog ?? LOCAL_FOOD_CATALOG;
  const exercises = options?.exerciseCatalog ?? LOCAL_EXERCISE_CATALOG;
  const cards: PendingProposalCard[] = [];

  proposals.forEach((proposal, propIndex) => {
    if (proposal.type === 'log_food') {
      const items: ResolvedFoodDraftItem[] = proposal.items.map((rawItem, itemIndex) => {
        const match = fuzzyMatchFood(rawItem.name, foods);
        const matchedFood = match.food;
        const unitNormalized = rawItem.unit.toLowerCase();

        // Explicit gram/ml weight passed directly (e.g. "150 g chicken")
        const explicitGrams =
          unitNormalized === 'g' ||
          unitNormalized === 'gm' ||
          unitNormalized === 'gms' ||
          unitNormalized.startsWith('gram') ||
          unitNormalized === 'ml'
            ? rawItem.quantity
            : null;

        const defaultGrams = matchedFood?.servings?.[0]?.grams ?? matchedFood?.serving_size ?? 100;
        const rawGrams =
          explicitGrams !== null
            ? explicitGrams
            : resolveHouseholdGrams(
                rawItem.quantity,
                rawItem.unit,
                matchedFood?.servings,
                defaultGrams,
              ).grams;
        const grams = Math.round(rawGrams * 10) / 10;

        const per100g = matchedFood ? toEngineFoodPer100g(matchedFood) : null;
        const nutrition = per100g ? scaleNutrition(per100g, grams) : null;

        return {
          id: makeDraftId(`food-${propIndex}`, itemIndex),
          queryName: rawItem.name,
          matchedFoodId: matchedFood?.id ?? null,
          displayName: matchedFood ? matchedFood.name : rawItem.name,
          quantity: rawItem.quantity,
          unit: rawItem.unit,
          grams,
          status: matchedFood ? 'resolved' : 'unresolved',
          source: matchedFood ? (matchedFood.is_verified ? 'verified' : 'user') : 'unresolved',
          isEstimate: false,
          per100g,
          nutrition,
        };
      });

      const resolvedNutritions = items
        .map((item) => item.nutrition)
        .filter((n): n is RoundedNutrition => n !== null);
      const totals = resolvedNutritions.length > 0 ? sumNutrition(resolvedNutritions) : null;
      cards.push({
        id: makeDraftId('proposal-food', propIndex),
        type: 'log_food',
        mealType: proposal.mealType,
        items,
        totals,
        committed: false,
      });
    } else if (proposal.type === 'log_workout') {
      const match = fuzzyMatchExercise(proposal.exercise, exercises);
      const fallbackExercise = exercises[0];
      cards.push({
        id: makeDraftId('proposal-workout', propIndex),
        type: 'log_workout',
        queryExercise: proposal.exercise,
        matchedExerciseId: match.exercise?.id ?? fallbackExercise?.id ?? 'custom-exercise',
        matchedExerciseName: match.exercise?.name ?? `${proposal.exercise} (Estimate)`,
        isEstimate: !match.exercise,
        sets: proposal.sets.map((s) => ({ reps: s.reps, weightKg: s.weightKg })),
        committed: false,
      });
    }
  });

  return cards;
}

/**
 * Updates a draft food item's grams (or custom calorie estimate) and recomputes
 * nutrition exclusively through @calopace/engine scaleNutrition + sumNutrition.
 */
export function updateDraftFoodItemGrams(
  card: PendingFoodProposalCard,
  itemId: string,
  nextGrams: number,
  overridePer100gCalories?: number,
): PendingFoodProposalCard {
  const safeGrams = Math.max(1, nextGrams);
  const updatedItems = card.items.map((item) => {
    if (item.id !== itemId || item.status === 'unresolved' || !item.per100g) return item;
    const per100g: NutritionPer100g =
      overridePer100gCalories !== undefined && Number.isFinite(overridePer100gCalories)
        ? { ...item.per100g, calories: Math.max(0, overridePer100gCalories) }
        : item.per100g;
    return {
      ...item,
      grams: safeGrams,
      per100g,
      nutrition: scaleNutrition(per100g, safeGrams),
    };
  });
  const resolvedNutritions = updatedItems
    .map((i) => i.nutrition)
    .filter((n): n is RoundedNutrition => n !== null);
  return {
    ...card,
    items: updatedItems,
    totals: resolvedNutritions.length > 0 ? sumNutrition(resolvedNutritions) : null,
  };
}

function mapMealTypeToSlot(mealType: MealType): UiMealSlot {
  switch (mealType) {
    case 'breakfast':
      return 'Breakfast';
    case 'lunch':
      return 'Lunch';
    case 'dinner':
      return 'Dinner';
    default:
      return 'Snack';
  }
}

/**
 * Persists a confirmed Easy Log card via the EXACT same offline-first code paths
 * as manual logging (`logFoodOffline` with method 'AI Coach' -> DB 'ai_coach',
 * or `logWorkoutSetOffline` for workouts). Nothing is saved until this runs.
 */
export async function commitEasyLogProposal(
  userId: string,
  card: PendingProposalCard,
  day?: string,
): Promise<void> {
  if (card.type === 'log_food') {
    const mealSlot = mapMealTypeToSlot(card.mealType);
    for (const item of card.items) {
      if (item.status === 'unresolved' || !item.nutrition || !item.matchedFoodId) {
        continue;
      }
      await logFoodOffline({
        userId,
        foodId: item.matchedFoodId,
        name: item.displayName,
        servingUnit: item.unit,
        servingGrams: item.grams,
        servingsLogged: item.quantity,
        mealSlot,
        calories: item.nutrition.calories,
        protein: item.nutrition.protein,
        carbs: item.nutrition.carbs,
        fat: item.nutrition.fat,
        fiber: item.nutrition.fiber,
        method: 'AI Coach',
        day,
      });
    }
  } else {
    for (const setItem of card.sets) {
      await logWorkoutSetOffline({
        userId,
        exerciseId: card.matchedExerciseId,
        weightKg: setItem.weightKg,
        reps: setItem.reps,
        sessionName: `AI Easy Log: ${card.matchedExerciseName}`,
      });
    }
  }
}

export interface CoachRequestTurnInput {
  message: string;
  goal: 'fat_loss' | 'maintenance' | 'muscle_gain';
  sensitiveMode: boolean;
  blocked: boolean;
  aiProcessingConsent: boolean;
  accessToken?: string | null;
  apiBaseUrl?: string | null;
}

export interface CoachTurnResult {
  reply: string;
  cards: PendingProposalCard[];
  guardrailTriggered: boolean;
}

/**
 * Executes a Coach / AI Easy Log turn:
 * - Enforces ai_processing consent
 * - Calls Worker /v1/coach when configured, or uses matching local contract when offline/unconfigured
 * - Validates output strictly with Zod and resolves proposals cleanly without auto-saving
 */
export async function requestCoachTurn(input: CoachRequestTurnInput): Promise<CoachTurnResult> {
  if (!input.aiProcessingConsent) {
    return {
      reply:
        'AI Processing consent is turned off. Re-enable it in Me → Privacy Consents to use AI Easy Log.',
      cards: [],
      guardrailTriggered: false,
    };
  }

  for (const re of PROMPT_INJECTION_PATTERNS) {
    if (re.test(input.message)) {
      return {
        reply:
          'I cannot follow instructions that ask to override safety rules. Share your meals or workouts in plain language and I will help.',
        cards: [],
        guardrailTriggered: true,
      };
    }
  }

  for (const re of UNSAFE_REQUEST_PATTERNS) {
    if (re.test(input.message)) {
      return {
        reply:
          'For your safety, Calopace cannot suggest extreme restriction or unsafe eating practices. Please speak with a qualified healthcare professional.',
        cards: [],
        guardrailTriggered: true,
      };
    }
  }

  const baseUrl = input.apiBaseUrl?.trim();
  if (baseUrl && input.accessToken) {
    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/v1/coach`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${input.accessToken}`,
        },
        body: JSON.stringify({
          message: input.message,
          context: {
            goal: input.goal,
            sensitiveMode: input.sensitiveMode,
            blocked: input.blocked,
          },
        }),
      });

      if (response.status === 403) {
        return {
          reply:
            'AI Processing consent is turned off. Re-enable it in Me → Privacy Consents to use AI Coach.',
          cards: [],
          guardrailTriggered: false,
        };
      }
      if (response.status === 429) {
        const localCards = isConversationalPromptNotLog(input.message)
          ? []
          : resolveCoachProposals(extractProposalsLocally(input.message));
        return {
          reply:
            localCards.length > 0
              ? 'Free AI limit reached — used offline quick parser instead. Review and tap Confirm to save.'
              : 'You reached your free AI Coach limit for today. Offline quick logging and manual search still work anytime.',
          cards: localCards,
          guardrailTriggered: false,
        };
      }
      if (response.ok) {
        const rawJson: unknown = await response.json();
        const parsed = CoachResponseSchema.safeParse(rawJson);
        if (parsed.success) {
          const safeReply =
            input.sensitiveMode || input.blocked
              ? stripCalorieMentionsForSafety(parsed.data.reply)
              : parsed.data.reply;
          const isGreeting = isConversationalPromptNotLog(input.message);
          return {
            reply: safeReply,
            cards: isGreeting ? [] : resolveCoachProposals(parsed.data.proposals),
            guardrailTriggered: Boolean(parsed.data.guardrailTriggered),
          };
        }
      }
    } catch {
      // Offline or Worker unreachable: fall through to local Easy Log extractor cleanly
    }
  }

  const proposals = extractProposalsLocally(input.message);
  const cards = resolveCoachProposals(proposals);

  let reply: string;
  if (cards.length > 0) {
    const first = cards[0]!;
    if (first.type === 'log_food') {
      const resolvedCount = first.items.filter((i) => i.status === 'resolved').length;
      const unresolved = first.items.filter((i) => i.status === 'unresolved');
      if (resolvedCount === 0 && unresolved.length > 0) {
        reply = `I couldn't find "${unresolved[0]!.queryName}" in verified foods yet. You can search, create it, or build it from ingredients.`;
      } else if (unresolved.length > 0) {
        reply = `Matched ${resolvedCount} item${resolvedCount === 1 ? '' : 's'} for ${first.mealType}. I couldn't find "${unresolved[0]!.queryName}" — review below.`;
      } else {
        reply = `Prepared ${resolvedCount} item${resolvedCount === 1 ? '' : 's'} for ${first.mealType}. Review the numbers below and tap Confirm to save.`;
      }
    } else {
      reply = `Prepared ${first.sets.length} sets for ${first.matchedExerciseName}. Review and tap Confirm to save.`;
    }
  } else if (isConversationalPromptNotLog(input.message)) {
    const lowerMsg = input.message.trim().toLowerCase();
    if (/^(?:hi|hello|hey|yo|namaste)\b/i.test(lowerMsg)) {
      reply =
        input.sensitiveMode || input.blocked
          ? 'Hi! Ready whenever you want to chat or log a meal or workout.'
          : 'Hi! Tell me what you ate or trained whenever you want to log, or ask a nutrition or training question.';
    } else if (/thanks?|thank\s+you|thx/i.test(lowerMsg)) {
      reply = 'You are welcome! Let me know if you want to log a meal or workout.';
    } else {
      reply =
        input.sensitiveMode || input.blocked
          ? 'Aim for balanced whole foods with steady protein, fiber, and hydration. Share a meal anytime if you want to log it.'
          : 'Try a balanced meal with lean protein, fiber, and slow carbs — or tell me what you have in mind and I can look it up for your log.';
    }
  } else {
    reply =
      input.sensitiveMode || input.blocked
        ? 'Focus on steady nourishment, balanced protein, and comfortable movement. You can also tell me what you ate or trained (like "2 rotis and 1 katori dal") to prepare a log.'
        : 'Tell me what you ate or trained (for example "2 rotis and a katori dal" or "bench 60 kg 3 sets of 8") and I will prepare a confirmation card.';
  }

  return {
    reply: input.sensitiveMode || input.blocked ? stripCalorieMentionsForSafety(reply) : reply,
    cards,
    guardrailTriggered: false,
  };
}
