import type { Session } from '@supabase/supabase-js';
import {
  calculateTargets,
  MIN_WATER_ML,
  MAX_WATER_ML,
  STEP_GOALS,
  WATER_ML_PER_KG,
  deriveCountryCodeFromLocale,
  screen,
  type ActivityLevel,
  type Goal,
  type ScreenResult,
  type Sex,
  type TrainingLevel,
  type WorkoutSplitId,
} from '@calopace/engine';
import type { AllergenType, DietType, WeighInFrequency, WeightUnit } from '@calopace/shared';
import { supabase } from './supabase';
import { getHelplinesForCountry } from './helplines';
import { cancelWeighInNotifications, scheduleWeighInReminderIfPermitted } from './weighInReminders';
import {
  EMPTY_CONSENTS,
  useAuthStore,
  type ConsentState,
  type ConsentType,
  type InjuryRegion,
  type UserProfile,
} from '../stores/authStore';
import { useTodayStore } from '../stores/todayStore';
import { useCoachStore, useProgressStore, useWorkoutStore } from '../stores/userActivityStores';
import { useSyncStore } from '../stores/syncStore';
import { getSyncMeta, setSyncMeta, wipeLocalDatabase } from './localDb';
import { loadAllUserActivityFromLocalDb, syncUserActivity } from './syncEngine';

export const CONSENT_VERSION = '1.0';

type DbScreeningStatus = 'ok' | 'caution' | 'blocked';

interface ProfileRow {
  id: string;
  date_of_birth: string;
  sex: Sex;
  height_cm: number;
  weight_kg: number;
  target_weight_kg: number | null;
  goal: Goal;
  activity_level: ActivityLevel;
  training_days_per_week: number;
  training_experience?: TrainingLevel;
  session_minutes?: number;
  equipment?: string[];
  selected_split?: WorkoutSplitId;
  country_code?: string | null;
  diet_type?: DietType | null;
  halal_preference?: boolean;
  kosher_preference?: boolean;
  cuisines?: string[];
  allergens?: AllergenType[];
  weight_unit?: WeightUnit;
  weigh_in_frequency?: WeighInFrequency;
  weigh_in_day?: number;
  weigh_in_time?: string;
  reminder_enabled?: boolean;
  sensitive_mode: boolean;
  eating_disorder_history?: boolean;
  pregnancy_or_nursing?: boolean;
  medical_conditions?: string[] | null;
  injuries?: InjuryRegion[] | null;
  is_onboarded: boolean;
}

interface ConsentRow {
  consent_type: ConsentType;
  granted: boolean;
  withdrawn_at: string | null;
}

interface UserTargetsRow {
  calories: number | null;
  protein_grams: number | null;
  carbs_grams: number | null;
  fat_grams: number | null;
  water_ml: number;
  step_goal: number;
  screening_status?: DbScreeningStatus;
  screening_reasons?: string[] | null;
}

export function mapEngineStatusToDb(status: ScreenResult['status']): DbScreeningStatus {
  if (status === 'blocked') return 'blocked';
  if (status === 'caution') return 'caution';
  return 'ok';
}

export function calculateAgeYearsFromDob(dob: string): number {
  const parts = dob.split('-').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return 0;
  const [year, month, day] = parts as [number, number, number];
  const today = new Date();
  let age = today.getFullYear() - year;
  const monthDiff = today.getMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }
  return Math.max(0, age);
}

export function resetAllUserStores(): void {
  useTodayStore.getState().resetStore();
  useWorkoutStore.getState().resetStore();
  useProgressStore.getState().resetStore();
  useCoachStore.getState().resetStore();
  useSyncStore.getState().resetSyncStore();
  useAuthStore.getState().signOut();
}

export async function clearAllUserData(): Promise<void> {
  resetAllUserStores();
  await cancelWeighInNotifications();
  await wipeLocalDatabase();
}

export async function signOutAndClearSession(): Promise<void> {
  try {
    await supabase.auth.signOut();
  } finally {
    await clearAllUserData();
  }
}

interface CachedSessionContext {
  profile: ProfileRow | null;
  consents: ConsentState;
  targets: UserTargetsRow | null;
}

function applyProfileAndTargetsToStores(
  profileRow: ProfileRow | null,
  consentState: ConsentState,
  targetRow: UserTargetsRow | null,
): void {
  useAuthStore.getState().setConsents(consentState);

  if (!profileRow) {
    useAuthStore.getState().setProfile(null);
    return;
  }

  const eatingDisorderHistory = Boolean(profileRow.eating_disorder_history);
  const pregnancyOrNursing = Boolean(profileRow.pregnancy_or_nursing);
  const medicalConditions = Array.isArray(profileRow.medical_conditions)
    ? profileRow.medical_conditions
    : [];
  const injuries = Array.isArray(profileRow.injuries) ? profileRow.injuries : [];

  const profile: UserProfile = {
    id: profileRow.id,
    date_of_birth: profileRow.date_of_birth,
    sex: profileRow.sex,
    height_cm: Number(profileRow.height_cm),
    weight_kg: Number(profileRow.weight_kg),
    target_weight_kg:
      profileRow.target_weight_kg !== null ? Number(profileRow.target_weight_kg) : null,
    goal: profileRow.goal,
    activity_level: profileRow.activity_level,
    training_days_per_week: Number(profileRow.training_days_per_week),
    training_experience: profileRow.training_experience ?? 'beginner',
    session_minutes: Number(profileRow.session_minutes ?? 60),
    equipment: Array.isArray(profileRow.equipment) ? profileRow.equipment : [],
    selected_split: profileRow.selected_split ?? 'full_body',
    country_code: profileRow.country_code ?? deriveCountryCodeFromLocale(),
    diet_type: profileRow.diet_type ?? null,
    halal_preference: Boolean(profileRow.halal_preference),
    kosher_preference: Boolean(profileRow.kosher_preference),
    cuisines: Array.isArray(profileRow.cuisines) ? profileRow.cuisines : [],
    allergens: Array.isArray(profileRow.allergens) ? profileRow.allergens : [],
    weight_unit: profileRow.weight_unit === 'lb' ? 'lb' : 'kg',
    weigh_in_frequency: profileRow.weigh_in_frequency ?? 'weekly',
    weigh_in_day: Number(profileRow.weigh_in_day ?? 1),
    weigh_in_time: profileRow.weigh_in_time ?? '07:30',
    reminder_enabled: Boolean(profileRow.reminder_enabled) && !eatingDisorderHistory,
    sensitive_mode: Boolean(profileRow.sensitive_mode || eatingDisorderHistory),
    eating_disorder_history: eatingDisorderHistory,
    pregnancy_or_nursing: pregnancyOrNursing,
    medical_conditions: medicalConditions,
    injuries,
    is_onboarded: Boolean(profileRow.is_onboarded),
  };

  const ageYears = calculateAgeYearsFromDob(profile.date_of_birth);
  const resolvedCountry = profile.country_code ?? undefined;
  const screening = screen(
    {
      ageYears,
      sex: profile.sex,
      heightCm: profile.height_cm,
      weightKg: profile.weight_kg,
      targetWeightKg: profile.target_weight_kg ?? undefined,
      goal: profile.goal,
      activityLevel: profile.activity_level,
      trainingDaysPerWeek: profile.training_days_per_week,
      countryCode: resolvedCountry,
      injuries: profile.injuries,
      flags: {
        eatingDisorderHistory: profile.eating_disorder_history,
        pregnancyOrNursing: profile.pregnancy_or_nursing,
        medicalConditions: profile.medical_conditions,
      },
    },
    getHelplinesForCountry(resolvedCountry ?? 'default'),
  );

  const effectiveSensitiveMode = Boolean(profile.sensitive_mode || screening.sensitiveModeForced);
  profile.sensitive_mode = effectiveSensitiveMode;
  if (!screening.allowsWeightTargets || effectiveSensitiveMode) {
    profile.target_weight_kg = null;
    profile.reminder_enabled = false;
    void cancelWeighInNotifications();
  }

  useAuthStore.getState().setSafetyScreening(screening);
  useAuthStore.getState().setProfile(profile);
  useAuthStore.getState().setSensitiveMode(effectiveSensitiveMode);

  const targetsBlocked =
    screening.status === 'blocked' ||
    !screening.allowsCalorieTargets ||
    targetRow?.screening_status === 'blocked';

  if (targetRow) {
    const hasValidCalories =
      !targetsBlocked &&
      !effectiveSensitiveMode &&
      targetRow.calories !== null &&
      targetRow.calories > 0;
    useTodayStore.getState().setTargets({
      calories: hasValidCalories ? Number(targetRow.calories) : null,
      protein:
        hasValidCalories && targetRow.protein_grams !== null
          ? Number(targetRow.protein_grams)
          : null,
      carbs:
        hasValidCalories && targetRow.carbs_grams !== null ? Number(targetRow.carbs_grams) : null,
      fat: hasValidCalories && targetRow.fat_grams !== null ? Number(targetRow.fat_grams) : null,
      water: Number(targetRow.water_ml),
      steps: Number(targetRow.step_goal),
    });
  } else if (profile.is_onboarded) {
    const safeWater = Math.max(
      MIN_WATER_ML,
      Math.min(MAX_WATER_ML, Math.round(profile.weight_kg * WATER_ML_PER_KG)),
    );
    const safeSteps = STEP_GOALS[profile.activity_level] ?? 8000;
    if (!targetsBlocked && !effectiveSensitiveMode) {
      const computed = calculateTargets({
        ageYears,
        sex: profile.sex,
        heightCm: profile.height_cm,
        weightKg: profile.weight_kg,
        targetWeightKg: profile.target_weight_kg ?? profile.weight_kg,
        goal: profile.goal,
        activityLevel: profile.activity_level,
        trainingDaysPerWeek: profile.training_days_per_week,
        injuries: profile.injuries,
        flags: {
          eatingDisorderHistory: profile.eating_disorder_history,
          pregnancyOrNursing: profile.pregnancy_or_nursing,
          medicalConditions: profile.medical_conditions,
        },
      });
      useTodayStore.getState().setTargets({
        calories: computed.dailyCalories,
        protein: computed.proteinGrams,
        carbs: computed.carbsGrams,
        fat: computed.fatGrams,
        water: computed.waterMl,
        steps: computed.dailySteps,
      });
    } else {
      useTodayStore.getState().setTargets({
        calories: null,
        protein: null,
        carbs: null,
        fat: null,
        water: safeWater,
        steps: safeSteps,
      });
    }
  }
}

let hydrateChain: Promise<void> = Promise.resolve();

export function hydrateUserSession(session: Session | null): Promise<void> {
  const next = hydrateChain.then(() => runHydrateUserSession(session));
  hydrateChain = next.catch(() => undefined);
  return next;
}

async function runHydrateUserSession(session: Session | null): Promise<void> {
  const authStore = useAuthStore.getState();

  if (!session?.user) {
    await clearAllUserData();
    return;
  }

  const userId = session.user.id;
  const previousUserId = authStore.user?.id;
  const persistedUserId = await getSyncMeta('active_user_id');

  if (
    (previousUserId && previousUserId !== userId) ||
    (persistedUserId && persistedUserId !== userId)
  ) {
    await clearAllUserData();
  }

  await setSyncMeta('active_user_id', userId);

  useAuthStore.getState().setSession(session);
  useAuthStore.getState().setAuthInitialized(true);

  // 1. Local-first: immediately load persisted SQLite activity rows + cached profile/targets
  await loadAllUserActivityFromLocalDb(userId);
  const cachedJson = await getSyncMeta(`cached_session_context:${userId}`);
  if (cachedJson) {
    try {
      const cached = JSON.parse(cachedJson) as CachedSessionContext;
      applyProfileAndTargetsToStores(cached.profile, cached.consents, cached.targets);
    } catch {
      // Ignore malformed cache
    }
  }

  // 2. Remote refresh + two-way offline-first sync (best-effort when online)
  try {
    const [profileRes, consentsRes, targetsRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('consents').select('consent_type, granted, withdrawn_at').eq('user_id', userId),
      supabase
        .from('user_targets')
        .select(
          'calories, protein_grams, carbs_grams, fat_grams, water_ml, step_goal, screening_status, screening_reasons',
        )
        .eq('user_id', userId)
        .eq('is_active', true)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (!profileRes.error && !consentsRes.error && !targetsRes.error) {
      const nextConsents: ConsentState = { ...EMPTY_CONSENTS };
      const consentRows = (consentsRes.data ?? []) as ConsentRow[];
      for (const row of consentRows) {
        if (row.consent_type in nextConsents) {
          nextConsents[row.consent_type] = Boolean(row.granted) && row.withdrawn_at === null;
        }
      }

      const profileRow = (profileRes.data ?? null) as ProfileRow | null;
      const targetRow = (targetsRes.data ?? null) as UserTargetsRow | null;

      applyProfileAndTargetsToStores(profileRow, nextConsents, targetRow);

      const cachePayload: CachedSessionContext = {
        profile: profileRow,
        consents: nextConsents,
        targets: targetRow,
      };
      await setSyncMeta(`cached_session_context:${userId}`, JSON.stringify(cachePayload));
    }
  } catch {
    // Offline: keep locally cached profile, consents, and SQLite logs active
  }

  await syncUserActivity(userId).catch(() => {
    // Offline errors are reflected cleanly inside useSyncStore
  });
}

export interface OnboardingPersistencePayload {
  userId: string;
  profile: UserProfile;
  consents: ConsentState;
  screening: ScreenResult;
  targets: {
    calories: number | null;
    protein: number | null;
    carbs: number | null;
    fat: number | null;
    water: number;
    steps: number;
  };
}

export async function persistOnboardingToSupabase(
  payload: OnboardingPersistencePayload,
): Promise<void> {
  const nowIso = new Date().toISOString();
  const isBlocked =
    payload.screening.status === 'blocked' || !payload.screening.allowsCalorieTargets;
  const effectiveSensitive = Boolean(
    payload.profile.sensitive_mode ||
    payload.profile.eating_disorder_history ||
    payload.screening.sensitiveModeForced,
  );

  const { error: profileError } = await supabase.from('profiles').upsert(
    {
      id: payload.userId,
      date_of_birth: payload.profile.date_of_birth,
      sex: payload.profile.sex,
      height_cm: payload.profile.height_cm,
      weight_kg: payload.profile.weight_kg,
      target_weight_kg: payload.screening.allowsWeightTargets
        ? (payload.profile.target_weight_kg ?? null)
        : null,
      goal: payload.profile.goal,
      activity_level: payload.profile.activity_level,
      training_days_per_week: payload.profile.training_days_per_week,
      training_experience: payload.profile.training_experience ?? 'beginner',
      session_minutes: Number(payload.profile.session_minutes ?? 60),
      equipment: payload.profile.equipment ?? [],
      selected_split: payload.profile.selected_split ?? 'full_body',
      country_code: payload.profile.country_code ?? null,
      diet_type: payload.profile.diet_type ?? null,
      halal_preference: Boolean(payload.profile.halal_preference),
      kosher_preference: Boolean(payload.profile.kosher_preference),
      cuisines: payload.profile.cuisines ?? [],
      allergens: payload.profile.allergens ?? [],
      weight_unit: payload.profile.weight_unit ?? 'kg',
      weigh_in_frequency: payload.profile.weigh_in_frequency ?? 'weekly',
      weigh_in_day: Number(payload.profile.weigh_in_day ?? 1),
      weigh_in_time: payload.profile.weigh_in_time ?? '07:30',
      reminder_enabled:
        !isBlocked && !effectiveSensitive && payload.screening.allowsWeightTargets
          ? Boolean(payload.profile.reminder_enabled)
          : false,
      sensitive_mode: effectiveSensitive,
      eating_disorder_history: payload.profile.eating_disorder_history,
      pregnancy_or_nursing: payload.profile.pregnancy_or_nursing,
      medical_conditions: payload.profile.medical_conditions,
      injuries: payload.profile.injuries,
      is_onboarded: true,
    },
    { onConflict: 'id' },
  );
  if (profileError) {
    throw new Error(`Failed to save profile: ${profileError.message}`);
  }

  const consentRows = (['health_data', 'ai_processing', 'analytics'] as ConsentType[]).map(
    (consentType) => {
      const granted = Boolean(payload.consents[consentType]);
      return {
        user_id: payload.userId,
        consent_type: consentType,
        version: CONSENT_VERSION,
        granted,
        granted_at: nowIso,
        withdrawn_at: granted ? null : nowIso,
      };
    },
  );

  const { error: consentsError } = await supabase
    .from('consents')
    .upsert(consentRows, { onConflict: 'user_id,consent_type' });
  if (consentsError) {
    throw new Error(`Failed to save consents: ${consentsError.message}`);
  }

  const { error: deactivateError } = await supabase
    .from('user_targets')
    .update({ is_active: false })
    .eq('user_id', payload.userId)
    .eq('is_active', true);
  if (deactivateError) {
    throw new Error(`Failed to update previous targets: ${deactivateError.message}`);
  }

  const screeningStatus = mapEngineStatusToDb(payload.screening.status);
  const { error: targetsError } = await supabase.from('user_targets').insert({
    user_id: payload.userId,
    calories:
      isBlocked || payload.targets.calories === null ? null : Math.round(payload.targets.calories),
    protein_grams:
      isBlocked || payload.targets.protein === null ? null : Math.round(payload.targets.protein),
    carbs_grams:
      isBlocked || payload.targets.carbs === null ? null : Math.round(payload.targets.carbs),
    fat_grams: isBlocked || payload.targets.fat === null ? null : Math.round(payload.targets.fat),
    water_ml: Math.round(payload.targets.water),
    step_goal: Math.round(payload.targets.steps),
    screening_status: screeningStatus,
    screening_reasons: payload.screening.flags,
    is_active: true,
  });
  if (targetsError) {
    throw new Error(`Failed to save targets: ${targetsError.message}`);
  }

  const cachedProfile: ProfileRow = {
    id: payload.userId,
    date_of_birth: payload.profile.date_of_birth,
    sex: payload.profile.sex,
    height_cm: payload.profile.height_cm,
    weight_kg: payload.profile.weight_kg,
    target_weight_kg: payload.screening.allowsWeightTargets
      ? (payload.profile.target_weight_kg ?? null)
      : null,
    goal: payload.profile.goal,
    activity_level: payload.profile.activity_level,
    training_days_per_week: payload.profile.training_days_per_week,
    training_experience: payload.profile.training_experience ?? 'beginner',
    session_minutes: Number(payload.profile.session_minutes ?? 60),
    equipment: payload.profile.equipment ?? [],
    selected_split: payload.profile.selected_split ?? 'full_body',
    weigh_in_frequency: payload.profile.weigh_in_frequency ?? 'weekly',
    weigh_in_day: Number(payload.profile.weigh_in_day ?? 1),
    weigh_in_time: payload.profile.weigh_in_time ?? '07:30',
    reminder_enabled:
      !isBlocked && !effectiveSensitive && payload.screening.allowsWeightTargets
        ? Boolean(payload.profile.reminder_enabled)
        : false,
    sensitive_mode: effectiveSensitive,
    eating_disorder_history: payload.profile.eating_disorder_history,
    pregnancy_or_nursing: payload.profile.pregnancy_or_nursing,
    medical_conditions: payload.profile.medical_conditions,
    injuries: payload.profile.injuries,
    is_onboarded: true,
  };
  const cachedTargets: UserTargetsRow = {
    calories:
      isBlocked || payload.targets.calories === null ? null : Math.round(payload.targets.calories),
    protein_grams:
      isBlocked || payload.targets.protein === null ? null : Math.round(payload.targets.protein),
    carbs_grams:
      isBlocked || payload.targets.carbs === null ? null : Math.round(payload.targets.carbs),
    fat_grams: isBlocked || payload.targets.fat === null ? null : Math.round(payload.targets.fat),
    water_ml: Math.round(payload.targets.water),
    step_goal: Math.round(payload.targets.steps),
    screening_status: screeningStatus,
    screening_reasons: payload.screening.flags,
  };
  await setSyncMeta('active_user_id', payload.userId);
  await setSyncMeta(
    `cached_session_context:${payload.userId}`,
    JSON.stringify({
      profile: cachedProfile,
      consents: payload.consents,
      targets: cachedTargets,
    }),
  );
}

export async function persistAdaptedTargets(
  userId: string,
  targets: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    water: number;
    steps: number;
  },
): Promise<void> {
  useTodayStore.getState().setTargets(targets);

  const cachedJson = await getSyncMeta(`cached_session_context:${userId}`);
  if (cachedJson) {
    try {
      const parsed = JSON.parse(cachedJson) as CachedSessionContext;
      parsed.targets = {
        calories: Math.round(targets.calories),
        protein_grams: Math.round(targets.protein),
        carbs_grams: Math.round(targets.carbs),
        fat_grams: Math.round(targets.fat),
        water_ml: Math.round(targets.water),
        step_goal: Math.round(targets.steps),
        screening_status: parsed.targets?.screening_status ?? 'ok',
        screening_reasons: parsed.targets?.screening_reasons ?? [],
      };
      await setSyncMeta(`cached_session_context:${userId}`, JSON.stringify(parsed));
    } catch {
      // ignore cache parse errors
    }
  }

  try {
    await supabase
      .from('user_targets')
      .update({ is_active: false })
      .eq('user_id', userId)
      .eq('is_active', true);

    await supabase.from('user_targets').insert({
      user_id: userId,
      calories: Math.round(targets.calories),
      protein_grams: Math.round(targets.protein),
      carbs_grams: Math.round(targets.carbs),
      fat_grams: Math.round(targets.fat),
      water_ml: Math.round(targets.water),
      step_goal: Math.round(targets.steps),
      screening_status: 'ok',
      screening_reasons: [],
      is_active: true,
    });
  } catch {
    // Best-effort remote target update; local targets & checkins row remain persisted
  }
}

export async function updateUserConsentInSupabase(
  userId: string,
  consentType: ConsentType,
  granted: boolean,
): Promise<void> {
  const nowIso = new Date().toISOString();
  const { error } = await supabase.from('consents').upsert(
    {
      user_id: userId,
      consent_type: consentType,
      version: CONSENT_VERSION,
      granted,
      granted_at: nowIso,
      withdrawn_at: granted ? null : nowIso,
    },
    { onConflict: 'user_id,consent_type' },
  );

  if (error) {
    throw new Error(`Failed to update ${consentType} consent: ${error.message}`);
  }

  useAuthStore.getState().setConsents({ [consentType]: granted });
}

export async function saveFoodPreferences(
  userId: string | undefined,
  updates: {
    diet_type?: UserProfile['diet_type'];
    halal_preference?: boolean;
    kosher_preference?: boolean;
    cuisines?: string[];
    allergens?: UserProfile['allergens'];
    country_code?: string | null;
  },
): Promise<void> {
  useAuthStore.getState().updateProfile(updates);
  if (!userId) return;

  const cachedJson = await getSyncMeta(`cached_session_context:${userId}`);
  if (cachedJson) {
    try {
      const parsed = JSON.parse(cachedJson) as CachedSessionContext;
      parsed.profile = { ...parsed.profile, ...updates } as ProfileRow;
      await setSyncMeta(`cached_session_context:${userId}`, JSON.stringify(parsed));
    } catch {
      // ignore cache parse errors
    }
  }

  try {
    await supabase.from('profiles').update(updates).eq('id', userId);
  } catch {
    // Offline-safe: in-memory + SQLite cache already updated
  }
}

export async function saveWeighInSchedulePreferences(
  userId: string | undefined,
  updates: {
    weigh_in_frequency: WeighInFrequency;
    weigh_in_day: number;
    weigh_in_time: string;
    reminder_enabled: boolean;
  },
): Promise<void> {
  const auth = useAuthStore.getState();
  const blockedOrSensitive =
    auth.sensitiveMode ||
    !auth.allowsWeightTargets ||
    Boolean(auth.profile?.eating_disorder_history);
  const safeUpdates = {
    ...updates,
    reminder_enabled: blockedOrSensitive ? false : Boolean(updates.reminder_enabled),
  };
  useAuthStore.getState().updateProfile(safeUpdates);
  await scheduleWeighInReminderIfPermitted({
    frequency: safeUpdates.weigh_in_frequency,
    weighInDay: safeUpdates.weigh_in_day,
    weighInTime: safeUpdates.weigh_in_time,
    reminderEnabled: safeUpdates.reminder_enabled,
    allowsWeightTargets: auth.allowsWeightTargets,
    sensitiveMode: auth.sensitiveMode,
    eatingDisorderHistory: Boolean(auth.profile?.eating_disorder_history),
  });
  if (!userId) return;

  const cachedJson = await getSyncMeta(`cached_session_context:${userId}`);
  if (cachedJson) {
    try {
      const parsed = JSON.parse(cachedJson) as CachedSessionContext;
      parsed.profile = { ...parsed.profile, ...safeUpdates } as ProfileRow;
      await setSyncMeta(`cached_session_context:${userId}`, JSON.stringify(parsed));
    } catch {
      // ignore cache parse errors
    }
  }

  try {
    await supabase.from('profiles').update(safeUpdates).eq('id', userId);
  } catch {
    // Offline-safe: in-memory + SQLite cache already updated
  }
}
